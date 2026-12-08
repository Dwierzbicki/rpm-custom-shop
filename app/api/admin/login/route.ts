import {allowPublicRequest} from '../../../lib/public-rate-limit';
import {NextRequest,NextResponse} from 'next/server';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {adminConfig,adminCredentialKey,adminCookie,ADMIN_COOKIE,safeAdminEqual,matchingTotpStep} from '../../../lib/admin-session-security';
import {createAdminSession} from '../../../lib/admin-session-db';
export const runtime='nodejs';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function POST(request:NextRequest){
 const config=adminConfig();if(!config)return reply({error:'Logowanie administratora niedostępne.'},503);
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{if(!await allowPublicRequest(request,'admin-login',10,900))return reply({error:'Za dużo prób. Spróbuj ponownie później.'},429);
 const raw=await boundedAuthBody(request,4096);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let input;try{input=JSON.parse(raw)}catch{return reply({error:'Niepoprawny JSON'},400)}
 if(typeof input?.username!=='string'||typeof input?.password!=='string'||input.username.length>200||input.password.length>200||!safeAdminEqual(input.username,config.username)||!safeAdminEqual(input.password,config.password))return reply({error:'Nieprawidłowe dane logowania.'},401);
 const step=config.totp?matchingTotpStep(config.totp,input.otp):null;if(config.totp&&step===null)return reply({error:'Nieprawidłowe dane logowania lub kod uwierzytelniający.'},401);
 const token=await createAdminSession(adminCredentialKey(config),step,request.cookies.get(ADMIN_COOKIE)?.value);if(!token)return reply({error:'Kod już wykorzystany. Użyj kolejnego kodu.'},401);
 const response=reply({ok:true});response.cookies.set(ADMIN_COOKIE,token,adminCookie());return response
 }catch{return reply({error:'Logowanie chwilowo niedostępne.'},503)}
}
