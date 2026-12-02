// Dedicated Apps Script deployment. Do not replace the existing wearable receiver.
// Set Script Properties HYPERTRO_FOLDER_ID, HYPERTRO_TOKEN, WORKER_URL, WORKER_SECRET.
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
