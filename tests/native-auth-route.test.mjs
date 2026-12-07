import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(p,deps,env)=>{const exports={};new Function('exports','require','process',ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},{env});return exports};
const env={NODE_ENV:'production',CUSTOMER_ACCOUNTS_ENABLED:'1',APP_URL:'https://rpmcustom.pl'};
const sec=load('app/lib/native-auth-security.ts',{'node:crypto':crypto},env);
const req=(body,headers={})=>new Request('https://rpmcustom.pl/api/auth/native',{method:'POST',headers:{origin:'https://rpmcustom.pl',host:'rpmcustom.pl','content-type':'application/json',...headers},body:JSON.stringify(body)});
test('production cookie has host-only prefix, secure HttpOnly and SameSite',()=>{assert.equal(sec.SESSION_COOKIE,'__Host-rpm_native_session');assert.equal(sec.sessionCookie().secure,true);assert.equal(sec.sessionCookie().httpOnly,true);assert.equal(sec.sessionCookie().sameSite,'lax');assert.ok(!('domain' in sec.sessionCookie()))});
test('body limit counts bytes and rejects oversized or invalid content length',async()=>{
 assert.equal(await sec.boundedAuthBody(req({v:'ą'.repeat(5000)})),null);
 assert.equal(await sec.boundedAuthBody(req({v:'ok'},{'content-length':'9000'})),null);
 assert.equal(await sec.boundedAuthBody(req({v:'ok'},{'content-length':'10'})),'{"v":"ok"}');
 assert.equal(await sec.boundedAuthBody(req({v:'ok'})),'{"v":"ok"}');
});
function fixture(overrides={}){
 const events=[],calls=[],cookies=[];
 const db={credential:async()=>null,createSession:async()=>null,issueLink:async()=>{calls.push('issue');return 'x'.repeat(43)},linkEmail:async()=>null,completeLink:async()=>false,cleanNativeAuth:async()=>{},revokeSession:async()=>{},discardLink:async()=>{calls.push('discard')},...overrides.db};
 const response={json:(body,init)=>{const r=Response.json(body,init);r.cookies={set:(...args)=>cookies.push(args)};return r}};
 const route=load('app/api/auth/native/route.ts',{'next/server':{NextResponse:response},'../../../lib/public-rate-limit':{allowPublicRequest:async()=>overrides.limit!==false},'../../../lib/native-auth-security':{...sec,verifyPassword:async()=>false},'../../../lib/native-customer-db':db,'../../../lib/customer-mail':{customerMailReady:()=>overrides.mail!==false,sendCustomerLink:async()=>{calls.push('send');if(overrides.failMail)throw Error('fixture')}},'../../../lib/customer-security-events':{eventAction:v=>v,recordSecurityEvent:async(_r,a,reason,email)=>events.push({a,reason,email})}}, {...env,...overrides.env});
 return {route,events,calls,cookies}
}
for(const [label,body,options,status,reason] of [
 ['disabled',{action:'link',email:'qa@example.test'},{env:{CUSTOMER_ACCOUNTS_ENABLED:'0'}},503,'disabled'],
 ['mail unavailable',{action:'link',email:'qa@example.test'},{mail:false},503,'mail_unavailable'],
 ['rate limit',{action:'login',email:'qa@example.test',password:'fixture'},{limit:false},429,'rate_limit'],
 ['invalid email',{action:'link',email:'bad'},{},400,'invalid_email'],
 ['invalid password',{action:'login',email:'qa@example.test',password:'fixture'},{},401,'invalid_credentials'],
 ['invalid token',{action:'setup',token:'bad'},{},400,'invalid_link'],
 ['expired token',{action:'setup',token:'x'.repeat(43)},{},400,'invalid_link'],
 ['mail rejection',{action:'link',email:'qa@example.test',purpose:'reset'},{failMail:true},503,'mail_failed']
])test('auth endpoint logs '+label,async()=>{const f=fixture(options),r=await f.route.POST(req(body));assert.equal(r.status,status);assert.equal(f.events.at(-1).reason,reason);assert.equal(f.cookies.length,0);if(options.failMail)assert.deepEqual(f.calls,['issue','send','discard'])});
test('cross-origin auth request rejected before issuing link',async()=>{const f=fixture(),r=await f.route.POST(req({action:'link',email:'qa@example.test'},{origin:'https://evil.example'}));assert.equal(r.status,403);assert.equal(f.events[0].reason,'invalid_origin');assert.deepEqual(f.calls,[])});
test('registration request and reset request share safe email proof, log separate intentions',async()=>{const f=fixture();for(const purpose of ['register','reset']){const r=await f.route.POST(req({action:'link',purpose,email:'qa@example.test'}));assert.equal(r.status,200);assert.equal(f.events.at(-1).a,purpose);assert.equal(f.events.at(-1).reason,'accepted')}assert.equal(f.cookies.length,0)});
