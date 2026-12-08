import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/web-product-research-search.ts',import.meta.url),'utf8');
function load(provider,fetch){
 const exports={};
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('exports','process','fetch',js)(exports,{env:{RPM_RESEARCH_PROVIDER:provider,TAVILY_API_KEY:'fixture',BRAVE_SEARCH_API_KEY:'fixture'}},fetch);
 return exports;
}
test('quota preflight reads current UTC month without reserving or calling provider',async()=>{
 const api=load('tavily',()=>assert.fail('unexpected external call'));
 for(const [used,expected] of [[undefined,false],[899,false],[900,true],[901,true]]){
  let reads=0;
  assert.equal(await api.researchQuotaExhausted({query:async sql=>{reads++;assert.match(sql,/^SELECT used /);assert.match(sql,/AT TIME ZONE 'UTC'/);return {rows:used===undefined?[]:[{used}]}}}),expected);
  assert.equal(reads,1);
 }
 const brave=load('brave',()=>assert.fail('unexpected external call'));
 assert.equal(await brave.researchQuotaExhausted({query:()=>assert.fail('wrong provider quota')}),false);
});
test('atomic reservation still prevents a paid call if quota changes after preflight',async()=>{
 let calls=0;
 const api=load('tavily',async()=>{calls++;return new Response(JSON.stringify({results:[]}))});
 const client={query:async(sql,params)=>{
  if(sql.startsWith('SELECT'))return {rows:[{used:899}]};
  assert.match(sql,/WHERE rpm_web_research_usage.used<\$1 RETURNING used/);
  assert.deepEqual(params,[900]);
  return {rowCount:0,rows:[]};
 }};
 assert.equal(await api.researchQuotaExhausted(client),false);
 await assert.rejects(api.searchResearchLeads(client,'fixture',new Set(['example.invalid'])),api.SearchQuotaReached);
 assert.equal(calls,0);
});
test('worker handles quota before catalog selection and does not warn on expected exhaustion',()=>{
 const worker=readFileSync(new URL('../app/lib/web-product-research-worker.ts',import.meta.url),'utf8');
 assert.ok(worker.indexOf('else if(await researchQuotaExhausted(client))')<worker.indexOf('SELECT c.sku,c.name'));
 assert.match(worker,/stage='quota',active_sku=NULL,last_error/);
 assert.match(worker,/if\(!quota\)console\.warn/);
 assert.ok(!worker.includes('await sleep(5000);continue'));
 assert.ok(worker.indexOf('client.release()')<worker.indexOf('await sleep(delay)'));
});
