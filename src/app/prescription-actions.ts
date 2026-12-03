"use server";
import {revalidatePath} from "next/cache";
import {receiveOwnPrescription,approveOwnPrescription,rejectOwnPrescription} from "@/lib/prescriptions/service";
export async function stagePrescription(raw:string){try{const ok=await receiveOwnPrescription(raw);if(ok)revalidatePath("/workouts/prescriptions");return {ok,message:ok?"Ficha recebida para revisão.":"Importação indisponível."}}catch{return {ok:false,message:"Prescrição inválida ou revisão conflitante."}}}
export async function approvePrescription(id:string,mapping:unknown,confirmed:boolean){try{const ok=await approveOwnPrescription(id,mapping,confirmed);if(ok){revalidatePath("/workouts");revalidatePath("/workouts/prescriptions")}return {ok,message:ok?"Fichas adicionadas aos seus treinos.":"Não foi possível importar. Atualize e revise a ficha."}}catch{return {ok:false,message:"Não foi possível importar a ficha."}}}
export async function rejectPrescription(id:string){try{const ok=await rejectOwnPrescription(id);if(ok)revalidatePath("/workouts/prescriptions");return {ok,message:ok?"Prescrição recusada.":"Não foi possível recusar."}}catch{return {ok:false,message:"Não foi possível recusar."}}}
