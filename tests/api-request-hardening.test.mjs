import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(path,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const auth=load('app/lib/native-auth-security.ts',{'node:crypto':crypto});
const next={'NextResponse':{json:(body,init)=>Response.json(body,init)}};
const stub=new Proxy({}, {get:()=>()=>{throw Error('must not reach business operation')}});
const cases=[
 ['app/api/admin/office/route.ts','../../../lib/','POST',40000,{'../../../lib/db':stub,'../../../lib/office-icloud':stub,'../../../lib/office-production':stub,'../../../lib/office-calendar-events':stub,'../../../lib/order-idempotency':stub}],
 ['app/api/admin/office/job-resources/route.ts','../../../../lib/','POST',4000,{'../../../../lib/db':stub,'../../../../lib/office-job-resources':{resourceId:()=>35},sharp:stub}],
 ['app/api/admin/products/route.ts','../../../lib/', 'PATCH',524288,{'../../../category-routing':stub,'../../../lib/motolab-rpm-parts':stub,'../../../lib/manifold-options':stub,'../../../lib/manifold-configurator':stub,'../../../lib/catalog-db':stub}],
 ['app/api/admin/products/route.ts','../../../lib/', 'POST',524288,{'../../../category-routing':stub,'../../../lib/motolab-rpm-parts':stub,'../../../lib/manifold-options':stub,'../../../lib/manifold-configurator':stub,'../../../lib/catalog-db':stub}],
 ['app/api/admin/products/route.ts','../../../lib/', 'DELETE',1024,{'../../../category-routing':stub,'../../../lib/motolab-rpm-parts':stub,'../../../lib/manifold-options':stub,'../../../lib/manifold-configurator':stub,'../../../lib/catalog-db':stub}],
 ['app/api/catalog/quote-request/route.ts','../../../lib/', 'POST',16000,{'../../../lib/shop-availability-db':{shopSalesAllowed:async()=>true},'../../../lib/shop-closed-page':{},'../../../lib/public-rate-limit':stub,'../../../lib/db':stub,'../../../lib/fmic-quote-requests':stub,'../../../lib/fmic-feed-history':stub,'../../../lib/fmic-sync-policy':stub,'../../../lib/fmic-category-membership':{},'../../../lib/order-idempotency':stub,'../../../lib/fmic-catalog-access':{isFmicCatalogEnabled:()=>true}}],
 ['app/api/admin/suppliers/feed/route.ts','../../../../lib/', 'POST',5500000,{'../../../../../src/lib/supplier-csv-preview':stub,'../../../../lib/supplier-feed':stub,'../../../../lib/supplier-db':stub}],
 ['app/api/admin/settings/payments/route.ts','../../../../lib/', 'PUT',16384,{'../../../../lib/settings-db':stub,'../../../../lib/payment-settings':stub}],
 ['app/api/admin/motolab-research/ai/route.ts','../../../../lib/', 'POST',4000,{'../../../../lib/motolab-ai-research':stub,'../../../../lib/motolab-ai-research-server':{AiQuotaExceeded:class extends Error{},AiUnavailable:class extends Error{}}}]
];
test('browser writes enforce exact JSON, trusted origin and streamed byte limits before business side effects',async()=>{
 const old=process.env.SITE_LOCK_ENABLED;process.env.SITE_LOCK_ENABLED='1';
 try{for(const [path,prefix,method,limit,deps] of cases){
 const route=load(path,{'next/server':next,[prefix+'native-auth-security']:auth,...deps});
 const request=(body,headers={})=>new Request('https://rpmcustom.pl/api/fixture',{method,headers:{origin:'https://rpmcustom.pl','Content-Type':'application/json',...headers},body,...(typeof body!=='string'?{duplex:'half'}:{})});
 assert.equal((await route[method](request('{}',{origin:'https://evil.example'}))).status,403,path);
 assert.equal((await route[method](request('{}',{origin:'null'}))).status,403,path);
 assert.equal((await route[method](request('{}',{'Content-Type':'text/application/json'}))).status,415,path);
 assert.equal((await route[method](request('{}',{'Content-Length':String(limit+1)}))).status,413,path);
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(limit));c.enqueue(new Uint8Array(1));c.close()}});
 assert.equal((await route[method](request(stream))).status,413,path);
 assert.equal((await route[method](request('{'))).status,400,path);
 }}finally{if(old===undefined)delete process.env.SITE_LOCK_ENABLED;else process.env.SITE_LOCK_ENABLED=old}
});
test('FMIC quote helper rejects untrusted, oversize and malformed input before DB',async()=>{
 const mod=load('app/lib/fmic-quote-route.ts',{'next/server':next,'./native-auth-security':auth,'./fmic-catalog-access':{isFmicCatalogEnabled:()=>true},'./fmic-image-ranking':{},'./fmic-category-membership':{},'./db':stub});
 const req=(body,headers={})=>new Request('https://rpmcustom.pl/api/fixture',{method:'POST',headers:{origin:'https://rpmcustom.pl','Content-Type':'application/json',...headers},body});
 assert.equal((await mod.respondToFmicQuotes(req('{}',{origin:'https://evil.example'}),30)).status,403);
 assert.equal((await mod.respondToFmicQuotes(req('x'.repeat(26000)),30)).status,413);
 assert.equal((await mod.respondToFmicQuotes(req('{'),30)).status,400);
});

