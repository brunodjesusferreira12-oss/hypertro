// Dedicated Apps Script deployment. Do not replace the existing wearable receiver.
// Set Script Properties HYPERTRO_FOLDER_ID, HYPERTRO_TOKEN, HYPERTRO_ENVIRONMENT, WORKER_URL, WORKER_SECRET.
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function equal_(a,b){
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  var d=0;for(var i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;
}
function canonical_(value){
  if(Array.isArray(value))return "["+value.map(canonical_).join(",")+"]";
  if(value!==null&&typeof value==="object")return "{"+Object.keys(value).sort().map(function(k){return JSON.stringify(k)+":"+canonical_(value[k]);}).join(",")+"}";
  return JSON.stringify(value);
}
function doPost(e){
  var lock=null;
  try{
    var props=PropertiesService.getScriptProperties(), secret=props.getProperty("HYPERTRO_TOKEN"), folderId=props.getProperty("HYPERTRO_FOLDER_ID");
    if(!secret||secret.length<32||!folderId)return json_({ok:false,code:"unconfigured"});
    var raw=e&&e.postData&&e.postData.contents;
    if(typeof raw!=="string"||raw.length>1000000)return json_({ok:false,code:"invalid_payload"});
    var req=JSON.parse(raw),data=req&&req.data;
    if(!req||!equal_(req.token,secret))return json_({ok:false,code:"unauthorized"});
    // A missing environment is accepted only for the existing staging receiver.
    // Production fails closed on preview/local sends and explicit test data.
    var environment=props.getProperty("HYPERTRO_ENVIRONMENT")||"staging";
    if(environment!=="production"&&environment!=="staging")return json_({ok:false,code:"unconfigured"});
    if((environment==="production"&&req.environment!=="production")||
      (environment==="staging"&&req.environment!==undefined&&req.environment!=="staging"))
      return json_({ok:false,code:"environment_mismatch"});
    if(req.action==="verify"){
      // Authenticated, read-only receiver check; never returns folder ID or token.
      DriveApp.getFolderById(folderId).getName();
      return json_({ok:true,service:"Hypertro Training Export",environment:environment,verified:true});
    }
    if(environment==="production"&&(data&&data.test===true))return json_({ok:false,code:"invalid_payload"});
    if(!data||data.source!=="hypertro"||data.schema_version!=="1.0"||data.status!=="completed"||
      typeof data.session_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.session_id)||
      !Number.isInteger(data.revision)||data.revision<1||!Array.isArray(data.exercises)||data.exercises.length<1||
      req.filename!=="hypertro-"+data.session_id.toLowerCase()+".json")return json_({ok:false,code:"invalid_payload"});
    lock=LockService.getScriptLock();if(!lock.tryLock(5000))return json_({ok:false,code:"busy"});
    var folder=DriveApp.getFolderById(folderId), files=folder.getFilesByName(req.filename), old=null, file=null;
    if(files.hasNext()){file=files.next();if(files.hasNext())return json_({ok:false,code:"destination_conflict"});
      try{old=JSON.parse(file.getBlob().getDataAsString("UTF-8"));}catch{return json_({ok:false,code:"destination_conflict"});}
      if(!old||old.source!=="hypertro"||old.session_id!==data.session_id||!Number.isInteger(old.revision)||old.revision>data.revision)return json_({ok:false,code:"destination_conflict"});
      if(old.revision===data.revision&&canonical_(old)!==canonical_(data))return json_({ok:false,code:"destination_conflict"});
    }
    var content=JSON.stringify(data,null,2);
    if(!file)folder.createFile(req.filename,content,MimeType.PLAIN_TEXT);
    else if(old.revision<data.revision)file.setContent(content);
    return json_({ok:true,session_id:data.session_id,revision:data.revision,filename:req.filename});
  }catch{return json_({ok:false,code:"receiver_error"});}
  finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
// Optional time-driven trigger, install only after isolated end-to-end validation.
// Calls the protected worker; it does not read or export wearable files.
function runHypertroExportWorker(){
  var props=PropertiesService.getScriptProperties(),url=props.getProperty("WORKER_URL"),secret=props.getProperty("WORKER_SECRET");
  if(!url||!/^https:\/\/[A-Za-z0-9.-]+\/api\/training-export\/process$/.test(url)||!secret||secret.length<32)throw Error("worker_unconfigured");
  var response=UrlFetchApp.fetch(url,{method:"post",headers:{Authorization:"Bearer "+secret},followRedirects:false,muteHttpExceptions:true});
  if(response.getResponseCode()!==200)throw Error("worker_unavailable");
  var ack=JSON.parse(response.getContentText());if(!ack||ack.ok!==true)throw Error("worker_unavailable");
}

// Public liveness only: never expose settings, identity, data or credentials.
function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      service: "Hypertro Training Export",
      version: "1.0",
      status: "online"
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run in the new Apps Script project editor after deployment. No test workout
// is written to the real folder. Follow only Google's ContentService GET redirect.
function verificarReceptorHypertro(){
  var props=PropertiesService.getScriptProperties(),token=props.getProperty("HYPERTRO_TOKEN");
  var environment=props.getProperty("HYPERTRO_ENVIRONMENT");
  var url=props.getProperty("HYPERTRO_EXEC_URL");
  if(!token||token.length<32)throw Error("HYPERTRO_TOKEN ausente ou com menos de 32 caracteres");
  if(environment!=="production"&&environment!=="staging")throw Error("HYPERTRO_ENVIRONMENT deve ser production ou staging");
  if(!props.getProperty("HYPERTRO_FOLDER_ID"))throw Error("HYPERTRO_FOLDER_ID ausente");
  if(!url||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url))throw Error("HYPERTRO_EXEC_URL ausente ou invalida: use a URL /exec");
  function send(chave,mode){
    var res=UrlFetchApp.fetch(url,{method:"post",contentType:"application/json",
      payload:JSON.stringify({token:chave,environment:mode,action:"verify"}),
      followRedirects:false,muteHttpExceptions:true});
    if(res.getResponseCode()===302||res.getResponseCode()===303){
      var headers=res.getAllHeaders(),location=headers.Location||headers.location;
      if(typeof location!=="string"||!/^https:\/\/script\.googleusercontent\.com\/macros\/echo\?/.test(location))throw Error("invalid_redirect");
      res=UrlFetchApp.fetch(location,{method:"get",followRedirects:false,muteHttpExceptions:true});
    }
    if(res.getResponseCode()!==200)throw Error("receiver_unavailable");
    return JSON.parse(res.getContentText());
  }
  var denied=send(token+"-invalid",environment);
  if(denied.ok!==false||denied.code!=="unauthorized")throw Error("authentication_failed");
  var other=send(token,environment==="production"?"staging":"production");
  if(other.ok!==false||other.code!=="environment_mismatch")throw Error("environment_isolation_failed");
  var ack=send(token,environment);
  if(ack.ok!==true||ack.verified!==true||ack.environment!==environment)throw Error("verification_failed");
  console.log("Autenticação: APROVADA");
  console.log("Isolamento de ambiente: APROVADO");
  console.log("Acesso ao destino: APROVADO");
  console.log("RECEPTOR HOMOLOGADO SEM GRAVAR TREINO FICTÍCIO");
}

// Execute only after configuring the corresponding worker URL and secret.
// Check worker first; never install a timer that is known to be misconfigured.
function instalarSincronizadorHypertro(){
  runHypertroExportWorker();
  var triggers=ScriptApp.getProjectTriggers().filter(function(t){return t.getHandlerFunction()==="runHypertroExportWorker";});
  if(triggers.length===0)ScriptApp.newTrigger("runHypertroExportWorker").timeBased().everyMinutes(10).create();
  else if(triggers.length>1)throw Error("duplicate_worker_triggers");
  console.log("Sincronizador verificado e agendado.");
}
