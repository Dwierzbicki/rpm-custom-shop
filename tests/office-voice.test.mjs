import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
const compile=path=>ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const security={};vm.runInNewContext(compile('../app/lib/native-auth-security.ts'),{exports:security,URL,TextDecoder,Buffer,process:{env:{}},globalThis:{},require:n=>{assert.equal(n,'node:crypto');return crypto}});
const lib={};vm.runInNewContext(compile('../app/lib/office-voice.ts'),{exports:lib,Date,Intl});
test('native dictation fallback preserves the original and does not infer a job or date',()=>{
 const raw='M54 T4. Zamówić 6 EGT.';
 const d=lib.rawVoiceDraft(raw);
 assert.equal(d.kind,'note');assert.equal(d.title,'M54 T4');assert.equal(d.due,'');assert.equal(d.notes,raw);
 assert.equal(lib.voiceNotesForSave(d,raw),raw);
});
test('voice draft sanitizes dates, prices and times without recording deposits or existing IDs',()=>{
 const d=lib.cleanVoiceDraft({kind:'job',title:'Kolektor',price:'3500,50',deposit:'1500',id:12,due:'2026-02-31',dueTime:'25:00',followup:'2026-12-02',followupTime:'17:00',questions:['Paliwo?',12]},'Zaliczka jeszcze nie wpłacona.');
 assert.equal(d.price,'3500.50');assert.equal(d.due,'');assert.equal(d.dueTime,'');assert.equal(d.followup,'2026-12-02');assert.equal(d.followupTime,'17:00');assert.equal(d.deposit,undefined);assert.equal(d.id,undefined);assert.equal(d.notes,'Zaliczka jeszcze nie wpłacona.');assert.equal(d.questions.length,1);
});
test('original dictation survives a long generated summary within CRM text limit',()=>{
 const original='M54 '.repeat(1000).trim();
 const d=lib.rawVoiceDraft(original);d.notes='x'.repeat(5000);
 const notes=lib.voiceNotesForSave(d,original);
 assert.equal(notes.length,5000);assert.ok(notes.endsWith(original));
});
test('relative dates are anchored in Warsaw, including UTC day boundaries',()=>{
 assert.equal(lib.warsawReference(new Date('2026-11-30T23:15:00Z')),'2026-12-01 00:15');
});
function setup({key='test-key',ok=true}={}){
 const calls=[],exports={};
 vm.runInNewContext(compile('../app/api/admin/office/voice/route.ts'),{exports,URL,AbortSignal,Date,process:{env:{RPM_OFFICE_AI_KEY:key}},require(name){if(name==='next/server')return {NextResponse:{json:(data,{status,headers})=>({data,status,headers})}};if(name==='../../../../lib/office-voice')return lib;if(name==='../../../../lib/native-auth-security')return security;throw Error(name)},fetch:async(url,options)=>{calls.push({url,options});return {ok,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({kind:'job',title:'Kolektor M54',price:'3500',followup:'2026-12-02',followupTime:'17:00'})}]}]})}}});
 return {post:exports.POST,get:exports.GET,calls};
}
const req=(text,origin='https://rpmcustom.pl')=>new Request('https://rpmcustom.pl/api/admin/office/voice',{method:'POST',headers:{origin,host:'rpmcustom.pl','content-type':'application/json'},body:JSON.stringify({text})});
test('AI analysis calls only the text endpoint with no storage or CRM database and returns a draft',async()=>{
 const a=setup(),r=await a.post(req('Kolektor M54 3500 zł'));
 assert.equal(r.status,200);assert.equal(r.data.draft.title,'Kolektor M54');assert.equal(a.calls.length,1);
 const body=JSON.parse(a.calls[0].options.body);assert.equal(body.input,'Kolektor M54 3500 zł');assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.equal(r.headers['Cache-Control'],'private, no-store');assert.equal(r.data.key,undefined);
});
test('cross-origin, invalid text, missing key and provider failure do not create a CRM entry',async()=>{
 const a=setup();assert.equal((await a.post(req('Test','https://example.com'))).status,403);assert.equal((await a.post(req('x'.repeat(4001)))).status,400);assert.equal(a.calls.length,0);
 const b=setup({key:''});assert.equal((await b.get()).data.configured,false);assert.equal((await b.post(req('Test'))).status,503);assert.equal(b.calls.length,0);
 const c=setup({ok:false});assert.equal((await c.post(req('Test'))).status,502);
});
