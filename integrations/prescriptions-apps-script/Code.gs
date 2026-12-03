// Standalone Apps Script. Do not paste into the Phase 1 export receiver.
// All environment-specific values are Script Properties; never log payloads or tokens.
function prescriptionConfig_(){
 const p=PropertiesService.getScriptProperties();
 const c={environment:p.getProperty("PRESCRIPTION_ENVIRONMENT"),url:p.getProperty("PRESCRIPTION_RECEIVER_URL"),secret:p.getProperty("PRESCRIPTION_INGRESS_SECRET"),pending:p.getProperty("PRESCRIPTION_PENDING_FOLDER_ID"),received:p.getProperty("PRESCRIPTION_RECEIVED_FOLDER_ID")};
 if(!["production","staging"].includes(c.environment)||!/^https:\/\/[a-z0-9-]+\.vercel\.app\/api\/prescriptions\/receive$/.test(c.url||"")||!c.secret||c.secret.length<32||!c.pending||!c.received||c.pending===c.received)throw Error("prescription_config_invalid");
 if(c.environment==="production"&&c.url!=="https://hypertro-app.vercel.app/api/prescriptions/receive")throw Error("prescription_wrong_environment");
 if(c.environment==="staging"&&["hypertro-app","treino20","hypertro-brunodjesusferreira12-oss-projects"].some(x=>c.url==="https://"+x+".vercel.app/api/prescriptions/receive"))throw Error("prescription_wrong_environment");
 return c;
}
function prescriptionFolders_(c){
 const from=DriveApp.getFolderById(c.pending),to=DriveApp.getFolderById(c.received);
 if(from.getName()!=="Pendentes"||to.getName()!=="Recebidas")throw Error("prescription_folder_invalid");
 const a=from.getParents(),b=to.getParents();
 if(!a.hasNext()||!b.hasNext())throw Error("prescription_parent_missing");
 const ap=a.next(),bp=b.next();
 if(a.hasNext()||b.hasNext()||ap.getId()!==bp.getId()||ap.getName()!==(c.environment==="production"?"Prescrições ChatGPT":"Prescrições ChatGPT - Homologação"))throw Error("prescription_folder_environment");
 return {from:from,to:to};
}
function prescriptionRequest_(c,raw,check){
 const headers={Authorization:"Bearer "+c.secret,"X-Hypertro-Environment":c.environment};
 if(check)headers["X-Hypertro-Check"]="1";
 const res=UrlFetchApp.fetch(c.url,{method:"post",contentType:"application/json; charset=utf-8",payload:raw,headers:headers,followRedirects:false,muteHttpExceptions:true,validateHttpsCertificates:true});
 if(res.getResponseCode()!==200)return {ok:false,status:res.getResponseCode()};
 try{return JSON.parse(res.getContentText())}catch{return {ok:false,status:200}}
}
function prescriptionRead_(file){
 const mime=file.getMimeType();
 if(mime==="application/vnd.google-apps.document"){
  const doc=DocumentApp.openById(file.getId());
  const tabs=doc.getTabs();
  if(tabs.length!==1||tabs[0].getChildTabs().length!==0)throw Error("prescription_document_tabs");
  return tabs[0].asDocumentTab().getBody().getText();
 }
 if(!["application/json","text/plain","application/octet-stream"].includes(mime)||file.getSize()>131072)throw Error("prescription_file_type");
 return file.getBlob().getDataAsString("UTF-8");
}
function processarPrescricoesHypertro(){
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(1000))return {sent:0,failed:0,skipped:0};
 try{
  const c=prescriptionConfig_(),folders=prescriptionFolders_(c),props=PropertiesService.getScriptProperties();
  let files;
  try{const token=props.getProperty("PRESCRIPTION_SCAN_CURSOR");files=token?DriveApp.continueFileIterator(token):folders.from.getFiles()}catch{files=folders.from.getFiles()}
  let sent=0,failed=0,skipped=0,scanned=0;
  while(files.hasNext()&&sent+failed<5&&scanned<100){
   const f=files.next();scanned++;
   const m=/^prescription-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-r([1-9][0-9]*)\.(json|gdoc)$/.exec(f.getName());
   if(!m){skipped++;continue}
   try{
    const modified=f.getLastUpdated().getTime(),raw=prescriptionRead_(f);
    if(Utilities.newBlob(raw).getBytes().length>131072)throw Error("prescription_too_large");
    const p=JSON.parse(raw);
    if(p.source!=="chatgpt_prescription"||p.schema_version!=="1.0"||p.prescription_id!==m[1]||p.revision!==Number(m[2]))throw Error("prescription_identity_mismatch");
    const a=prescriptionRequest_(c,raw,false);
    if(a.ok!==true||a.prescription_id!==p.prescription_id||a.revision!==p.revision||typeof a.inbox_id!=="string"||! /^[0-9a-f-]{36}$/.test(a.inbox_id))throw Error("prescription_no_ack");
    if(f.getLastUpdated().getTime()!==modified||prescriptionRead_(f)!==raw)throw Error("prescription_changed");
    f.moveTo(folders.to);sent++;
   }catch{failed++}
  }
  if(files.hasNext())props.setProperty("PRESCRIPTION_SCAN_CURSOR",files.getContinuationToken());else props.deleteProperty("PRESCRIPTION_SCAN_CURSOR");
  console.log("Prescrições recebidas="+sent+"; pendências com erro="+failed+"; ignoradas="+skipped);
  return {sent:sent,failed:failed,skipped:skipped};
 }finally{lock.releaseLock()}
}
function verificarReceptorPrescricoesHypertro(){
 const c=prescriptionConfig_();prescriptionFolders_(c);
 const r=prescriptionRequest_(c,"{}",true);
 if(r.ok!==true||r.environment!==c.environment||r.ready!==true)throw Error("prescription_receiver_not_ready"+(r.status?"_http_"+r.status:""));
 console.log("Receptor de prescrições verificado; nenhuma ficha criada.");
}
function instalarSincronizadorPrescricoesHypertro(){
 verificarReceptorPrescricoesHypertro();
 // Leave the Phase 1 scheduler and all unrelated triggers unchanged.
 const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="processarPrescricoesHypertro");
 if(triggers.length===0)ScriptApp.newTrigger("processarPrescricoesHypertro").timeBased().everyMinutes(10).create();
 if(triggers.length>1)throw Error("prescription_duplicate_triggers");
 console.log("Sincronizador de prescrições verificado e agendado.");
}
