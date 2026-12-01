import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const mod={exports:{}};
new Function('exports','module',ts.transpileModule(fs.readFileSync(new URL('../app/lib/fmic-ai-live.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod);
const {consumeResearchStream}=mod.exports;
function stream(events){
 const bytes=new TextEncoder().encode(events.map(e=>'event: '+e.type+'\r\ndata: '+JSON.stringify(e)+'\r\n\r\n').join(''));
 return new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=13)c.enqueue(bytes.slice(i,i+13));c.close()}});
}
test('real search, writing and completion events are counted across split frames',async()=>{
 const events=[],result={status:'completed',output:[]};
 const data=await consumeResearchStream(stream([
  {type:'response.created'},
  {type:'response.web_search_call.searching',item_id:'a'},
  {type:'response.web_search_call.completed',item_id:'a'},
  {type:'response.web_search_call.completed',item_id:'a'},
  {type:'response.output_text.delta',delta:'Zażółć'},
  {type:'response.output_text.delta',delta:' opis'},
  {type:'response.completed',response:result}
 ]),async e=>events.push(e));
 assert.deepEqual(data,result);
 assert.equal(events.at(-1).stage,'validating');
 assert.equal(events.at(-1).searches,1);
 assert.equal(events.at(-1).characters,'Zażółć opis'.length);
 assert.ok(events.some(e=>e.stage==='writing'));
 assert.ok(events.some(e=>e.stage==='searching'));
 assert.doesNotMatch(JSON.stringify(events),/Zażółć/);
});
test('failed and truncated streams do not produce a successful result',async()=>{
 await assert.rejects(consumeResearchStream(stream([{type:'response.failed'}]),async()=>{}));
 await assert.rejects(consumeResearchStream(stream([{type:'response.created'}]),async()=>{}));
});
test('research and batch editor receive the generated draft, with conflict protection',()=>{
 const parent=fs.readFileSync(new URL('../app/admin/suppliers/FmicEnrichment.tsx',import.meta.url),'utf8');
 const research=fs.readFileSync(new URL('../app/admin/suppliers/AiResearchDrafts.tsx',import.meta.url),'utf8');
 const route=fs.readFileSync(new URL('../app/api/admin/suppliers/fmic/enrichment/route.ts',import.meta.url),'utf8');
 assert.match(parent,/setDescription\(draft\.description\)/);
 assert.match(parent,/if\(current\.description\?\.trim\(\)\)/);
 assert.match(research,/onOpen\(d\.sku,d\.phase==='review'/);
 assert.match(route,/if\(aiResearch===true\)/);
 assert.match(route,/ON CONFLICT\(sku\) DO NOTHING RETURNING sku/);
});
