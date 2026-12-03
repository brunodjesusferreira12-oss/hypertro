import "server-only";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
import {getTrainingExportPilot} from "@/lib/training-export/config";
import {parsePrescription,resolveExercise,type CatalogExercise,type Prescription} from "./contract.mjs";

export type Review={id:string;state:string;payload:Prescription;mapping:(string|null)[][]};
export type ReviewCatalog=Pick<CatalogExercise,"id"|"name"|"equipment"|"primary_muscle">;
export function prescriptionOwner(){return process.env.PRESCRIPTION_IMPORT_ENABLED==="true"?getTrainingExportPilot():null}
function db(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw Error("prescription_unavailable");
 return createSupabaseClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
async function ownPilot(){
 const owner=prescriptionOwner();if(!owner)return null;
 const session=await createClient();const {data:{user},error}=await session.auth.getUser();
 return !error&&user?.id===owner?owner:null;
}
export async function receiveForConfiguredPilot(raw:string){
 const owner=prescriptionOwner();if(!owner)throw Error("prescription_unavailable");
 const payload=parsePrescription(raw);
 const {data,error}=await db().rpc("receive_chatgpt_prescription_v1",{p_owner:owner,p_payload:payload});
 if(error||typeof data!=="string")throw Error("prescription_rejected");
 return {inbox_id:data,prescription_id:payload.prescription_id,revision:payload.revision};
}
export async function receiveOwnPrescription(raw:unknown){
 if(typeof raw!=="string"||!await ownPilot())return false;
 await receiveForConfiguredPilot(raw);return true;
}
export async function reviewOwnPrescriptions(){
 const owner=await ownPilot();if(!owner)return null;
 const server=db();
 const {data:rows,error}=await server.from("chatgpt_prescription_inbox").select("id,state,payload").eq("user_id",owner).eq("state","pending").order("received_at",{ascending:false}).limit(50);
 if(error)throw Error("prescription_unavailable");
 const allowed:CatalogExercise[]=[];
 for(let offset=0;;offset+=500){
  const {data:catalog,error}=await server.from("exercises").select("id,name,is_system,user_id,exercise_type,archived_at,equipment,primary_muscle").is("archived_at",null).in("exercise_type",["strength","functional","cardio"]).or("and(is_system.eq.true,user_id.is.null),and(is_system.eq.false,user_id.eq."+owner+")").order("id").range(offset,offset+499);
  if(error)throw Error("catalog_unavailable");
  allowed.push(...((catalog||[]) as CatalogExercise[]));
  if(!catalog||catalog.length<500)break;
 }
 const reviews:Review[]=(rows||[]).map(r=>{
  const payload=parsePrescription(JSON.stringify(r.payload));
  return {id:r.id,state:r.state,payload,mapping:payload.workouts.map(w=>w.exercises.map(e=>{const m=resolveExercise(e,allowed,owner);return m.status==="matched"?m.id:m.reason==="not_found"&&e.new_exercise?"create":null}))};
 });
 return {reviews,catalog:allowed.map(({id,name,equipment,primary_muscle})=>({id,name,equipment,primary_muscle}))};
}
export async function approveOwnPrescription(id:unknown,mapping:unknown,confirmed:unknown){
 const owner=await ownPilot();if(!owner||confirmed!==true||typeof id!=="string"||!Array.isArray(mapping)||mapping.length>7)return false;
 if(!mapping.every(w=>Array.isArray(w)&&w.length<=25&&w.every(e=>typeof e==="string"&&(e==="create"||/^[0-9a-f-]{36}$/i.test(e)))))return false;
 const {data,error}=await db().rpc("approve_chatgpt_prescription_v1",{p_owner:owner,p_inbox:id,p_mapping:mapping});
 return !error&&Array.isArray(data)&&data.length>0;
}
export async function rejectOwnPrescription(id:unknown){
 const owner=await ownPilot();if(!owner||typeof id!=="string")return false;
 const {data,error}=await db().rpc("reject_chatgpt_prescription_v1",{p_owner:owner,p_inbox:id});return !error&&data===true;
}

export async function isOwnImportedWorkout(id:string){
 // Check provenance even when ingress is disabled, for the configured pilot.
 const pilot=getTrainingExportPilot();if(!pilot)return false;
 const session=await createClient();const {data:{user},error:authError}=await session.auth.getUser();
 if(authError||!user)throw Error("authentication_required");if(user.id!==pilot)return false;
 const {data,error}=await db().from("chatgpt_prescription_inbox").select("id").eq("user_id",user.id).eq("state","imported").contains("imported_workout_ids",[id]).limit(1);
 if(error)throw Error("prescription_provenance_unavailable");
 return !!data?.length;
}
export async function editOwnImportedWorkout(id:unknown,expected:unknown,rows:unknown){
 const owner=await ownPilot();if(!owner||typeof id!=="string"||typeof expected!=="string"||!Array.isArray(rows)||rows.length<1||rows.length>25)return false;
 const {data,error}=await db().rpc("edit_chatgpt_workout_v1",{p_owner:owner,p_workout:id,p_expected:expected,p_rows:rows});return !error&&data===true;
}

export async function checkPrescriptionReceiver(){
 const owner=prescriptionOwner();if(!owner)return "pilot_invalid";
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return "database_config_missing";
 // Decode only the legacy JWT's non-secret role/ref locally, never expose it.
 if(key.split(".").length===3){
  try{const claims=JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString("utf8"));if(claims.role!=="service_role")return "database_key_role_invalid";if(typeof claims.ref==="string"&&new URL(url).hostname!==claims.ref+".supabase.co")return "database_key_project_mismatch"}catch{return "database_key_format_invalid"}
 }else if(!key.startsWith("sb_secret_"))return "database_key_format_invalid";
 const {error,status}=await db().from("chatgpt_prescription_inbox").select("id").eq("user_id",owner).limit(1);
 if(!error)return null;
 if(status===401)return "database_auth_invalid";
 if(status===403||error.code==="42501")return "database_permission_denied";
 if(error.code==="PGRST205"||error.code==="42P01")return "database_table_unavailable";
 return "database_request_failed";
}
