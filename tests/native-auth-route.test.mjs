import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(p,deps,env)=>{const exports={};new Function('exports','require','process',ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},{env});return exports};
const tools=load('app/lib/motolab-tools.ts',{},{});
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
 const events=[],calls=[],cookies=[],notices=[],scheduled=[];
 const db={credential:async()=>null,createSession:async()=>null,issueLink:async()=>{calls.push('issue');return 'x'.repeat(43)},linkEmail:async()=>null,completeLinkResult:async()=>null,cleanNativeAuth:async()=>{},revokeSession:async()=>{},discardLink:async()=>{calls.push('discard')},...overrides.db};
 const response={json:(body,init)=>{const r=Response.json(body,init);r.cookies={set:(...args)=>cookies.push(args)};return r}};
 const route=load('app/api/auth/native/route.ts',{'../../../lib/motolab-tools':tools,'../../../lib/account-terms':{ACCOUNT_TERMS_VERSION:'2026-12-07-v1'},'next/server':{NextResponse:response,after:fn=>scheduled.push(fn)},'../../../lib/public-rate-limit':{allowPublicRequest:async()=>overrides.limit!==false},'../../../lib/native-auth-security':{...sec,verifyPassword:async()=>overrides.validPassword===true,hashPassword:async()=> 'fixture-hash'},'../../../lib/native-customer-db':db,'../../../lib/customer-mail':{customerMailReady:()=>overrides.mail!==false,sendCustomerLink:async()=>{calls.push('send');if(overrides.failMail)throw Error('fixture')},sendCustomerNotice:async(...args)=>{notices.push(args);if(overrides.failNotice)throw Error('fixture')}},'../../../lib/customer-security-events':{eventAction:v=>v,recordSecurityEvent:async(_r,a,reason,email)=>events.push({a,reason,email})}}, {...env,...overrides.env});
 return {route,events,calls,cookies,notices,scheduled}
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

test('trusted public origin survives reverse proxy host rewrite and old APP_URL',()=>{
 const legacy=load('app/lib/native-auth-security.ts',{'node:crypto':crypto},{...env,APP_URL:'https://old-service.onrender.com'});
 for(const origin of ['https://rpmcustom.pl','https://www.rpmcustom.pl']){
  assert.equal(legacy.trustedOrigin(req({}, {origin,host:'internal-service:10000','sec-fetch-site':'same-origin'})),true);
 }
 for(const origin of ['https://evil.example','https://rpmcustom.pl.evil.example','http://rpmcustom.pl','https://rpmcustom.pl:444','https://rpmcustom.pl/path','null','']){
  assert.equal(legacy.trustedOrigin(req({}, {origin,host:'rpmcustom.pl','sec-fetch-site':'same-origin'})),false,origin);
 }
 assert.equal(legacy.trustedOrigin(req({}, {origin:'https://rpmcustom.pl','sec-fetch-site':'cross-site'})),false);
 assert.equal(legacy.trustedOrigin(req({}, {origin:'https://rpmcustom.pl','sec-fetch-site':'same-site'})),false);
 assert.equal(legacy.trustedOrigin(req({}, {origin:'null','sec-fetch-site':'same-origin',referer:'https://rpmcustom.pl/register'})),true);
 assert.equal(legacy.trustedOrigin(req({}, {origin:'null',referer:'https://rpmcustom.pl/register'})),false);
 assert.equal(legacy.trustedOrigin(req({}, {origin:'null','sec-fetch-site':'same-origin',referer:'https://evil.example/'})),false);
});
test('registration behind proxy accepts trusted domain but not forged forwarded host',async()=>{
 const f=fixture(),body={action:'link',email:'qa@example.test'};
 assert.equal((await f.route.POST(req(body,{host:'internal-service:10000','sec-fetch-site':'same-origin'}))).status,200);
 assert.equal((await f.route.POST(req(body,{origin:'https://evil.example','x-forwarded-host':'rpmcustom.pl'}))).status,403);
 assert.deepEqual(f.calls,['issue','send']);
});

