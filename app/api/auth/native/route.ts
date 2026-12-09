import {authReturnPath} from '../../../lib/motolab-tools';
import {ACCOUNT_TERMS_VERSION} from '../../../lib/account-terms';
import {recordSecurityEvent,eventAction,type AuthAction,type AuthReason} from '../../../lib/customer-security-events';
import {NextRequest,NextResponse,after} from 'next/server';
import {allowPublicRequest} from '../../../lib/public-rate-limit';
import {normalizeEmail,passwordInput,passwordIssue,hashPassword,verifyPassword,validToken,tokenHash,HashBusy,boundedAuthBody,trustedOrigin,SESSION_COOKIE,sessionCookie} from '../../../lib/native-auth-security';
import {credential,createSession,issueLink,linkEmail,completeLinkResult,cleanNativeAuth,revokeSession,discardLink} from '../../../lib/native-customer-db';
import {customerMailReady,sendCustomerLink,sendCustomerNotice} from '../../../lib/customer-mail';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const error=(message:string,status=400)=>reply({error:message},status);
function scheduleNotice(email:string,kind:'welcome'|'password_changed'|'login_notice',language:'pl'|'en',customerId?:string){
 // Next's post-response lifecycle keeps delivery independent of the authentication result.
 try{after(async()=>{try{
  if(kind==='login_notice'){const scope=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(customerId??email)}});if(!await allowPublicRequest(scope,'native-login-notice',1,3600))return}
  await sendCustomerNotice(email,kind,language);
 }catch{console.warn('[native-auth] notification delivery failed',{kind})}})}catch{console.warn('[native-auth] notification scheduling failed',{kind})}
}
export function GET(){return reply({enabled:process.env.CUSTOMER_ACCOUNTS_ENABLED==='1',mailReady:customerMailReady()})}
export async function POST(request:NextRequest){
 let action:AuthAction='unknown',mailbox:string|null=null;
 const log=(reason:AuthReason)=>recordSecurityEvent(request,action,reason,mailbox);
 const fail=async(reason:AuthReason,message:string,status=400)=>{await log(reason);return error(message,status)};
 try{
  if(!trustedOrigin(request))return fail('invalid_origin','Niedozwolone pochodzenie.',403);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail('invalid_request','Wymagany JSON.',415);
  const raw=await boundedAuthBody(request);if(raw===null)return fail('invalid_request','Zbyt duże żądanie.',413);
  let b;try{b=JSON.parse(raw)}catch{return fail('invalid_request','Niepoprawne dane.')}
  if(!b||typeof b!=='object'||Array.isArray(b))return fail('invalid_request','Niepoprawne dane.');
  action=eventAction(b.action==='link'?(b.purpose==='reset'?'reset':'register'):b.action==='inspect'?'setup':b.action);mailbox=normalizeEmail(b.email);
  if(!['link','setup','login','inspect'].includes(b.action))return fail('invalid_request','Nieznana operacja.');
  if(process.env.CUSTOMER_ACCOUNTS_ENABLED!=='1')return fail('disabled','Konta klientów nie są jeszcze aktywne.',503);
  if(!await allowPublicRequest(request,'native-'+b.action,b.action==='link'?5:15,900))return fail('rate_limit','Za dużo prób. Spróbuj później.',429);
  if(b.action==='link'){
   if(!customerMailReady())return fail('mail_unavailable','Poczta aktywacyjna jest chwilowo niedostępna.',503);
   const email=normalizeEmail(b.email);if(!email)return fail('invalid_email','Podaj poprawny adres e-mail.');
   // Global mailbox limit, independent of source IP.
   const mailboxRequest=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(email)}});
   if(!await allowPublicRequest(mailboxRequest,'native-mailbox',3,3600)){await log('mailbox_limit');return reply({ok:true})}
   const token=await issueLink(email);
   if(!token){await log('account_blocked');return reply({ok:true})}
   try{await sendCustomerLink(email,token,b.purpose==='reset'?'reset':'register',b.language==='en'?'en':'pl')}catch{await discardLink(token).catch(()=>{});console.warn('[native-auth] email delivery failed');return fail('mail_failed','Nie udało się wysłać wiadomości. Spróbuj później.',503)}
   if(Math.random()<.05)await cleanNativeAuth().catch(()=>{});
   await log('accepted');return reply({ok:true});
  }
  if(b.action==='inspect'){
   if(!validToken(b.token))return fail('invalid_link','Link nieprawidłowy lub wygasł.');
   const email=await linkEmail(b.token);if(!email)return fail('invalid_link','Link nieprawidłowy lub wygasł.');
   // Proof of mailbox possession: never disclose an address without a valid unexpired token.
   return reply({email,requiresTerms:!await credential(email)});
  }
  if(b.action==='setup'){
   if(!validToken(b.token))return fail('invalid_link','Link nieprawidłowy lub wygasł.');
   const email=await linkEmail(b.token);mailbox=email;if(!email)return fail('invalid_link','Link nieprawidłowy lub wygasł.');
   if(!await credential(email)&&b.termsVersion!==ACCOUNT_TERMS_VERSION)return fail('invalid_request','Zaakceptuj aktualny regulamin konta.');
   const issue=passwordIssue(b.password,email);if(issue)return fail('weak_password',issue);
   if(b.password!==b.confirm)return fail('password_mismatch','Hasła muszą być identyczne.');
   const name=typeof b.name==='string'?b.name.trim():'';
   if(name.length>80||/[\u0000-\u001f\u007f]/.test(name))return fail('invalid_name','Niepoprawne imię.');
   const hash=await hashPassword(b.password);
   const result=await completeLinkResult(b.token,email,hash,name,b.termsVersion===ACCOUNT_TERMS_VERSION?ACCOUNT_TERMS_VERSION:null);if(!result)return fail('invalid_link','Link nieprawidłowy lub wygasł.');
   scheduleNotice(email,result==='created'?'welcome':'password_changed',b.language==='en'?'en':'pl');
   await log('completed');const response=reply({ok:true});response.cookies.set(SESSION_COOKIE,'',{...sessionCookie(),maxAge:0});return response;
  }
  const email=normalizeEmail(b.email);if(!email||!passwordInput(b.password))return fail('invalid_credentials','Nieprawidłowy e-mail lub hasło.',401);
  const mailboxRequest=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(email)}});
  if(!await allowPublicRequest(mailboxRequest,'native-login-mailbox',10,900))return fail('mailbox_limit','Za dużo prób. Spróbuj później.',429);
  const user=await credential(email);
  const valid=await verifyPassword(b.password,user?.password_hash??null);
  if(!valid||!user)return fail('invalid_credentials','Nieprawidłowy e-mail lub hasło.',401);
  const token=await createSession(user.id,user.password_hash);if(!token)return fail('session_conflict','Nieprawidłowy e-mail lub hasło.',401);
  await revokeSession(request.cookies.get(SESSION_COOKIE)?.value);
  scheduleNotice(email,'login_notice',b.language==='en'?'en':'pl',user.id);
  await log('completed');const response=reply({ok:true,next:authReturnPath(b.next)??'/account'});response.cookies.set(SESSION_COOKIE,token,sessionCookie());return response;
 }catch(e){if(e instanceof HashBusy)return fail('busy','Logowanie chwilowo obciążone. Spróbuj ponownie.',503);console.error('[native-auth] operation failed');return fail('internal_error','Usługa kont chwilowo niedostępna.',503)}
}
