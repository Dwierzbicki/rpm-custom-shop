import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const mod={exports:{}};
new Function('exports','module',ts.transpileModule(fs.readFileSync(new URL('../app/lib/fmic-ai-batch.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod);
const {runResearchBatch,selectResearchBatch}=mod.exports;
test('selection respects availability, remaining pilot attempts and maximum batch size',()=>{
 assert.deepEqual(selectResearchBatch(['A','B','A','C','D','E','F'],['A','B','D','E','F'],3),['A','B','D']);
 assert.deepEqual(selectResearchBatch(['A'],['A'],0),[]);
 assert.equal(selectResearchBatch(['A','B','C','D','E','F'],['A','B','C','D','E','F'],10).length,5);
});
test('batch processes sequentially and counts actual outcomes',async()=>{
 const calls=[],events=[];
 const p=await runResearchBatch(['A','B'],async sku=>{calls.push(sku);return sku==='A'?'review':'rejected'},()=>false,e=>events.push(e));
 assert.deepEqual(calls,['A','B']);assert.equal(p.review,1);assert.equal(p.rejected,1);assert.equal(p.attempted,2);assert.equal(p.current,null);
 assert.ok(events.some(e=>e.current==='B'));
});
test('stop after current request does not submit more products',async()=>{
 let stop=false;const calls=[];
 const p=await runResearchBatch(['A','B'],async sku=>{calls.push(sku);stop=true;return 'review'},()=>stop,()=>{});
 assert.deepEqual(calls,['A']);assert.equal(p.stopped,true);
});
test('uncertain or failed requests are never retried and stop the batch',async()=>{
 const calls=[];
 await assert.rejects(runResearchBatch(['A','B'],async sku=>{calls.push(sku);throw Error('timeout')},()=>false,()=>{}));
 assert.deepEqual(calls,['A']);
 await assert.rejects(runResearchBatch(['A','B'],async()=> 'requested',()=>false,()=>{}));
});

test('research-only specs are a successful independent stage and do not stop the batch',async()=>{
 const p=await runResearchBatch(['A','B'],async sku=>sku==='A'?'specs':'review',()=>false,()=>{});
 assert.equal(p.specs,1);assert.equal(p.review,1);assert.equal(p.attempted,2);assert.equal(p.rejected,0);
});
