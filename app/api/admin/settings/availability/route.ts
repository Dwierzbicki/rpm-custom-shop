import {NextResponse} from 'next/server';
import {getShopAvailability,saveShopAvailability} from '../../../../lib/shop-availability-db';
import {availabilityEnabled,validShopAvailability} from '../../../../lib/shop-availability';
import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(){try{return reply({availability:await getShopAvailability(),active:availabilityEnabled()})}catch{return reply({error:'Nie można odczytać dostępności sklepu.'},503)}}
export async function PUT(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON'},415);
 const raw=await boundedAuthBody(request,1024);if(raw===null)return reply({error:'Zbyt duże żądanie'},413);
 let value:unknown;try{value=JSON.parse(raw)?.availability}catch{return reply({error:'Niepoprawny JSON'},400)}
 if(!validShopAvailability(value))return reply({error:'Wymagane dwa ustawienia logiczne'},400);
 if(!availabilityEnabled())return reply({error:'Tryb dostępności nie został aktywowany na serwerze.'},409);
 try{await saveShopAvailability(value);return reply({availability:value,active:true})}catch{return reply({error:'Nie udało się zapisać ustawień'},503)}
}
