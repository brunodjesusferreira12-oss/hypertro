"use server";
import {revalidatePath} from "next/cache";
import {enqueueOwnHistory,retryOwnExports,setOwnTrainingExportConsent,processTrainingExports} from "@/lib/training-export/service";
export async function changeTrainingExportConsent(enabled:boolean){
  try{
    const ok=await setOwnTrainingExportConsent(enabled);
    if(ok)revalidatePath("/profile");
    return {ok,message:ok?(enabled?"Sincronização autorizada.":"Sincronização desativada."):"Integração indisponível."};
  }catch{return {ok:false,message:"Não foi possível atualizar a integração."}}
}
export async function syncTrainingExportNow(){
  try{const ok=await retryOwnExports();revalidatePath("/profile");return {ok,message:ok?"Fila processada; pendências restantes serão retomadas.":"Sincronização indisponível."}}
  catch{return {ok:false,message:"Não foi possível processar a fila."}}
}
export async function exportTrainingHistory(){
  try{
    const n=await enqueueOwnHistory();if(n===null)return {ok:false,message:"Exportação indisponível."};
    try{await processTrainingExports(2)}catch{}
    revalidatePath("/profile");
    return {ok:true,message:n+" sessões adicionadas à fila. Repita para carregar o próximo lote (até 25)."};
  }catch{return {ok:false,message:"Não foi possível adicionar o histórico."}}
}
