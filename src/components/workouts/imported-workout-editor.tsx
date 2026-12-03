"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Button,Card,Input,Field,Textarea} from "@/components/ui";
import {editImportedWorkout} from "@/app/prescription-actions";
import type {Workout} from "@/lib/types";
export function ImportedWorkoutEditor({workout}:{workout:Workout}){
 const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const exercises=workout.workout_exercises||[];
 const [rows,setRows]=useState(()=>exercises.map(e=>({id:e.id,sets:String(e.sets),reps_min:String(e.target_reps_min??""),reps_max:String(e.target_reps_max??""),weight_kg:e.target_weight_kg===null?"":String(e.target_weight_kg),rest_seconds:String(e.rest_seconds),notes:e.notes??""})));
 function change(i:number,key:"sets"|"reps_min"|"reps_max"|"weight_kg"|"rest_seconds"|"notes",value:string){setRows(old=>old.map((r,j)=>j===i?{...r,[key]:value}:r))}
 return <form className="grid gap-4" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const r=await editImportedWorkout(workout.id,workout.updated_at,rows.map(x=>({id:x.id,sets:Number(x.sets),reps_min:Number(x.reps_min),reps_max:Number(x.reps_max),weight_kg:x.weight_kg===""?null:Number(x.weight_kg),rest_seconds:Number(x.rest_seconds),notes:x.notes.trim()||null})));setMessage(r.message);if(r.ok){router.push("/workouts");router.refresh()}}finally{setBusy(false)}}}>
 <Card><h2 className="font-black text-xl">{workout.name}</h2><p className="text-sm text-[var(--muted)]">Ajuste os parâmetros sem alterar a ordem ou os exercícios. Para trocar exercícios, solicite uma nova ficha.</p></Card>
 {rows.map((r,i)=><Card key={r.id} className="grid gap-3"><h3 className="font-bold">{i+1}. {exercises[i].exercises?.name||"Exercício"}</h3><div className="grid grid-cols-2 gap-2">
 {(["sets","reps_min","reps_max","weight_kg","rest_seconds"] as const).map(key=><Field key={key} label={{sets:"Séries",reps_min:"Reps mín.",reps_max:"Reps máx.",weight_kg:"Carga (kg)",rest_seconds:"Descanso (s)"}[key]}><Input type="number" required={key!=="weight_kg"} min={key==="weight_kg"?0:key==="rest_seconds"?10:1} max={{sets:12,reps_min:100,reps_max:100,weight_kg:99999.99,rest_seconds:600}[key]} step={key==="weight_kg"?"0.01":"1"} value={r[key]} onChange={e=>change(i,key,e.target.value)}/></Field>)}</div>
 <Field label="Observações"><Textarea value={r.notes} maxLength={1000} onChange={e=>change(i,"notes",e.target.value)}/></Field></Card>)}
 <Button type="submit" disabled={busy||!rows.length}>Salvar ajustes</Button><Button type="button" variant="secondary" onClick={()=>router.push("/workouts")}>Cancelar</Button>{message&&<p role="status">{message}</p>}</form>
}
