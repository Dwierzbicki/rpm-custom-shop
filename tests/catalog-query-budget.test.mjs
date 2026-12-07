import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(p,require)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,require);return exports};
const statements=[];
let fail=false;
const fake={query:async(sql,args)=>{statements.push(sql);if(fail&&sql==='SELECT fixture')throw Object.assign(Error('cancel'),{code:'57014'});return {rows:[{ok:true}]}},release:broken=>statements.push('RELEASE '+broken)};
const api=load('app/lib/catalog-query-budget.ts',name=>name==='./db'?{getDbPool:()=>({connect:async()=>fake})}:{observeOperation:(_name,fn)=>fn()});
test('bounded concurrency rejects excess work and recovers on failure',async()=>{
 const budget=api.createQueryBudget(1,1,1000);let finish;
 const first=budget.run(()=>new Promise(r=>{finish=r}));await Promise.resolve();
 const second=budget.run(async()=>42);await assert.rejects(budget.run(async()=>0),api.CatalogBusy);
 assert.equal(budget.state().active,1);assert.equal(budget.state().waiting,1);finish();await first;assert.equal(await second,42);
 await assert.rejects(budget.run(async()=>{throw Error('fixture')}));assert.equal(budget.state().active,0);
});
test('queued query expires without consuming a database slot',async()=>{
 const budget=api.createQueryBudget(1,1,10);let finish;
 const first=budget.run(()=>new Promise(r=>{finish=r}));await Promise.resolve();
 await assert.rejects(budget.run(async()=>42),api.CatalogBusy);assert.equal(budget.state().waiting,0);finish();await first;assert.equal(budget.state().active,0);
});
test('catalog SQL uses local timeout in read-only transaction and releases on rollback',async()=>{
 await api.catalogQuery('SELECT fixture');assert.deepEqual(statements.splice(0),['BEGIN READ ONLY',"SET LOCAL statement_timeout='10s'","SET LOCAL lock_timeout='2s'",'SELECT fixture','COMMIT','RELEASE false']);
 fail=true;await assert.rejects(api.catalogQuery('SELECT fixture'));assert.deepEqual(statements.splice(0),['BEGIN READ ONLY',"SET LOCAL statement_timeout='10s'","SET LOCAL lock_timeout='2s'",'SELECT fixture','ROLLBACK','RELEASE false']);
 assert.equal(api.catalogTemporaryFailure({code:'57014'}),true);assert.equal(api.catalogTemporaryFailure(Error('syntax')),false);
});
test('public health exception is exact and does not expose admin diagnostics',()=>{
 const source=readFileSync(new URL('../middleware.ts',import.meta.url),'utf8');
 assert.match(source,/path==='\/api\/health'&&\(request.method==='GET'\|\|request.method==='HEAD'\)/);
 const route=readFileSync(new URL('../app/api/health/route.ts',import.meta.url),'utf8');assert.doesNotMatch(route,/getDbPool|process\.env/);
});
