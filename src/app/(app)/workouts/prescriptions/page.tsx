import Link from "next/link";
import {redirect} from "next/navigation";
import {getAuthenticatedUser} from "@/lib/data";
import {prescriptionOwner,reviewOwnPrescriptions} from "@/lib/prescriptions/service";
import {PrescriptionReview} from "@/components/workouts/prescription-review";
export default async function PrescriptionsPage(){
 const user=await getAuthenticatedUser();if(!user)redirect("/login");
 if(user.id!==prescriptionOwner())redirect("/workouts");
 let data:Awaited<ReturnType<typeof reviewOwnPrescriptions>>=null;
 try{data=await reviewOwnPrescriptions()}catch{}
 return <div className="grid gap-4"><Link href="/workouts" className="text-[var(--primary)]">← Meus treinos</Link><h1 className="text-3xl font-black">Prescrições ChatGPT</h1><p className="text-[var(--muted)]">Revise as fichas antes de adicionar aos treinos. Os exercícios e vídeos vêm da biblioteca existente.</p>{data?<PrescriptionReview reviews={data.reviews} catalog={data.catalog}/>:<p>Integração indisponível. Nenhuma ficha foi modificada.</p>}</div>
}
