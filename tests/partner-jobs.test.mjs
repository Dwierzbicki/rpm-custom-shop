import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const schema=load('../app/lib/partner-jobs.ts'),vehicle=load('../app/lib/garage-vehicle.ts');
const input={partner:'Turbo Familia',service:'package',vehicle:'BMW E46',engine:'M54B30',scope:'Strojenie i pomiar',technical:'GTX3076',targetPower:500,internalNotes:'MARŻA 123',appointment:'2026-12-20'};
const job={...schema.normalizePartnerJob(input),id:'7',setupId:'12345678-1234-1234-1234-123456789abc',status:'draft',createdAt:'2026-12-07'};
test('validation and print projection exclude internal identifiers and financial notes',()=>{
 assert.equal(schema.normalizePartnerJob({...input,service:'invalid'}),null);assert.equal(schema.normalizePartnerJob({...input,appointment:'2026-02-31'}),null);assert.equal(schema.normalizePartnerJob({...input,scope:' '}),null);assert.equal(schema.normalizePartnerJob({...input,targetPower:4000}),null);
 const normalized=schema.normalizePartnerJob({...input,email:'private@example.invalid',margin:100});assert.equal(normalized.email,undefined);assert.equal(normalized.margin,undefined);
 const print=schema.partnerPrint({...job,email:'private@example.invalid',margin:100});assert.equal(print.internalNotes,undefined);assert.equal(print.setupId,undefined);assert.equal(print.email,undefined);assert.equal(print.margin,undefined);assert.equal(print.technical,'GTX3076');assert.equal(print.scope,input.scope);
});
test('partner job API requires origin and review, returns only explicit print fields',async()=>{
 const calls=[];let origin=true;const route=load('../app/api/admin/partner-jobs/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin},'../../../lib/garage-vehicle':vehicle,'../../../lib/partner-jobs':schema,'../../../lib/partner-jobs-db':{listPartnerJobs:async()=>({jobs:[]}),getPartnerJob:async()=>job,partnerSetupPreview:async()=>({vehicle:'BMW'}),createPartnerJob:async(...a)=>{calls.push(a);return job},updatePartnerJob:async()=>null,setPartnerJobStatus:async()=>job,deletePartnerJob:async()=>true}});
 const post=b=>route.POST(new Request('https://rpmcustom.pl/api/admin/partner-jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}));
 origin=false;assert.equal((await post({action:'create',job:input,reviewed:true})).status,403);origin=true;assert.equal((await post({action:'create',job:input})).status,400);assert.equal(calls.length,0);
 assert.equal((await post({action:'create',job:input,reviewed:true})).status,200);assert.equal(calls[0][1],null);
 const r=await route.GET(new Request('https://rpmcustom.pl/api/admin/partner-jobs?printId=7'));assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual((await r.json()).job,schema.partnerPrint(job));
 assert.equal((await post({action:'update',id:'7',job:input,reviewed:true})).status,409);
});

test('partner state machine prevents reopen, completion without dyno and invalid date',()=>{assert.deepEqual(schema.nextPartnerStatuses('completed','package'),[]);assert.deepEqual(schema.nextPartnerStatuses('sent','package'),['scheduled','cancelled']);assert.ok(schema.nextPartnerStatuses('scheduled','diagnostics').includes('completed'));assert.equal(schema.validPartnerAppointment('2026-02-31'),false);assert.equal(schema.validPartnerAppointment('2026-12-20'),true)});
