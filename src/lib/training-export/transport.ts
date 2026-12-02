import "server-only";
import {exportFilename,validateAck} from "./contract.mjs";

type Result = {ok:true}|{ok:false;error:string};
export async function sendTrainingExport(config:{url:string;secret:string;environment:"production"|"staging"},payload:ReturnType<typeof import("./contract.mjs").makeExportPayload>):Promise<Result>{
  const filename=exportFilename(payload.session_id);
  const body=JSON.stringify({token:config.secret,environment:config.environment,filename,data:payload});
  if(new TextEncoder().encode(body).length>1000000)return {ok:false,error:"invalid_payload"};
  const signal=AbortSignal.timeout(8000);
  try{
    let response=await fetch(config.url,{method:"POST",headers:{"content-type":"application/json"},body,signal,redirect:"manual",cache:"no-store"});
    if(response.status===302||response.status===303){
      const location=response.headers.get("location");
      if(!location)return {ok:false,error:"invalid_ack"};
      const url=new URL(location,config.url);
      if(url.protocol!=="https:"||url.hostname!=="script.googleusercontent.com"||url.port||url.username||url.password||url.pathname!=="/macros/echo")return {ok:false,error:"invalid_ack"};
      // Google ContentService redirects the acknowledgement. Never forward the POST or token.
      response=await fetch(url,{method:"GET",signal,redirect:"error",cache:"no-store"});
    }
    if(!response.ok)return {ok:false,error:"http_error"};
    let ack:unknown;
    try{const raw=await response.text();if(raw.length>8192)return {ok:false,error:"invalid_ack"};ack=JSON.parse(raw)}catch{return {ok:false,error:signal.aborted?"timeout":"invalid_ack"}}
    return validateAck(ack,payload.session_id,payload.revision,filename);
  }catch{return {ok:false,error:signal.aborted?"timeout":"network"}}
}
