import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('summary pagination projects minimal fields, exact status and literal parameterized search',async()=>{
 const calls=[];const db={query:async(sql,args)=>{calls.push({sql,args});return {rows:sql.startsWith('SELECT')?Array.from({length:51},(_,i)=>({id:String(i),name:'Fixture',payment:'pending'})):[]}}};
 const route=load('app/api/admin/orders/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/db':{getDbPool:()=>db},'../../../lib/order-lifecycle':{orderStatuses:['new','confirmed','completed']},'../../../lib/native-auth-security':{},'../../../lib/customer-dashboard':{},'../../../lib/customer-notifications':{},'../../../lib/order-status-mail':{},'../../../lib/order-notifications':{}});
 const get=q=>route.GET(new Request('https://rpmcustom.pl/api/admin/orders?'+q));
 for(const q of ['view=summary&page=0','view=summary&status=bad','view=summary&id=abc','view=summary&q='+'x'.repeat(121)])assert.equal((await get(q)).status,400);
 assert.equal(calls.length,0);
 const r=await get('view=summary&page=2&status=completed&q='+encodeURIComponent("A%'_"));const d=await r.json();assert.equal(r.status,200);assert.equal(d.orders.length,50);assert.equal(d.hasMore,true);assert.equal(d.page,2);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls.at(-1).args,['completed',"a%'_",50]);assert.match(calls.at(-1).sql,/LIMIT 51 OFFSET \$3/);assert.doesNotMatch(calls.at(-1).sql,/SELECT id::text, customer, items/);assert.doesNotMatch(calls.at(-1).sql,/a%'_/);
});
test('email preview is mounted only when manual tab is selected',()=>{const s=readFileSync(new URL('../app/admin/emails/page.tsx',import.meta.url),'utf8');const parent=s.slice(0,s.indexOf('function ManualPreview'));assert.doesNotMatch(parent,/fetch\(/);assert.match(parent,/tab==='manual'&&<ManualPreview/);assert.match(s,/view:'summary'/);assert.match(s,/view=summary&id=/)});
