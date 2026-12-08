import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/api/admin/order-notifications/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('queue filter has indexable predicates and parameterized offsets without exposing payload',async()=>{
 const calls=[];const db={query:async(sql,args)=>{calls.push({sql,args});return {rows:sql.includes('GROUP BY')?[{state:'failed',total:3}]:sql.includes('count(*)')?[{total:3}]:[{id:'1',kind:'new',state:'failed'}]}}};
 const route=load({'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/order-notifications':{ensureOrderNotifications:async()=>{}},'../../../lib/native-auth-security':{},'../../../lib/db':{getDbPool:()=>db}});
 for(const [state,predicate,params] of [['all','',[]],['attention'," WHERE state IN ('pending','failed','review','sending')",[]],['failed',' WHERE state=$1',['failed']]]){
  calls.length=0;const r=await route.GET(new Request('https://rpmcustom.pl/api/admin/order-notifications?view=queue&page=2&state='+state));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal((await r.json()).total,3);assert.equal(calls.length,3);assert.ok(calls[0].sql.endsWith(predicate+' ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $'+(params.length+1)));assert.deepEqual(calls[0].args,[...params,50]);assert.deepEqual(calls[1].args,params);assert.doesNotMatch(calls[0].sql,/SELECT \*|payload,|provider_id/);
 }
 calls.length=0;assert.equal((await route.GET(new Request("https://rpmcustom.pl/api/admin/order-notifications?view=queue&state=invalid"))).status,400);assert.equal(calls.length,0);
});
