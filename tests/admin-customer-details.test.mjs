import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/api/admin/customers/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('admin detail uses selected ID and explicit non-secret columns, validates pagination and handles missing account',async()=>{
 const calls=[];let exists=true;
 const route=load({'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/customer-dashboard':{ensureDashboard:async()=>{},loadDashboard:async(id,page)=>{calls.push(['dashboard',id,page]);return {stats:{orders:0}}}},'../../../lib/db':{getDbPool:()=>({query:async(sql,args)=>{calls.push(['query',args]);assert.doesNotMatch(sql,/password_hash|token_hash|SELECT \*/i);return exists?{rowCount:1,rows:[{id:args[0]}]}:{rowCount:0,rows:[]}}})},'../../../lib/native-customer-db':{},'../../../lib/native-auth-security':{}});
 const req=q=>new Request('https://rpmcustom.pl/api/admin/customers?'+q);
 assert.equal((await route.GET(req('id=invalid'))).status,400);assert.equal((await route.GET(req('id=42&orderPage=0'))).status,400);assert.equal(calls.length,0);
 const r=await route.GET(req('id=42&orderPage=2'));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(await r.json(),{customer:{id:'42'},stats:{orders:0}});assert.deepEqual(calls,[['query',['42']],['dashboard','42',2]]);
 exists=false;assert.equal((await route.GET(req('id=99'))).status,404);
});
