import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {prescriptionOwner,receiveForConfiguredPilot,checkPrescriptionReceiver} from "@/lib/prescriptions/service";
export const runtime="nodejs";
export const maxDuration=15;
export async function POST(request:Request){
 const secret=process.env.PRESCRIPTION_INGRESS_SECRET||"";
 const configIssue=process.env.PRESCRIPTION_IMPORT_ENABLED!=="true"?"import_disabled":!prescriptionOwner()?"pilot_invalid":secret.length<32?"ingress_secret_invalid":secret===process.env.TRAINING_EXPORT_SECRET||secret===process.env.TRAINING_EXPORT_WORKER_SECRET?"ingress_secret_reused":null;
 if(configIssue){console.warn("prescription_health:"+configIssue);return NextResponse.json({ok:false},{status:503})}
 const expected=Buffer.from("Bearer "+secret),actual=Buffer.from(request.headers.get("authorization")||"");
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({ok:false},{status:401});
 const environment=process.env.VERCEL_ENV==="production"?"production":"staging";
 if(request.headers.get("x-hypertro-environment")!==environment)return NextResponse.json({ok:false},{status:403});
 if(request.headers.get("x-hypertro-check")==="1"){
  try{const issue=await checkPrescriptionReceiver();if(!issue)return NextResponse.json({ok:true,ready:true,environment});console.warn("prescription_health:"+issue);return NextResponse.json({ok:false,code:issue},{status:503})}catch{console.warn("prescription_health:database_exception")}
  return NextResponse.json({ok:false,code:"database_exception"},{status:503});
 }
 if(!request.body)return NextResponse.json({ok:false},{status:400});
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>131072){await reader.cancel();return NextResponse.json({ok:false},{status:413})}chunks.push(value)}
  const raw=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));const ack=await receiveForConfiguredPilot(raw);
  return NextResponse.json({ok:true,...ack});
 }catch{return NextResponse.json({ok:false},{status:422})}
}