test('valid activation link reveals only its own verified email without consuming it',async()=>{
 const token='x'.repeat(43),calls=[];
 const f=fixture({db:{linkEmail:async t=>{calls.push(t);return t===token?'fixture@example.invalid':null},completeLinkResult:async()=>{throw Error('inspect must not consume token')}}});
 const r=await f.route.POST(req({action:'inspect',token,email:'other@example.invalid'}));assert.equal(r.status,200);assert.deepEqual(await r.json(),{email:'fixture@example.invalid',requiresTerms:true});assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(f.cookies.length,0);assert.deepEqual(calls,[token]);
 assert.equal((await f.route.POST(req({action:'inspect',token:'y'.repeat(43)}))).status,400);
 assert.equal((await f.route.POST(req({action:'inspect',token:'bad'}))).status,400);
 assert.equal((await f.route.POST(req({action:'inspect',token},{origin:'https://evil.example'}))).status,403);
});

test('new account cannot be created without accepting versioned terms',async()=>{const f=fixture({db:{linkEmail:async()=> 'fixture@example.invalid'}});const r=await f.route.POST(req({action:'setup',token:'x'.repeat(43),password:'a long fixture password',confirm:'a long fixture password'}));assert.equal(r.status,400);assert.match((await r.json()).error,/regulamin/)});

test('welcome and password change notices are queued only after successful activation or reset',async()=>{
 for(const [result,kind] of [['created','welcome'],['changed','password_changed'],[null,null]]){
  const f=fixture({db:{linkEmail:async()=> 'fixture@example.invalid',completeLinkResult:async()=>result}});
  const r=await f.route.POST(req({action:'setup',token:'x'.repeat(43),password:'a long fixture password',confirm:'a long fixture password',termsVersion:'2026-12-07-v1',language:'en'}));
  assert.equal(r.status,kind?200:400);assert.equal(f.notices.length,0);assert.equal(f.scheduled.length,kind?1:0);
  for(const fn of f.scheduled)await fn();assert.deepEqual(f.notices,kind?[['fixture@example.invalid',kind,'en']]:[]);
 }
});
test('successful login remains successful when notification delivery fails',async()=>{
 const f=fixture({validPassword:true,failNotice:true,db:{credential:async()=>({id:'42',password_hash:'fixture'}),createSession:async()=> 'x'.repeat(43)}});
 const request=req({action:'login',email:'fixture@example.invalid',password:'fixture'});request.cookies={get:()=>undefined};
 const r=await f.route.POST(request);assert.equal(r.status,200);assert.equal(f.cookies.length,1);assert.equal(f.notices.length,0);
 await f.scheduled[0]();assert.deepEqual(f.notices,[['fixture@example.invalid','login_notice','pl']]);assert.equal(r.status,200);
});

test('native auth requires exact JSON media type and object input',async()=>{
 const f=fixture();
 for(const type of ['text/application/json','application/jsonp','application/json-other'])assert.equal((await f.route.POST(req({action:'link',email:'qa@example.test'},{'content-type':type}))).status,415);
 assert.equal((await f.route.POST(req([]))).status,400);
 assert.deepEqual(f.calls,[]);
 assert.equal((await f.route.POST(req({action:'link',email:'qa@example.test'},{'content-type':'Application/JSON; charset=utf-8'}))).status,200);
 assert.deepEqual(f.calls,['issue','send']);
});

test('successful native login returns only a validated MotoLab destination',async()=>{
 for(const [next,expected] of [['/itb-designer?view=front','/itb-designer?view=front'],['/power-guides?engine=m54','/power-guides?engine=m54'],['//evil.example','/account'],['/itb-designer/%2e%2e/admin','/account'],[null,'/account']]){
 const f=fixture({validPassword:true,db:{credential:async()=>({id:'42',password_hash:'fixture'}),createSession:async()=> 'x'.repeat(43)}});
 const request=req({action:'login',email:'fixture@example.invalid',password:'fixture',next});request.cookies={get:()=>undefined};
 const response=await f.route.POST(request);assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true,next:expected});assert.equal(f.cookies.length,1);
 }
});
