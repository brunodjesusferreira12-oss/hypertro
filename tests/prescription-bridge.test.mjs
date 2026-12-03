import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../integrations/prescriptions-apps-script/Code.gs",import.meta.url),"utf8");
const id="00000000-0000-4000-8000-000000000031";
function fixture({status=200,ack=true,wrongEnv=false,mime="application/json",change=false}={}){
 const raw=JSON.stringify({source:"chatgpt_prescription",schema_version:"1.0",prescription_id:id,revision:1});
 let moved=0,calls=0,triggers=0,reads=0;
 const parent={getName:()=>wrongEnv?"Prescrições ChatGPT":"Prescrições ChatGPT - Homologação",getId:()=>"parent"};
 const iter=items=>({hasNext:()=>items.length>0,next:()=>items.shift(),getContinuationToken:()=>"cursor"});
 const file={getMimeType:()=>mime,getSize:()=>raw.length,getId:()=>"file",getName:()=>"prescription-"+id+"-r1."+(mime.includes("google-apps")?"gdoc":"json"),getLastUpdated:()=>new Date(0),getBlob:()=>({getDataAsString:()=>{reads++;return change&&reads>1?raw+" ":raw}}),moveTo:()=>{moved++}};
 const folders={pending:{getName:()=>"Pendentes",getParents:()=>iter([parent]),getFiles:()=>iter([file])},received:{getName:()=>"Recebidas",getParents:()=>iter([parent])}};
 const props={PRESCRIPTION_ENVIRONMENT:"staging",PRESCRIPTION_RECEIVER_URL:"https://preview-test.vercel.app/api/prescriptions/receive",PRESCRIPTION_INGRESS_SECRET:"x".repeat(40),PRESCRIPTION_PENDING_FOLDER_ID:"pending",PRESCRIPTION_RECEIVED_FOLDER_ID:"received"};
 const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})},DriveApp:{getFolderById:id=>folders[id]},DocumentApp:{openById:()=>({getTabs:()=>[{getChildTabs:()=>[],asDocumentTab:()=>({getBody:()=>({getText:()=>raw})})}]})},Utilities:{newBlob:s=>({getBytes:()=>Buffer.from(s)})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},UrlFetchApp:{fetch:(_url,opts)=>{calls++;assert.equal(opts.followRedirects,false);assert.equal(opts.headers["X-Hypertro-Environment"],"staging");return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(opts.headers["X-Hypertro-Check"]?{ok:true,ready:true,environment:"staging"}:{ok:ack,inbox_id:id,prescription_id:id,revision:1})}}},ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({everyMinutes:()=>({create:()=>triggers++})})})},console:{log:()=>{}}});
 vm.runInContext(code,ctx);return {ctx,state:()=>({moved,calls,triggers})};
}
test("moves JSON only after exact ack",()=>{const f=fixture();f.ctx.processarPrescricoesHypertro();assert.equal(f.state().moved,1)});
test("native Docs carrier works",()=>{const f=fixture({mime:"application/vnd.google-apps.document"});f.ctx.processarPrescricoesHypertro();assert.equal(f.state().moved,1)});
test("failed receipt stays pending",()=>{for(const args of [{status:401},{ack:false},{change:true}]){const f=fixture(args);f.ctx.processarPrescricoesHypertro();assert.equal(f.state().moved,0)}});
test("rejects mismatched folder environment",()=>{const f=fixture({wrongEnv:true});assert.throws(()=>f.ctx.processarPrescricoesHypertro());assert.equal(f.state().calls,0)});
test("installer checks endpoint without creating a prescription",()=>{const f=fixture();f.ctx.instalarSincronizadorPrescricoesHypertro();assert.deepEqual(f.state(),{moved:0,calls:1,triggers:1})});
