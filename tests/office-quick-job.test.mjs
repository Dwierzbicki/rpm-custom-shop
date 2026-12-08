import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/office/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const production={};vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../app/lib/office-production.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:production});
const auth={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/lib/native-auth-security.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(auth,()=>crypto);
const calendar={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/lib/office-calendar-events.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(calendar,()=>crypto);
function setup({failJob=false,failSync=false,conflict=false}={}){
 const calls=[],syncs=[],receipts=new Map();const conn={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('SELECT request_hash'))return {rows:receipts.has(params[0])?[receipts.get(params[0])]:[]};if(sql.startsWith('INSERT INTO rpm_office_quick_receipts')){receipts.set(params[0],{request_hash:params[1],job_id:params[2],client_id:params[3]});return {rows:[],rowCount:1}}if(sql.startsWith('UPDATE rpm_office_entries SET data=data ||')||sql.startsWith('UPDATE rpm_office_entries SET data=jsonb_set'))return conflict?{rows:[],rowCount:0}:{rows:[{id:35}],rowCount:1};if(/^(UPDATE|DELETE FROM) rpm_office_(clients|entries)/.test(sql))return conflict?{rows:[],rowCount:0}:{rows:[{id:35}],rowCount:1};if(sql.startsWith('INSERT INTO rpm_office_clients'))return {rows:[{id:21}],rowCount:1};if(sql.startsWith('INSERT INTO rpm_office_entries')){if(failJob)throw Error('test failure');return {rows:[{id:35}],rowCount:1}}return {rows:[],rowCount:0}},release(){}};
 const exports={};vm.runInNewContext(code,{exports,URL,require(name){if(name==='../../../lib/office-calendar-events')return calendar;if(name==='../../../lib/native-auth-security')return auth;if(name==='../../../lib/order-idempotency')return {isValidIdempotencyKey:v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v),orderRequestHash:v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex')};if(name==='next/server')return {NextResponse:{json:(data,{status})=>({data,status})}};if(name==='../../../lib/office-icloud')return {syncOfficeCalendar:async()=>{syncs.push(calls.at(-1)?.sql);if(failSync)throw Error('iCloud offline');return {status:'synced',count:1}}};if(name==='../../../lib/office-production')return production;if(name==='../../../lib/db')return {getDbPool:()=>({connect:async()=>conn,query:conn.query})};throw Error(name)}});
 return {post:exports.POST,calls,syncs};
}
const req=(body,origin='https://rpmcustom.pl')=>new Request('https://rpmcustom.pl/api/admin/office',{method:'POST',headers:{origin,host:'rpmcustom.pl','content-type':'application/json'},body:JSON.stringify(body.action==='quick'?{requestKey:crypto.randomUUID(),...body}:body)});
const job={title:'Test job',status:'Nowe zapytanie',price:'3500,50',deposit:'1000',due:'2026-12-18'};
test('quick job saves new client and job in the same transaction',async()=>{
 const {post,calls}=setup();const r=await post(req({action:'quick',client:{name:'Test client'},data:job}));assert.equal(r.status,200);assert.equal(r.data.clientId,21);assert.equal(r.data.id,35);
 const i=calls.findIndex(x=>x.sql.startsWith('INSERT INTO rpm_office_clients'));assert.match(calls[i-2].sql,/pg_advisory_xact_lock/);assert.match(calls[i-1].sql,/SELECT request_hash/);assert.equal(calls[i+1].params[0],21);assert.equal(calls[i+1].params[1].price,'3500.50');assert.match(calls[i+2].sql,/INSERT INTO rpm_office_quick_receipts/);assert.equal(calls[i+3].sql,'COMMIT');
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

test('quick payment adds received amount in cents and only changes deposit',async()=>{
 const a=setup(),r=await a.post(req({action:'job-action',operation:'payment',id:35,previous:{deposit:'1000.20',status:'W trakcie'},data:{received:'500,30',price:'0'}}));
 assert.equal(r.status,200);const update=a.calls.at(-1);assert.deepEqual(JSON.parse(update.params[0]),{deposit:'1500.50'});assert.deepEqual(JSON.parse(update.params[2]),{deposit:'1000.20',status:'W trakcie'});assert.equal(a.syncs.length,0);
});
test('quick deadline validates dates and syncs, preserving other fields',async()=>{
 const a=setup(),r=await a.post(req({action:'job-action',operation:'deadline',id:35,previous:{status:'W trakcie',due:'',dueTime:'09:00',dueAlarm:'15'},data:{due:'2026-12-18',dueTime:'17:00',dueAlarm:'60'}}));
 assert.equal(r.status,200);assert.deepEqual(JSON.parse(a.calls.at(-1).params[0]),{due:'2026-12-18',dueTime:'17:00',dueAlarm:'60'});assert.equal(a.syncs.length,1);
});
test('quick note appends instead of replacing existing notes; stale edits are rejected',async()=>{
 const a=setup(),r=await a.post(req({action:'job-action',operation:'note',id:35,previous:{notes:'M54 T4'},data:{notes:'6 EGT'}}));
 assert.equal(r.status,200);assert.deepEqual(JSON.parse(a.calls.at(-1).params[0]),{notes:'M54 T4\n\n6 EGT'});assert.deepEqual(JSON.parse(a.calls.at(-1).params[2]),{notes:'M54 T4'});
 const b=setup({conflict:true});assert.equal((await b.post(req({action:'job-action',operation:'note',id:35,previous:{notes:'Old'},data:{notes:'New'}}))).status,409);
 const c=setup();assert.equal((await c.post(req({action:'job-action',operation:'payment',id:35,previous:{deposit:'0',status:'W trakcie'},data:{received:'-1'}}))).status,400);assert.equal(c.calls.length,0);
});

test('quick job persists valid production fields and excludes unknown keys',async()=>{
 const a=setup(),r=await a.post(req({action:'quick',clientId:15,data:{...job,template:'turbo',specification:JSON.stringify({'Flansza turbo':'T4','Nieznane':'x'}),checklist:JSON.stringify(['Spawanie','Nieznany etap'])}}));
 assert.equal(r.status,200);const entry=a.calls.find(x=>x.sql.startsWith('INSERT INTO rpm_office_entries')).params[1];assert.equal(entry.template,'turbo');assert.deepEqual(JSON.parse(entry.specification),{'Flansza turbo':'T4'});assert.deepEqual(JSON.parse(entry.checklist),['Spawanie']);
 const b=setup();assert.equal((await b.post(req({action:'quick',clientId:15,data:{...job,template:'invalid'}}))).status,400);assert.equal(b.calls.length,0);
});

test('full edit and deletion require exact microsecond version and reject stale writes without calendar sync',async()=>{const v='2026-12-08T06:00:00.123456Z';for(const kind of ['client','job'])for(const action of ['save','delete']){const body={action,kind,id:35,clientId:21,data:kind==='job'?job:{name:'Fixture'}};const missing=setup();assert.equal((await missing.post(req(body))).status,400);assert.equal(missing.calls.length,0);const stale=setup({conflict:true});assert.equal((await stale.post(req({...body,expectedVersion:v}))).status,409);assert.equal(stale.syncs.length,0);assert.match(stale.calls.at(-1).sql,/updated_at=\$\d::timestamptz/);assert.equal(stale.calls.at(-1).params.at(-1),v);const good=setup();assert.equal((await good.post(req({...body,expectedVersion:v}))).status,200);}});

test('lost response replay returns original job without duplicate client, job or sync; changed payload conflicts',async()=>{const a=setup(),body={action:'quick',requestKey:crypto.randomUUID(),client:{name:'Fixture'},data:job};const first=await a.post(req(body));const again=await a.post(req(body));assert.equal(first.data.id,again.data.id);assert.equal(again.data.replayed,true);assert.equal(a.calls.filter(c=>c.sql.startsWith('INSERT INTO rpm_office_clients')).length,1);assert.equal(a.calls.filter(c=>c.sql.startsWith('INSERT INTO rpm_office_entries')).length,1);assert.equal(a.syncs.length,1);assert.equal((await a.post(req({...body,data:{...job,title:'Changed'}}))).status,409);assert.equal((await a.post(req({...body,requestKey:null}))).status,400);});

test('invalid local time rejected before office writes, including quick create, followup, note and deadline',async()=>{const a=setup();for(const due of ['2026-03-29','2026-10-25']){assert.equal((await a.post(req({action:'quick',clientId:15,data:{...job,due,dueTime:'02:30'}}))).status,400);assert.equal((await a.post(req({action:'quick',clientId:15,data:{...job,followup:due,followupTime:'02:30'}}))).status,400);assert.equal((await a.post(req({action:'save',kind:'note',data:{title:'Fixture',due,dueTime:'02:30'}}))).status,400);assert.equal((await a.post(req({action:'job-action',operation:'deadline',id:35,previous:{status:'W trakcie'},data:{due,dueTime:'02:30'}}))).status,400)}assert.equal(a.calls.length,0);assert.equal(a.syncs.length,0)});
