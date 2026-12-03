// Pure, fail-closed prescription contract. No I/O or application credentials.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(path)=>{throw new Error("invalid_prescription:"+path)};
function object(v,keys,p){if(v===null||typeof v!=="object"||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype)fail(p);for(const k of Object.keys(v))if(!keys.includes(k))fail(p+"."+k);return v}
function str(v,min,max,p){if(typeof v!=="string"||v.trim().length<min||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail(p);return v.trim()}
function opt(v,max,p){return v===null||v===undefined?null:str(v,1,max,p)}
function integer(v,min,max,p){if(!Number.isInteger(v)||v<min||v>max)fail(p);return v}
function list(v,min,max,p){if(!Array.isArray(v)||v.length<min||v.length>max)fail(p);return v}
function id(v,p){if(typeof v!=="string"||!uuid.test(v))fail(p);return v.toLowerCase()}
function weight(v,p){if(v===null)return null;if(typeof v!=="number"||!Number.isFinite(v)||v<0||v>99999.99||Math.abs(v*100-Math.round(v*100))>0.000001)fail(p);return Math.round(v*100)/100}
export function normalizeExerciseName(s){return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim().replace(/\s+/g," ")}
export function parsePrescription(raw){
 if(typeof raw!=="string"||new TextEncoder().encode(raw).length>131072)fail("size");
 let d;try{d=JSON.parse(raw)}catch{fail("json")}
 object(d,["schema_version","source","prescription_id","revision","title","notes","workouts"],"root");
 if(d.schema_version!=="1.0"||d.source!=="chatgpt_prescription")fail("schema");
 const workouts=list(d.workouts,1,7,"workouts").map((w,i)=>{
  const p="workouts."+i;
  object(w,["name","objective","days_of_week","estimated_duration_minutes","notes","exercises"],p);
  const days=list(w.days_of_week,1,7,p+".days").map(v=>integer(v,0,6,p+".days"));
  if(new Set(days).size!==days.length)fail(p+".duplicate_days");
  const exercises=list(w.exercises,1,25,p+".exercises").map((e,j)=>{
   const q=p+".exercises."+j;object(e,["exercise_id","exercise_name","sets","reps_min","reps_max","weight_kg","rest_seconds","notes","new_exercise"],q);
   const min=integer(e.reps_min,1,100,q+".reps_min"),max=integer(e.reps_max,min,100,q+".reps_max");
   let proposed;
   if(e.new_exercise!==undefined){
    const n=object(e.new_exercise,["exercise_type","primary_muscle","equipment","mechanics","level","description"],q+".new_exercise");
    if(e.exercise_id!=null||!["strength","functional","cardio"].includes(n.exercise_type)||!["beginner","intermediate","advanced"].includes(n.level))fail(q+".new_exercise");
    proposed={exercise_type:n.exercise_type,primary_muscle:str(n.primary_muscle,2,100,q+".muscle"),equipment:str(n.equipment,2,100,q+".equipment"),mechanics:str(n.mechanics,2,100,q+".mechanics"),level:n.level,description:opt(n.description,200,q+".description")};
   }
   return {exercise_id:e.exercise_id==null?null:id(e.exercise_id,q+".exercise_id"),exercise_name:str(e.exercise_name,2,160,q+".exercise_name"),sets:integer(e.sets,1,12,q+".sets"),reps_min:min,reps_max:max,weight_kg:weight(e.weight_kg,q+".weight_kg"),rest_seconds:integer(e.rest_seconds,10,600,q+".rest_seconds"),notes:opt(e.notes,1000,q+".notes"),...(proposed?{new_exercise:proposed}:{})};
  });
  if(exercises.reduce((n,e)=>n+e.sets,0)>120)fail(p+".total_sets");
  return {name:str(w.name,2,120,p+".name"),objective:opt(w.objective,250,p+".objective"),days_of_week:days,estimated_duration_minutes:integer(w.estimated_duration_minutes,10,300,p+".duration"),notes:opt(w.notes,2000,p+".notes"),exercises};
 });
 if(new Set(workouts.map(w=>normalizeExerciseName(w.name))).size!==workouts.length)fail("duplicate_workout_names");
 return {schema_version:"1.0",source:"chatgpt_prescription",prescription_id:id(d.prescription_id,"prescription_id"),revision:integer(d.revision,1,2147483647,"revision"),title:str(d.title,2,120,"title"),notes:opt(d.notes,2000,"notes"),workouts};
}
// Catalog must be loaded on server using authenticated identity, never from the prescription.
export function resolveExercise(exercise,catalog,owner){
 const allowed=catalog.filter(c=>!c.archived_at&&["strength","functional","cardio"].includes(c.exercise_type)&&((c.is_system===true&&c.user_id===null)||(c.is_system===false&&c.user_id===owner)));
 const name=normalizeExerciseName(exercise.exercise_name);
 if(exercise.exercise_id){const hit=allowed.find(c=>c.id===exercise.exercise_id);return hit&&normalizeExerciseName(hit.name)===name?{status:"matched",id:hit.id}:{status:"review_required",reason:"id_or_name_mismatch"}}
 const hits=allowed.filter(c=>normalizeExerciseName(c.name)===name);
 return hits.length===1?{status:"matched",id:hits[0].id}:{status:"review_required",reason:hits.length?"ambiguous":"not_found"};
}
