import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const dyno=load('../app/lib/motolab-dyno.ts',{'./storefront-config':{powerRangesFor:()=>[]}}),garage=load('../app/lib/garage-dyno.ts',{'./motolab-dyno':dyno}),schema=load('../app/lib/partner-results.ts',{'./garage-dyno':garage});
const run={title:'Pomiar',basis:'wheel',source:'declared',powerPs:516,torqueNm:690},input={run,reviewed:true,shareWithCustomer:false};
test('explicit review and exact setup confirmation, no client provenance or publication injection',()=>{
 assert.equal(schema.normalizePartnerResult({...input,reviewed:false}),null);
 assert.equal(schema.normalizePartnerResult({...input,shareWithCustomer:true}),null);
 assert.equal(schema.normalizePartnerResult({...input,chartBase64:'not base64!'}),null);
 const r=schema.normalizePartnerResult({...input,shareWithCustomer:true,setupConfirmed:true,run:{...run,provenance:'partner-reported',published:true}});
 assert.equal(r.shareWithCustomer,true);assert.equal(r.run.provenance,undefined);assert.equal(r.run.published,undefined);
});
test('partner result writes once, locks exact setup, and shares only on explicit request',async()=>{
 const calls=[];let exists=false;const db={query:async(sql,args)=>{calls.push([sql,args]);if(sql.startsWith('SELECT j.setup_id'))return {rowCount:1,rows:[{setup_id:'setup',customer_id:'42'}]};if(sql.startsWith('SELECT setup_id'))return {rowCount:1,rows:[{setup_id:'setup',status:'sent'}]};if(sql.startsWith('SELECT 1 FROM rpm_partner_results'))return {rowCount:exists?1:0};if(sql.startsWith('SELECT count'))return {rows:[{count:0}]};return {rowCount:1}},release(){}};
 const mod=load('../app/lib/partner-results-db.ts',{'node:crypto':{randomUUID:()=> 'run'},'./db':{getDbPool:()=>({connect:async()=>db})},'./partner-jobs-db':{ensurePartnerJobs:async()=>{}},'./garage-dyno':garage});
 const data=garage.normalizeGarageDyno(run);
 assert.equal(await mod.savePartnerResult('7',data,false,null),'ok');assert.equal(calls.some(([s])=>s.startsWith('INSERT INTO rpm_customer_dyno_runs')),false);assert.equal(calls.at(-1)[0],'COMMIT');
 calls.length=0;assert.equal(await mod.savePartnerResult('7',data,true,null),'ok');const insert=calls.find(([s])=>s.startsWith('INSERT INTO rpm_customer_dyno_runs'));assert.equal(insert[1][1],'setup');assert.equal(JSON.parse(insert[1][2]).provenance,'partner-reported');assert.deepEqual(calls.find(([s])=>s.startsWith('SELECT s.id'))[1],['setup','42']);assert.equal(calls.at(-1)[0],'COMMIT');
 exists=true;calls.length=0;assert.equal(await mod.savePartnerResult('7',data,true,null),'exists');assert.equal(calls.some(([s])=>s.startsWith('INSERT INTO')),false);assert.equal(calls.at(-1)[0],'ROLLBACK');
});

test('correction requires expected revision and reason',()=>{assert.equal(schema.normalizeResultCorrection({revision:10,reason:'corrected',keepChart:false}),null);assert.equal(schema.normalizeResultCorrection({revision:1,reason:'',keepChart:false}),null);assert.deepEqual(schema.normalizeResultCorrection({revision:2,reason:'new source',keepChart:true}),{revision:2,reason:'new source',keepChart:true})});
