"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button,Card,Select,Textarea} from "@/components/ui";
import {stagePrescription,approvePrescription,rejectPrescription} from "@/app/prescription-actions";
import type {Review,ReviewCatalog} from "@/lib/prescriptions/service";
const days=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function ReviewCard({review,catalog}:{review:Review;catalog:ReviewCatalog[]}){
 const router=useRouter(),[mapping,setMapping]=useState(review.mapping),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const p=review.payload;
 const complete=mapping.every(w=>w.every(Boolean));
 async function decide(approve:boolean){setBusy(true);try{const r=approve?await approvePrescription(review.id,mapping,confirmed):await rejectPrescription(review.id);setMessage(r.message);if(r.ok)router.refresh()}finally{setBusy(false)}}
 return <Card className="grid gap-4"><h2 className="text-xl font-black">{p.title}</h2>{p.notes&&<p className="whitespace-pre-wrap text-sm">{p.notes}</p>}
 {p.workouts.map((w,i)=><section className="grid gap-2 rounded-xl border border-[var(--border)] p-3" key={i}><h3 className="font-bold">{w.name}</h3><p className="text-sm text-[var(--muted)]">{w.objective} · {w.days_of_week.map(d=>days[d]).join(", ")} · {w.estimated_duration_minutes} min</p>{w.notes&&<p className="text-sm whitespace-pre-wrap">{w.notes}</p>}{w.exercises.map((e,j)=><div className="grid gap-2 border-t border-white/10 pt-2" key={j}><strong>{j+1}. {e.exercise_name}</strong><p className="text-sm">{e.sets} × {e.reps_min}–{e.reps_max} · {e.rest_seconds}s · {e.weight_kg===null?"Carga a definir":e.weight_kg+" kg"}</p>{e.notes&&<p className="text-sm whitespace-pre-wrap">{e.notes}</p>}<label className="grid gap-1 text-xs text-[var(--muted)]">Exercício do catálogo<Select value={mapping[i][j]||""} disabled={busy} onChange={ev=>{setConfirmed(false);setMapping(old=>old.map((a,k)=>k===i?a.map((v,l)=>l===j?ev.target.value||null:v):a))}}><option value="">Selecionar exercício</option>{catalog.map(c=><option key={c.id} value={c.id}>{c.name} — {c.equipment||c.primary_muscle||"Catálogo"}</option>)}</Select></label></div>)}</section>)}
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>Confirmei exercícios, séries, repetições e intervalos. Adicionar novas fichas sem substituir as anteriores.</label><Button disabled={!confirmed||!complete||busy} onClick={()=>decide(true)}>Aprovar e adicionar</Button><Button variant="secondary" disabled={busy} onClick={()=>decide(false)}>Recusar prescrição</Button>{message&&<p role="status" className="text-sm">{message}</p>}</Card>
}
export function PrescriptionReview({reviews,catalog}:{reviews:Review[];catalog:ReviewCatalog[]}){
 const router=useRouter(),[raw,setRaw]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 return <div className="grid gap-4">{reviews.length?reviews.map(r=><ReviewCard key={r.id} review={r} catalog={catalog}/>):<Card>Nenhuma prescrição pendente.</Card>}<Card className="grid gap-3"><h2 className="font-bold">Importação manual alternativa</h2><p className="text-xs text-[var(--muted)]">Cole o JSON recebido na conversa. Esta ação apenas cria uma ficha pendente de aprovação.</p><Textarea aria-label="JSON da prescrição" value={raw} maxLength={131072} onChange={e=>setRaw(e.target.value)}/><Button disabled={busy||!raw.trim()} onClick={async()=>{setBusy(true);try{const r=await stagePrescription(raw);setMessage(r.message);if(r.ok){setRaw("");router.refresh()}}finally{setBusy(false)}}}>Revisar JSON</Button>{message&&<p role="status" className="text-sm">{message}</p>}</Card></div>
}
