import {NextResponse} from 'next/server';
import {getMotoLabCommercial,saveMotoLabCommercial} from '../../../../lib/motolab-commercial-db';
import {parseMotoLabCommercial} from '../../../../lib/motolab-commercial';
import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(){try{return reply({commercial:await getMotoLabCommercial()})}catch{return reply({error:'Nie można odczytać cennika MotoLab.'},503)}}
export async function PUT(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 const raw=await boundedAuthBody(request,16384);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let body;try{body=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 const commercial=parseMotoLabCommercial(body?.commercial);if(!commercial)return reply({error:'Sprawdź ceny, unikalność kodów, rabaty i daty.'},400);
 try{const saved=await saveMotoLabCommercial(commercial);return saved?reply({commercial:saved}):reply({error:'Cennik został zmieniony. Odśwież przed zapisem.'},409)}catch{return reply({error:'Nie udało się zapisać cennika.'},503)}
}
