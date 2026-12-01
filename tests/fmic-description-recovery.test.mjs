import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const load=(name,deps={})=>{
 const mod={exports:{}};
 const source=fs.readFileSync(new URL('../app/lib/'+name+'.ts',import.meta.url),'utf8');
 new Function('exports','module','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod,n=>{if(n in deps)return deps[n];throw Error('Unexpected dependency '+n)});
 return mod.exports;
};
const {recoverLocalDescriptions}=load('fmic-description-recovery',{'./fmic-description-publication':load('fmic-description-publication'),'./fmic-technical':load('fmic-technical')});
test('recover only exact supplier identity, never overwrite or publish',async()=>{
 const calls=[];const db={query:async(sql,args)=>{calls.push({sql,args});return calls.length===1?{rows:[{sku:'SKU1',name:'Test',target_category:[],description:'Opis z cache',brand:'Marka'}]}:{rowCount:1}}};
 assert.deepEqual(await recoverLocalDescriptions(db),{selected:1,saved:1});
 assert.match(calls[0].sql,/NOT EXISTS/);
 assert.match(calls[0].sql,/e.data->>'mpn'=c.data->>'mpn'/);
 assert.match(calls[1].sql,/false,\$4::jsonb,'local-recovery'/);
 assert.match(calls[1].sql,/ON CONFLICT\(sku\) DO NOTHING/);
 assert.match(calls[1].sql,/e.data->>'sku'=c.sku/);
 assert.equal(calls[1].args[1],'Opis z cache');
});
test('empty cache and conflicts are safe; bounded batches',async()=>{
 const empty={query:async()=>({rows:[]})};
 assert.deepEqual(await recoverLocalDescriptions(empty),{selected:0,saved:0});
 await assert.rejects(recoverLocalDescriptions(empty,51));
});
