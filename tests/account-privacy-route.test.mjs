import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/api/account/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const user={id:'42',email:'fixture@example.invalid',display_name:'Fixture'};
function fixture({origin=true,authenticated=true,valid=true,session=true,limited=false}={}){
 const calls=[];
 const dashboard={accountFromRequest:async()=>authenticated?user:null,ensureDashboard:async()=>{},customerSessionToken:()=> 'fixture-token',exportAccount:async id=>{calls.push(['export',id]);return {account:{id}}},submitPrivacyRequest:async(id,kind)=>{calls.push(['request',id,kind]);return {id:'1'}},customerAccountViews:['orders','garage','profile','security','settings','checkout','notifications'],loadCustomerView:async(id,view,page)=>{calls.push(['view',id,view,page]);return view==='checkout'?{profile:{city:'Fixture'}}:view==='orders'?{orders:[],hasMore:false,page}:{}},normalizeProfile:()=>null,saveGarage:async()=>false};
 const route=load({'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../lib/customer-dashboard':dashboard,'../../lib/native-customer-db':{credential:async()=>({id:user.id,password_hash:'fixture'}),nativeCustomer:async()=>session?user:null},'../../lib/public-rate-limit':{allowPublicRequest:async()=>!limited},'../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin,passwordInput:v=>typeof v==='string',verifyPassword:async()=>valid,tokenHash:v=>v},'../../lib/db':{getDbPool:()=>({query:async(sql,args)=>{calls.push(['query',args]);return {rows:[{details:{city:'Fixture'}}]}}})},'../../lib/catalog-db':{},'../../lib/manual-cart-review':{},'../../lib/fmic-catalog-access':{},'../../lib/fmic-category-membership':{}});
 return {route,calls};
}
const post=(body)=>new Request('https://rpmcustom.pl/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('privacy export fails closed without origin, session, password, or rate limit capacity',async()=>{
 for(const [options,status] of [[{origin:false},403],[{authenticated:false},401],[{valid:false},403],[{session:false},401],[{limited:true},429]]){
  const f=fixture(options),r=await f.route.POST(post({action:'export',password:'fixture'}));assert.equal(r.status,status);assert.deepEqual(f.calls,[]);
 }
});
test('export and closure ignore supplied customer identity and return only session account',async()=>{
 const f=fixture();
 const r=await f.route.POST(post({action:'export',password:'fixture',customerId:'999'}));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.match(r.headers.get('content-disposition'),/attachment/);assert.deepEqual(await r.json(),{account:{id:'42'}});
 assert.equal((await f.route.POST(post({action:'privacy',kind:'closure',password:'fixture',customerId:'999'}))).status,200);
 assert.deepEqual(f.calls,[['export','42'],['request','42','closure']]);
});
test('checkout profile endpoint does not load order history or garage',async()=>{
 const f=fixture();const r=await f.route.GET(new Request('https://rpmcustom.pl/api/account?view=checkout&customerId=999'));assert.equal(r.status,200);assert.deepEqual(await r.json(),{user:{email:user.email,display_name:user.display_name},profile:{city:'Fixture'}});assert.deepEqual(f.calls,[['view','42','checkout',1]]);
});

test('customer API never loads analytics and rejects admin or unknown views',async()=>{const f=fixture();const r=await f.route.GET(new Request('https://rpmcustom.pl/api/account?view=orders&customerId=999'));assert.equal(r.status,200);assert.deepEqual(await r.json(),{user:{email:user.email,display_name:user.display_name},orders:[],hasMore:false,page:1});assert.equal((await f.route.GET(new Request('https://rpmcustom.pl/api/account?view=stats'))).status,400);assert.deepEqual(f.calls,[['view','42','orders',1]]);});

test('account writes require exact JSON media type and object input',async()=>{
 const f=fixture();
 const req=(type,body)=>new Request('https://rpmcustom.pl/api/account',{method:'POST',headers:{'content-type':type},body:JSON.stringify(body)});
 for(const type of ['text/application/json','application/jsonp','application/json-other'])assert.equal((await f.route.POST(req(type,{action:'export',password:'fixture'}))).status,415);
 assert.equal((await f.route.POST(req('application/json',[]))).status,400);
 assert.deepEqual(f.calls,[]);
 assert.equal((await f.route.POST(req('Application/JSON; charset=utf-8',{action:'export',password:'fixture'}))).status,200);
 assert.deepEqual(f.calls,[['export','42']]);
});
