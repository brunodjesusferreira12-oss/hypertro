export function makeExportPayload(snapshot: unknown, revision: number): {session_id:string; revision:number; source:string; schema_version:string; [key:string]:unknown};
export function exportFilename(sessionId:string):string;
export function validateAck(ack:unknown,sessionId:string,revision:number,filename:string):{ok:true}|{ok:false;error:"invalid_ack"|"destination_conflict"};
