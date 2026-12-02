import "server-only";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
import {getTrainingExportConfig,getTrainingExportPilot,getTrainingExportConfigIssues} from "./config";
import {makeExportPayload} from "./contract.mjs";
import {sendTrainingExport} from "./transport";

export type TrainingExportState={enabled:boolean;available:boolean;sent:number;pending:number;failed:number;cancelled:number;lastSync:string|null;lastError:string|null;historyRequested:boolean;configIssues:string[]};
function serverClient(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw Error("training_export_config");
  return createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
}
async function ownPilot(){
  const owner=getTrainingExportPilot();if(!owner)return null;
  const session=await createClient();
  const {data:{user},error}=await session.auth.getUser();
  return !error&&user?.id===owner?owner:null;
}
export async function getOwnTrainingExportState():Promise<TrainingExportState|null>{
  try{
    const owner=await ownPilot();if(!owner)return null;
    const {data,error}=await serverClient().rpc("training_export_status_v1",{p_owner:owner});
    const r=Array.isArray(data)?data[0]:null;
    if(error||!r)return null;
    const configIssues=getTrainingExportConfigIssues();
    return {enabled:r.enabled===true,available:configIssues.length===0,configIssues,sent:Number(r.sent),pending:Number(r.pending),failed:Number(r.failed),cancelled:Number(r.cancelled),lastSync:r.last_sync??null,lastError:r.last_error??null,historyRequested:r.history_requested===true};
  }catch{return null}
}
export async function setOwnTrainingExportConsent(enabled:boolean){
  const owner=await ownPilot();
  if(!owner||typeof enabled!=="boolean"||(enabled&&!getTrainingExportConfig()))return false;
  const {error}=await serverClient().rpc("set_training_export_consent_v1",{p_owner:owner,p_enabled:enabled});
  return !error;
}
export async function enqueueOwnHistory(){
  const owner=await ownPilot();if(!owner||!getTrainingExportConfig())return null;
  const {data,error}=await serverClient().rpc("request_training_history_v1",{p_owner:owner});
  return !error&&data===true;
}
export async function retryOwnExports(){
  const owner=await ownPilot();if(!owner||!getTrainingExportConfig())return false;
  const {error}=await serverClient().rpc("retry_training_exports_v1",{p_owner:owner});
  if(error)return false;
  await processTrainingExports(2);return true;
}
// Never export an arbitrary user. Only the server-configured pilot can be claimed.
// This function is not a Server Action and is invoked by trusted server paths.
export async function processTrainingExports(limit=1){
  const config=getTrainingExportConfig();if(!config)return {processed:0,sent:0};
  const db=serverClient();let processed=0,sent=0;
  const fill=await db.rpc("fill_training_history_v1",{p_owner:config.owner});
  if(fill.error)throw Error("training_export_history");
  for(let i=0;i<Math.max(1,Math.min(limit,3));i++){
    const {data,error}=await db.rpc("claim_training_export_v1",{p_owner:config.owner});
    if(error)throw Error("training_export_claim");
    const job=Array.isArray(data)?data[0]:null;if(!job)break;
    processed++;
    let result:{ok:true}|{ok:false;error:string};
    let payload:ReturnType<typeof makeExportPayload>|null=null;
    try{payload=makeExportPayload(job.payload,job.revision);if(payload.session_id!==job.session_id)payload=null}catch{}
    if(!payload)result={ok:false,error:"invalid_payload"};
    else{
      const auth=await db.rpc("authorize_training_export_claim_v1",{p_owner:config.owner,p_job:job.job_id,p_lease:job.lease_id});
      if(auth.error||auth.data!==true||!getTrainingExportConfig())result={ok:false,error:"authorization_changed"};
      else result=await sendTrainingExport(config,payload);
    }
    const finished=await db.rpc("finish_training_export_v1",{p_owner:config.owner,p_job:job.job_id,p_lease:job.lease_id,p_ok:result.ok,p_error:result.ok?null:result.error});
    if(finished.error)throw Error("training_export_finish");
    if(finished.data===true&&result.ok)sent++;
  }
  return {processed,sent};
}
export async function processOwnCompletedWorkout(owner:string){
  if(getTrainingExportConfig()?.owner!==owner)return;
  // Completion has already been authenticated and committed. Failures never
  // turn the recorded workout into an unsuccessful save.
  try{await processTrainingExports(1)}catch{}
}
