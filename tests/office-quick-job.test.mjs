import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/office/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup({failJob=false,failSync=false,conflict=false}={}){
 const calls=[],syncs=[];const conn={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('UPDATE rpm_office_entries SET data=jsonb_set'))return conflict?{rows:[],rowCount:0}:{rows:[{id:35}],rowCount:1};if(sql.startsWith('INSERT INTO rpm_office_clients'))return {rows:[{id:21}],rowCount:1};if(sql.startsWith('INSERT INTO rpm_office_entries')){if(failJob)throw Error('test failure');return {rows:[{id:35}],rowCount:1}}return {rows:[],rowCount:0}},release(){}};
 const exports={};vm.runInNewContext(code,{exports,URL,require(name){if(name==='next/server')return {NextResponse:{json:(data,{status})=>({data,status})}};if(name==='../../../lib/office-icloud')return {syncOfficeCalendar:async()=>{syncs.push(calls.at(-1)?.sql);if(failSync)throw Error('iCloud offline');return {status:'synced',count:1}}};if(name==='../../../lib/db')return {getDbPool:()=>({connect:async()=>conn,query:conn.query})};throw Error(name)}});
 return {post:exports.POST,calls,syncs};
}
const req=(body,origin='https://rpmcustom.pl')=>new Request('https://rpmcustom.pl/api/admin/office',{method:'POST',headers:{origin,host:'rpmcustom.pl','content-type':'application/json'},body:JSON.stringify(body)});
const job={title:'Test job',status:'Nowe zapytanie',price:'3500,50',deposit:'1000',due:'2026-12-18'};
test('quick job saves new client and job in the same transaction',async()=>{
 const {post,calls}=setup();const r=await post(req({action:'quick',client:{name:'Test client'},data:job}));assert.equal(r.status,200);assert.equal(r.data.clientId,21);assert.equal(r.data.id,35);
 const i=calls.findIndex(x=>x.sql.startsWith('INSERT INTO rpm_office_clients'));assert.equal(calls[i-1].sql,'BEGIN');assert.equal(calls[i+1].params[0],21);assert.equal(calls[i+1].params[1].price,'3500.50');assert.equal(calls[i+2].sql,'COMMIT');
});
test('existing client is reused and failed job rolls back new client',async()=>{
 const a=setup();const r=await a.post(req({action:'quick',clientId:15,data:job}));assert.equal(r.status,200);assert.ok(!a.calls.some(x=>x.sql.startsWith('INSERT INTO rpm_office_clients')));
 const b=setup({failJob:true});const fail=await b.post(req({action:'quick',client:{name:'Test client'},data:job}));assert.equal(fail.status,503);assert.equal(b.calls.at(-1).sql,'ROLLBACK');
});
test('invalid input and foreign origins do not write to database',async()=>{
 const {post,calls}=setup();assert.equal((await post(req({action:'quick',client:{name:'Test'},data:{...job,due:'2026-02-31'}}))).status,400);assert.equal((await post(req({action:'quick',client:{name:'Test'},data:job},'https://example.com'))).status,403);assert.equal(calls.length,0);
});

test('quick job synchronizes only after commit; iCloud failure does not invalidate saved job',async()=>{const a=setup();const r=await a.post(req({action:'quick',clientId:15,data:job}));assert.equal(r.data.calendarSync.status,'synced');assert.deepEqual(a.syncs,['COMMIT']);const b=setup({failSync:true});const failure=await b.post(req({action:'quick',clientId:15,data:job}));assert.equal(failure.status,200);assert.equal(failure.data.id,35);assert.equal(failure.data.calendarSync.status,'error');const c=setup({failJob:true});await c.post(req({action:'quick',clientId:15,data:job}));assert.equal(c.syncs.length,0)});

test('Kanban changes only status with previous-status guard, then synchronizes',async()=>{
 const a=setup();const r=await a.post(req({action:'status',id:35,status:'W trakcie',previous:'Zaplanowane'}));
 assert.equal(r.status,200);assert.equal(r.data.calendarSync.status,'synced');
 const update=a.calls.at(-1);assert.match(update.sql,/jsonb_set/);assert.match(update.sql,/data->>'status'=\$3/);assert.match(update.sql,/kind='job'/);assert.deepEqual(Array.from(update.params),['W trakcie',35,'Zaplanowane']);assert.equal(a.syncs.length,1);
});
test('Kanban rejects unknown status and stale edits without synchronizing',async()=>{
 const a=setup();assert.equal((await a.post(req({action:'status',id:35,status:'Other',previous:'Zaplanowane'}))).status,400);assert.equal(a.calls.length,0);
 const b=setup({conflict:true});assert.equal((await b.post(req({action:'status',id:35,status:'W trakcie',previous:'Zaplanowane'}))).status,409);assert.equal(b.syncs.length,0);
});
