export function makeExportPayload(snapshot, revision) {
  const uuid = x => typeof x==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
  const timestamp = x => typeof x==="string" && Number.isFinite(Date.parse(x));
  const metric = (x,integer=false) => x===null || x===undefined ? null : typeof x==="number" && Number.isFinite(x) && x>=0 && (!integer || Number.isInteger(x)) ? x : (()=>{throw Error("invalid_payload")})();
  const str = x => typeof x==="string" ? x : null;
  const strings = x => Array.isArray(x) && x.every(v=>typeof v==="string") ? x : null;
  const id = x => x==null ? null : uuid(x) ? x : (()=>{throw Error("invalid_payload")})();
  if (!snapshot || !uuid(snapshot.session_id) || snapshot.status!=="completed" ||
      !timestamp(snapshot.started_at) || !timestamp(snapshot.captured_at) ||
      (snapshot.ended_at!=null && (!timestamp(snapshot.ended_at)||Date.parse(snapshot.ended_at)<Date.parse(snapshot.started_at))) ||
      !Number.isInteger(revision)||revision<1 ||
      !["captured_at_completion","legacy_current_catalog"].includes(snapshot.snapshot_source) ||
      !Array.isArray(snapshot.sets)||snapshot.sets.length<1||snapshot.sets.length>512) throw Error("invalid_payload");
  const timezone="America/Fortaleza";
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(snapshot.started_at)).map(x=>[x.type,x.value]));
  const groups=new Map(), seen=new Set(), muscles=new Map();
  let knownLoads=0, recordedWeights=0, knownReps=0, volume=0, reps=0, warmup=0, work=0, unknownType=0, missingOccurrence=0;
  for(const row of snapshot.sets) {
    if(!row || !uuid(row.id)||seen.has(row.id)||!uuid(row.exercise_id)) throw Error("invalid_payload");
    seen.add(row.id);
    const occurrence=id(row.occurrence_id), key=occurrence||"legacy:"+row.exercise_id;
    const weight=metric(row.weight_kg), repetitions=metric(row.reps,true), recordedRest=metric(row.rest_seconds_recorded,true);
    const number=metric(row.set_number,true);
    if(number===null||number<1) throw Error("invalid_payload");
    const raw=str(row.set_type_raw);
    const normalized=(raw||"").trim().toLowerCase();
    const setType=["warmup","warm-up","aquecimento"].includes(normalized)?"warmup":
      ["normal","work","working","trabalho"].includes(normalized)?"work":"unknown";
    if(setType==="warmup")warmup++;else if(setType==="work")work++;else unknownType++;
    if(!occurrence)missingOccurrence++;
    const group=groups.get(key)||{
      occurrence_id:occurrence, occurrence_key:key, exercise_id:row.exercise_id,
      name:str(row.exercise_name),position:metric(row.position,true),primary_muscle:str(row.primary_muscle),
      secondary_muscles:strings(row.secondary_muscles),equipment:str(row.equipment),exercise_type:str(row.exercise_type),
      load_mode:null,load_basis:null,laterality:null,notes:null,
      metadata_source:snapshot.snapshot_source==="captured_at_completion"?"captured_at_completion":"current_catalog_not_original",
      prescription:{sets:metric(row.target_sets,true),reps_min:metric(row.target_reps_min,true),reps_max:metric(row.target_reps_max,true),
        target_weight_kg:metric(row.target_weight_kg),rest_seconds:metric(row.prescribed_rest_seconds,true)},
      sets:[],recorded_load_volume_kg:null,known_volume_sets:0
    };
    if(group.exercise_id!==row.exercise_id)throw Error("invalid_payload");
    group.sets.push({id:row.id,set_number:number,set_type:setType,set_type_raw:raw,weight_kg:weight,
      reps:repetitions,rest_seconds:recordedRest,rest_source:recordedRest===null?null:"recorded_prescription_or_input",
      actual_rest_seconds:null,completed_at:timestamp(row.completed_at)?new Date(row.completed_at).toISOString():null,
      completed_at_source:timestamp(row.completed_at)?(snapshot.snapshot_source==="captured_at_completion"?"server_submission":"legacy_recorded"):null,rir:null,rpe:null});
    if(weight!==null)recordedWeights++;
    if(repetitions!==null){knownReps++;reps+=repetitions;}
    const muscle=group.primary_muscle||"unknown";
    const m=muscles.get(muscle)||{primary_muscle:group.primary_muscle,sets:0,recorded_load_volume_kg:null,known_volume_sets:0};
    m.sets++;
    if(weight!==null&&repetitions!==null){
      const v=weight*repetitions;if(!Number.isFinite(v))throw Error("invalid_payload");
      knownLoads++;volume+=v;group.known_volume_sets++;group.recorded_load_volume_kg=(group.recorded_load_volume_kg??0)+v;
      m.known_volume_sets++;m.recorded_load_volume_kg=(m.recorded_load_volume_kg??0)+v;
    }
    muscles.set(muscle,m);groups.set(key,group);
  }
  const duration=metric(snapshot.duration_seconds,true);
  const exercises=[...groups.values()].map(g=>({...g,sets:g.sets.sort((a,b)=>a.set_number-b.set_number||a.id.localeCompare(b.id))})).sort((a,b)=>(a.position??Infinity)-(b.position??Infinity)||a.occurrence_key.localeCompare(b.occurrence_key));
  const w=snapshot.workout||{};
  return {source:"hypertro",schema_version:"1.0",session_id:snapshot.session_id,revision,
    date:parts.year+"-"+parts.month+"-"+parts.day,timezone,timezone_source:"configured_pilot_timezone",
    started_at:new Date(snapshot.started_at).toISOString(),ended_at:snapshot.ended_at==null?null:new Date(snapshot.ended_at).toISOString(),
    duration_seconds:duration,status:"completed",updated_at:new Date(snapshot.captured_at).toISOString(),
    snapshot_source:snapshot.snapshot_source,
    workout:{id:id(w.id),name:str(w.name),objective:str(w.objective),muscle_groups:strings(w.muscle_groups),metadata_source:str(w.metadata_source)},
    exercises,summary:{total_sets:seen.size,total_reps:knownReps?reps:null,known_reps_sets:knownReps,work_sets:work,warmup_sets:warmup,unknown_type_sets:unknownType,
      recorded_load_volume_kg:knownLoads?volume:null,known_volume_sets:knownLoads,volume_coverage:knownLoads/seen.size,
      recorded_load_density_kg_per_min:knownLoads&&duration>0?volume/(duration/60):null,
      primary_muscle_distribution:[...muscles.values()]},
    data_quality:{legacy_metadata:snapshot.snapshot_source==="legacy_current_catalog",missing_occurrence_sets:missingOccurrence,
      unknown_load_sets:seen.size-recordedWeights,unknown_reps_sets:seen.size-knownReps,load_basis_known:false,
      actual_rest_available:false,per_set_time_measured:false,volume_is_recorded_load_only:true,
      exercise_order_incomplete:missingOccurrence>0||exercises.some(e=>e.position===null)}};
}

export function exportFilename(sessionId) {
  if(typeof sessionId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId))throw Error("invalid_payload");
  return "hypertro-"+sessionId.toLowerCase()+".json";
}

export function validateAck(ack,sessionId,revision,filename) {
  if(!ack||ack.ok!==true) return {ok:false,error:ack?.code==="destination_conflict"?"destination_conflict":"invalid_ack"};
  if(ack.session_id!==sessionId||ack.revision!==revision||ack.filename!==filename) return {ok:false,error:"invalid_ack"};
  return {ok:true};
}
