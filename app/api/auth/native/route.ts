import {NextRequest,NextResponse} from 'next/server';
import {allowPublicRequest} from '../../../lib/public-rate-limit';
import {normalizeEmail,passwordInput,passwordIssue,hashPassword,verifyPassword,validToken,tokenHash,HashBusy,trustedOrigin,SESSION_COOKIE,sessionCookie} from '../../../lib/native-auth-security';
import {credential,createSession,issueLink,linkEmail,completeLink,cleanNativeAuth,revokeSession} from '../../../lib/native-customer-db';
import {customerMailReady,sendCustomerLink} from '../../../lib/customer-mail';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const error=(message:string,status=400)=>reply({error:message},status);
export function GET(){return reply({enabled:customerMailReady()})}
export async function POST(request:NextRequest){
 try{
  if(!trustedOrigin(request))return error('Niedozwolone pochodzenie.',403);
  if(!request.headers.get('content-type')?.includes('application/json'))return error('Wymagany JSON.',415);
  if(process.env.CUSTOMER_ACCOUNTS_ENABLED!=='1')return error('Konta klientów nie są jeszcze aktywne.',503);
  const raw=await request.text();if(raw.length>8192)return error('Zbyt duże żądanie.',413);
  let b;try{b=JSON.parse(raw)}catch{return error('Niepoprawne dane.')}
  if(!b||typeof b!=='object')return error('Niepoprawne dane.');
  if(!['link','setup','login'].includes(b.action))return error('Nieznana operacja.');
  if(!await allowPublicRequest(request,'native-'+b.action,b.action==='link'?5:15,900))return error('Za dużo prób. Spróbuj później.',429);
  if(b.action==='link'){
   if(!customerMailReady())return error('Poczta aktywacyjna jest chwilowo niedostępna.',503);
   const email=normalizeEmail(b.email);if(!email)return error('Podaj poprawny adres e-mail.');
   // Global mailbox limit, independent of source IP.
   const mailbox=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(email)}});
   if(!await allowPublicRequest(mailbox,'native-mailbox',3,3600))return reply({ok:true});
   const token=await issueLink(email);
   try{await sendCustomerLink(email,token)}catch{console.warn('[native-auth] email delivery failed');return error('Nie udało się wysłać wiadomości. Spróbuj później.',503)}
   if(Math.random()<.05)await cleanNativeAuth().catch(()=>{});
   return reply({ok:true});
  }
  if(b.action==='setup'){
   if(!validToken(b.token))return error('Link nieprawidłowy lub wygasł.');
   const email=await linkEmail(b.token);if(!email)return error('Link nieprawidłowy lub wygasł.');
   const issue=passwordIssue(b.password,email);if(issue)return error(issue);
   if(b.password!==b.confirm)return error('Hasła muszą być identyczne.');
   const name=typeof b.name==='string'?b.name.trim():'';
   if(name.length>80||/[\u0000-\u001f\u007f]/.test(name))return error('Niepoprawne imię.');
   const hash=await hashPassword(b.password);
   if(!await completeLink(b.token,email,hash,name))return error('Link nieprawidłowy lub wygasł.');
   const response=reply({ok:true});response.cookies.set(SESSION_COOKIE,'',{...sessionCookie(),maxAge:0});return response;
  }
  const email=normalizeEmail(b.email);if(!email||!passwordInput(b.password))return error('Nieprawidłowy e-mail lub hasło.',401);
  const mailbox=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(email)}});
  if(!await allowPublicRequest(mailbox,'native-login-mailbox',10,900))return error('Za dużo prób. Spróbuj później.',429);
  const user=await credential(email);
  const valid=await verifyPassword(b.password,user?.password_hash??null);
  if(!valid||!user)return error('Nieprawidłowy e-mail lub hasło.',401);
  const token=await createSession(user.id,user.password_hash);if(!token)return error('Nieprawidłowy e-mail lub hasło.',401);
  await revokeSession(request.cookies.get(SESSION_COOKIE)?.value);
  const response=reply({ok:true});response.cookies.set(SESSION_COOKIE,token,sessionCookie());return response;
 }catch(e){if(e instanceof HashBusy)return error('Logowanie chwilowo obciążone. Spróbuj ponownie.',503);console.error('[native-auth] operation failed');return error('Usługa kont chwilowo niedostępna.',503)}
}