test('B2B cart preflight authenticates before parsing and enforces a 15 KB streamed byte limit',async()=>{
 const token='fixture-only-'+ 'x'.repeat(32);
 const old=process.env.RPM_B2B_AGENT_TOKEN;process.env.RPM_B2B_AGENT_TOKEN=token;
 const calls=[];
 const agent=load('app/lib/b2b-agent-protocol.ts',{'node:crypto':crypto});
 const route=load('app/api/b2b-agent/cart-preflight/route.ts',{'next/server':next,'../../../lib/native-auth-security':auth,'../../../lib/b2b-agent-protocol':agent,'../../../lib/b2b-queue-db':{recordB2BCartPreflight:async body=>{calls.push(body);return {ok:true}},QueueConflict:class extends Error{}},'../../../lib/b2b-cart-preflight':{InvalidCartPreflight:class extends Error{}},'../../../lib/procurement-db':{ProcurementNotFound:class extends Error{},ProcurementConflict:class extends Error{}}});
 const request=(body,headers={})=>new Request('https://rpmcustom.pl/api/b2b-agent/cart-preflight',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json',...headers},body,...(typeof body!=='string'?{duplex:'half'}:{})});
 try{
  assert.equal((await route.POST(request('{}',{authorization:'Bearer invalid'}))).status,401);
  for(const type of ['application/jsonp','text/application/json','application/json-other'])assert.equal((await route.POST(request('{}',{'content-type':type}))).status,415);
  assert.equal((await route.POST(request('{}',{'content-length':'15001'}))).status,413);
  assert.equal((await route.POST(request('ą'.repeat(7501)))).status,413);
  const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(15000));c.enqueue(new Uint8Array(1));c.close()}});
  assert.equal((await route.POST(request(stream))).status,413);
  assert.equal((await route.POST(request('{'))).status,400);
  assert.deepEqual(calls,[]);
  const valid=await route.POST(request('{"status":"empty"}',{'content-type':'Application/JSON; charset=utf-8'}));
  assert.equal(valid.status,200);assert.deepEqual(calls,[{status:'empty'}]);
  assert.match(valid.headers.get('cache-control'),/no-store/);
 }finally{if(old===undefined)delete process.env.RPM_B2B_AGENT_TOKEN;else process.env.RPM_B2B_AGENT_TOKEN=old}
});
test('customer notification writes reject non-JSON media types before account lookup',async()=>{
 let calls=0;
 const route=load('app/api/account/notifications/route.ts',{'next/server':next,'../../../lib/native-auth-security':auth,'../../../lib/customer-dashboard':{accountFromRequest:async()=>{calls++;return null}},'../../../lib/customer-notifications':{}});
 const request=type=>new Request('https://rpmcustom.pl/api/account/notifications',{method:'POST',headers:{origin:'https://rpmcustom.pl','content-type':type},body:'{}'});
 for(const type of ['text/application/json','application/jsonp','application/json-other'])assert.equal((await route.POST(request(type))).status,415);
 assert.equal(calls,0);
 assert.equal((await route.POST(request('application/json; charset=utf-8'))).status,401);assert.equal(calls,1);
});
