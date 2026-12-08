import {NextResponse} from 'next/server';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {validVehicleId} from '../../../lib/garage-vehicle';
import {normalizePartnerJob,partnerPrint,partnerStatuses,validPartnerAppointment,validPartnerJobId,type PartnerStatus} from '../../../lib/partner-jobs';
import {listPartnerJobs,getPartnerJob,partnerSetupPreview,createPartnerJob,updatePartnerJob,setPartnerJobStatus,setPartnerAppointment,listPartnerEvents,deletePartnerJob} from '../../../lib/partner-jobs-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{
 const p=new URL(request.url).searchParams,printId=p.get('printId'),setupId=p.get('setupId');
 if(printId!==null){if(!validPartnerJobId(printId))return reply({error:'Niepoprawne zlecenie.'},400);const job=await getPartnerJob(printId);return job?reply({job:partnerPrint(job)}):reply({error:'Nie znaleziono zlecenia.'},404)}
 if(setupId!==null){if(!validVehicleId(setupId))return reply({error:'Niepoprawna konfiguracja.'},400);const preview=await partnerSetupPreview(setupId);return preview?reply({preview}):reply({error:'Nie znaleziono konfiguracji.'},404)}
 const eventId=p.get('eventId');if(eventId!==null){if(!validPartnerJobId(eventId))return reply({error:'Niepoprawne zlecenie.'},400);return reply({events:await listPartnerEvents(eventId)})}
 const page=Number(p.get('page')??'1'),status=p.get('status')??'',customerId=p.get('customerId');if(customerId!==null&&!validPartnerJobId(customerId))return reply({error:'Niepoprawne konto.'},400);
 if(!Number.isInteger(page)||page<1||page>100000||status&&!Object.hasOwn(partnerStatuses,status))return reply({error:'Niepoprawne filtry.'},400);
 return reply(await listPartnerJobs(page,status,customerId));
 }catch{return reply({error:'Nie udało się pobrać zleceń.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const raw=await boundedAuthBody(request,40000);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Niepoprawna operacja.'},400);
 if(b.action==='create'||b.action==='update'){
  const input=normalizePartnerJob(b.job);if(!input||b.reviewed!==true)return reply({error:'Sprawdź dane i potwierdź zakres przekazywany partnerowi.'},400);
  if(b.action==='create'){
   const setupId=b.setupId??null;if(setupId!==null&&!validVehicleId(setupId))return reply({error:'Niepoprawna konfiguracja.'},400);
   const job=await createPartnerJob(input,setupId);return job?reply({job}):reply({error:'Konfiguracja już nie istnieje.'},409)
  }
  if(!validPartnerJobId(b.id))return reply({error:'Niepoprawne zlecenie.'},400);
  const job=await updatePartnerJob(b.id,input);return job?reply({job}):reply({error:'Zlecenie nie istnieje lub zostało już przekazane.'},409)
 }
 if(!validPartnerJobId(b.id))return reply({error:'Niepoprawne zlecenie.'},400);
 if(b.action==='status'&&typeof b.status==='string'&&Object.hasOwn(partnerStatuses,b.status)&&typeof b.expected==='string'&&Object.hasOwn(partnerStatuses,b.expected)){const reason=typeof b.reason==='string'?b.reason.trim():'';if(reason.length>500||/[\u0000-\u001f\u007f]/.test(reason)||(['cancelled','completed'].includes(b.status)&&!reason))return reply({error:'Podaj uzasadnienie operacji.'},400);const job=await setPartnerJobStatus(b.id,b.status as PartnerStatus,b.expected as PartnerStatus,reason);return job?reply({job}):reply({error:'Niedozwolone przejście lub zmiana równoległa. Sprawdź termin i odśwież.'},409)}
 if(b.action==='appointment'&&validPartnerAppointment(b.appointment)&&typeof b.expected==='string'&&Object.hasOwn(partnerStatuses,b.expected)){const job=await setPartnerAppointment(b.id,b.appointment,b.expected as PartnerStatus);return job?reply({job}):reply({error:'Termin nieaktualny lub niedozwolona zmiana.'},409)}
 if(b.action==='delete'){return await deletePartnerJob(b.id)?reply({ok:true}):reply({error:'Można usunąć tylko niewysłany szkic lub gotowe zlecenie bez wyniku.'},409)}
 return reply({error:'Nieznana operacja.'},400);
 }catch{return reply({error:'Nie udało się zapisać zlecenia.'},503)}
}
