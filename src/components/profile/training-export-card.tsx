"use client";
import {useState,useTransition} from "react";
import {Cloud,ShieldCheck} from "lucide-react";
import {useRouter} from "next/navigation";
import {changeTrainingExportConsent,syncTrainingExportNow,exportTrainingHistory} from "@/app/training-export-actions";
import type {TrainingExportState} from "@/lib/training-export/service";

export function TrainingExportCard({state}:{state:TrainingExportState}){
  const [pending,startTransition]=useTransition();
  const [consent,setConsent]=useState(false);
  const [message,setMessage]=useState("");
  const router=useRouter();
  const run=(action:()=>Promise<{ok:boolean;message:string}>)=>startTransition(async()=>{
    try{const r=await action();setMessage(r.message);if(r.ok)router.refresh()}catch{setMessage("Falha de comunicação. Tente novamente.")}
  });
  const button="min-h-12 w-full rounded-2xl border border-white/10 px-3 py-2 text-sm font-bold disabled:opacity-40";
  const last=state.lastSync?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Fortaleza"}).format(new Date(state.lastSync)):"Ainda não sincronizado";
  return <section className="glass-card premium-border rounded-[28px] p-4 sm:p-5">
    <div className="flex items-center gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[rgba(125,224,71,0.14)] text-[var(--primary)]"><Cloud size={25}/></div>
      <div><h2 className="text-xl font-black">Integração esportiva / ChatGPT</h2><p className="text-xs text-[var(--muted)]">Via Google Drive privado · Piloto</p></div></div>
    <p className="mt-4 text-sm text-[var(--muted)]">Compartilhe somente seus treinos de musculação para análise esportiva. Não é uma conexão OAuth com o ChatGPT.</p>
    <p className="mt-3 font-bold text-[var(--primary)]">{!state.available?"Pausada pelo sistema":state.enabled?"Sincronização automática autorizada":"Desconectada"}</p>
    {!state.available && state.configIssues.length>0?<div role="status" className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/5 p-3 text-xs text-amber-300"><p className="font-bold">Configuração pendente</p><ul className="mt-2 list-disc space-y-1 pl-4">{state.configIssues.map(issue=><li key={issue}>{issue}</li>)}</ul><p className="mt-2">Corrija as variáveis no ambiente correspondente e faça um novo deploy. Não compartilhe tokens.</p></div>:null}
    <div className="mt-4 grid grid-cols-3 gap-2 text-center">{[["Sincronizados",state.sent],["Pendentes",state.pending],["Falhas",state.failed]].map(([label,value])=><div key={label} className="rounded-xl bg-white/5 p-2"><strong className="block text-lg">{value}</strong><span className="text-xs text-[var(--muted)]">{label}</span></div>)}</div>
    <p className="mt-3 text-xs text-[var(--muted)]">Última sincronização: {last}</p>
    {state.historyRequested?<p className="mt-2 text-xs text-[var(--muted)]">Histórico em processamento por lotes.</p>:null}
    {state.lastError?<p className="mt-2 text-xs text-amber-300">Há uma falha registrada. Tente sincronizar novamente.</p>:null}
    <div className="mt-4 grid gap-2">
      {!state.enabled?<><label className="flex items-start gap-2 text-xs text-[var(--muted)]"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Autorizo o envio dos meus treinos para a pasta privada configurada, para leitura e análise pelo ChatGPT.</label>
      <button className={button+" bg-[var(--primary)] text-black"} disabled={pending||!consent||!state.available} onClick={()=>run(()=>changeTrainingExportConsent(true))}>Ativar sincronização</button></>:<>
      <button className={button+" bg-[var(--primary)] text-black"} disabled={pending||!state.available} onClick={()=>run(syncTrainingExportNow)}>Sincronizar agora</button>
      <button className={button} disabled={pending||!state.available} onClick={()=>run(exportTrainingHistory)}>Exportar histórico completo</button>
      <button className={button+" text-red-400"} disabled={pending} onClick={()=>run(()=>changeTrainingExportConsent(false))}>Desconectar</button></>}
    </div>
    <p className="mt-4 flex gap-2 text-xs text-[var(--muted)]"><ShieldCheck size={16} className="shrink-0 text-[var(--primary)]"/> Desconectar cancela envios pendentes. Arquivos já gravados permanecem no Drive; um envio em andamento pode terminar.</p>
    {message?<p role="status" className="mt-3 text-sm">{message}</p>:null}
  </section>
}
