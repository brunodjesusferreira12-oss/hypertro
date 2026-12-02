import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {getTrainingExportConfig} from "@/lib/training-export/config";
import {processTrainingExports} from "@/lib/training-export/service";
export const runtime="nodejs";
export const maxDuration=60;
export async function POST(request:Request){
  const config=getTrainingExportConfig();if(!config)return NextResponse.json({ok:false},{status:503});
  const expected=Buffer.from("Bearer "+config.workerSecret);
  const actual=Buffer.from(request.headers.get("authorization")||"");
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({ok:false},{status:401});
  try{return NextResponse.json({ok:true,...await processTrainingExports(3)})}
  catch{return NextResponse.json({ok:false},{status:503})}
}
