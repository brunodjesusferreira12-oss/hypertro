import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const code=readFileSync(new URL("../integrations/apps-script/Code.gs",import.meta.url),"utf8");
function setup(environment){
  const files=new Map(),secret="synthetic-secret-0000000000000000000",properties={HYPERTRO_TOKEN:secret,HYPERTRO_FOLDER_ID:"fake-folder",HYPERTRO_ENVIRONMENT:environment};
  let lockBusy=false,writes=0;
  const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties[k]??null})},
    DriveApp:{getFolderById:()=>({getName:()=>"Fake folder",getFilesByName:name=>{let a=(files.get(name)||[]).slice();return {hasNext:()=>a.length>0,next:()=>a.shift()}},createFile:(name,content)=>{writes++;const file={content,getBlob(){return {getDataAsString:()=>file.content}},setContent(c){writes++;file.content=c}};files.set(name,[file])}})},
    LockService:{getScriptLock:()=>({tryLock:()=>!lockBusy,hasLock:()=>!lockBusy,releaseLock:()=>{}})},
    ContentService:{MimeType:{JSON:"json"},createTextOutput:s=>({setMimeType:()=>s})},MimeType:{PLAIN_TEXT:"text"}};
  runInNewContext(code,ctx,{timeout:1000});
  const session_id="10000000-0000-4000-8000-000000000001",filename="hypertro-"+session_id+".json";
  const data={session_id,source:"hypertro",schema_version:"1.0",status:"completed",revision:1,exercises:[{sets:[{reps:5}]}]};
  const send=(d=data,token=secret,name=filename,mode)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({data:d,token,filename:name,environment:mode})}}));
  const verify=(mode,token=secret)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({action:"verify",environment:mode,token})}}));
  return {files,data,filename,secret,send,verify,writes:()=>writes,busy:v=>{lockBusy=v},badJson:()=>JSON.parse(ctx.doPost({postData:{contents:"{"}}))};
}
test("invalid token and traversal cannot write",()=>{const s=setup();assert.equal(s.send(s.data,"wrong").ok,false);assert.equal(s.send(s.data,s.secret,"../test.json").ok,false);assert.equal(s.writes(),0)});
test("first write and replay are idempotent",()=>{const s=setup();assert.equal(s.send().ok,true);assert.equal(s.send().ok,true);assert.equal(s.writes(),1)});
test("same revision differing content rejected",()=>{const s=setup();s.send();assert.equal(s.send({...s.data,exercises:[{sets:[{reps:6}]}]}).code,"destination_conflict");assert.equal(s.writes(),1)});
test("new revision replaces, old revision rejected",()=>{const s=setup();s.send();assert.equal(s.send({...s.data,revision:2}).ok,true);assert.equal(s.send().code,"destination_conflict");assert.equal(s.writes(),2)});
test("lock busy and duplicate file fail closed",()=>{const s=setup();s.send();s.busy(true);assert.equal(s.send({...s.data,revision:2}).code,"busy");s.busy(false);s.files.set(s.filename,[...s.files.get(s.filename),...s.files.get(s.filename)]);assert.equal(s.send({...s.data,revision:2}).code,"destination_conflict");assert.equal(s.writes(),1)});
test("malformed body fails",()=>{const s=setup();assert.equal(s.badJson().ok,false);assert.equal(s.writes(),0)});

test("public GET returns liveness only",()=>{
  const ctx={ContentService:{MimeType:{JSON:"json"},createTextOutput:s=>({setMimeType:()=>s})}};
  runInNewContext(code,ctx,{timeout:1000});
  assert.deepEqual(JSON.parse(ctx.doGet()),{ok:true,service:"Hypertro Training Export",version:"1.0",status:"online"});
});

test("production rejects staging, missing environment and test payload",()=>{const s=setup("production");assert.equal(s.send().code,"environment_mismatch");assert.equal(s.send(s.data,s.secret,s.filename,"staging").code,"environment_mismatch");assert.equal(s.send({...s.data,test:true},s.secret,s.filename,"production").code,"invalid_payload");assert.equal(s.writes(),0);assert.equal(s.send(s.data,s.secret,s.filename,"production").ok,true)});
test("staging rejects production environment",()=>{const s=setup("staging");assert.equal(s.send(s.data,s.secret,s.filename,"production").code,"environment_mismatch");assert.equal(s.writes(),0)});
test("authenticated production verification never writes",()=>{const s=setup("production");assert.equal(s.verify("production","wrong").code,"unauthorized");assert.equal(s.verify("staging").code,"environment_mismatch");assert.deepEqual(s.verify("production"),{ok:true,service:"Hypertro Training Export",environment:"production",verified:true});assert.equal(s.writes(),0)});
