import {NextResponse} from 'next/server';
import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
import {validPartnerJobId} from '../../../../lib/partner-jobs';
import {getPartnerJob} from '../../../../lib/partner-jobs-db';
import {normalizePartnerResult,normalizeResultCorrection} from '../../../../lib/partner-results';
import {sanitizePartnerChart} from '../../../../lib/partner-result-chart';
import {getPartnerResult,getPartnerChart,savePartnerResult,listPartnerResultHistory} from '../../../../lib/partner-results-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{
 const p=new URL(request.url).searchParams,id=p.get('id');if(!validPartnerJobId(id))return reply({error:'Niepoprawne zlecenie.'},400);
 if(p.get('chart')==='1'){
  const v=p.get('revision');const revision=v===null?null:Number(v);if(revision!==null&&(!Number.isInteger(revision)||revision<1||revision>10))return reply({error:'Niepoprawna wersja.'},400);const chart=await getPartnerChart(id,revision);if(!chart)return reply({error:'Brak wykresu.'},404);
  return new Response(new Uint8Array(chart),{headers:{...headers,'Content-Type':'image/jpeg','Content-Disposition':'attachment; filename="TF-'+id+'-wykres.jpg"','X-Content-Type-Options':'nosniff'}});
 }
 const job=await getPartnerJob(id);if(!job)return reply({error:'Nie znaleziono zlecenia.'},404);
 return reply({job:{id:job.id,vehicle:job.vehicle,engine:job.engine,partner:job.partner,status:job.status,linked:!!job.setupId,setupVersion:job.setupVersion},result:await getPartnerResult(id),history:await listPartnerResultHistory(id)});
 }catch{return reply({error:'Nie udało się pobrać wyniku.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const raw=await boundedAuthBody(request,3000000);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||!validPartnerJobId(b.id))return reply({error:'Niepoprawne zlecenie.'},400);
 const input=normalizePartnerResult(b);if(!input)return reply({error:'Sprawdź dane pomiaru, wykres i potwierdzenia.'},400);
 let chart:Buffer|null=null;
 if(input.chartBase64){try{chart=await sanitizePartnerChart(input.chartBase64)}catch{return reply({error:'Wykres musi być poprawnym JPG/PNG do 2 MB i 16 mln pikseli.'},400)}}
 const correction=b.correction===undefined?null:normalizeResultCorrection(b.correction);if(b.correction!==undefined&&!correction)return reply({error:'Podaj poprawną wersję i uzasadnienie korekty.'},400);const result=await savePartnerResult(b.id,input.run,input.shareWithCustomer,chart,correction);
 const errors:Record<string,string>={missing:'Nie znaleziono zlecenia.',detached:'Konfiguracja lub konto nie jest już dostępne.',status:'Najpierw oznacz zlecenie jako przekazane lub ustal termin.',exists:'Wynik tego zlecenia już zapisano.',conflict:'Wersja wyniku zmieniła się lub osiągnięto limit korekt.',limit:'Osiągnięto limit pomiarów konfiguracji.'};
 if(result!=='ok')return reply({error:errors[result]??'Błąd zapisu.'},result==='missing'?404:409);
 return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać wyniku.'},503)}
}
