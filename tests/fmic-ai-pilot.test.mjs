import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const load=(name,deps={})=>{
 const mod={exports:{}};
 const src=fs.readFileSync(new URL('../app/lib/'+name+'.ts',import.meta.url),'utf8');
 new Function('exports','module','require',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod.exports,mod,n=>{if(n in deps)return deps[n];throw Error(n)});
 return mod.exports;
};
const engine=load('rpm-description-engine');
const {buildRequest,readResult,pilotLimit}=load('fmic-ai-pilot',{'./rpm-description-engine':engine});
const product={requestId:'rpm-1',sku:'test',name:'Kolanko silikonowe 45° 45mm Czerwony',target_category:['Łączniki silikonowe'],mapping_status:'exact',brand:'Test'};
const line=(intro,selection='Przed zakupem sprawdź wymiar przyłącza i zgodność z pozostałymi elementami instalacji.')=>({custom_id:'rpm-1',response:{status_code:200,body:{status:'completed',usage:{input_tokens:100,output_tokens:200},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({sufficient:true,intro,selection})}]}]}}});
test('pilot caps requests and sends only bounded catalog facts',()=>{
 const r=buildRequest(product);
 assert.equal(pilotLimit,100);assert.equal(r.url,'/v1/responses');assert.equal(r.body.store,false);assert.equal(r.body.max_output_tokens,700);
 assert.match(r.body.input,/45mm/);assert.equal(r.body.tools,undefined);
});
test('validated draft uses only program-derived numerical details',()=>{
 const r=readResult(product,line('Kolanko silikonowe umożliwia zmianę kierunku przebiegu przewodów w instalacji.'));
 assert.equal(r.status,'review');assert.match(r.description,/45mm/);assert.equal(r.inputTokens,100);
 assert.equal(readResult(product,line('Kolanko silikonowe wytrzymuje 5 bar i wysokie temperatury.')).status,'rejected');
 assert.equal(readResult(product,{...line('Kolanko silikonowe umożliwia zmianę kierunku przebiegu przewodów.'),custom_id:'other'}).status,'rejected');
 assert.equal(readResult(product,undefined).status,'rejected');
});
