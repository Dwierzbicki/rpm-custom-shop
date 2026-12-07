import {NextResponse} from 'next/server';
import {customerPrivacyInventory} from '../../../../lib/customer-privacy-inventory';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function GET(request:Request){
 try{const p=new URL(request.url).searchParams,id=p.get('requestId'),page=Number(p.get('page')??'1');
 if(!id||! /^[1-9][0-9]{0,17}$/.test(id)||!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawny wniosek lub strona.'},400);
 const data=await customerPrivacyInventory(id,page);return data?reply(data):reply({error:'Nie znaleziono wniosku.'},404)
 }catch{return reply({error:'Nie udało się odczytać inwentarza danych.'},503)}
}
