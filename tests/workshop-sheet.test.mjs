import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../app/lib/workshop-sheet.ts',import.meta.url),'utf8');
const lib={};
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(lib);
const {workshopSheet}=lib;
const line={sku:'RPM-00033',productId:33,name:'2JZ',qty:1,unitPrice:5600,options:{Wastegate:'2× WG','Miejsce montażu EGT':'PRIVATE'}};
const order={id:'RPM01',status:'confirmed',acceptedAt:'2026-12-01T10:00:00Z',revision:2,customer:{name:'PRIVATE'},items:[line,{...line,sku:'OTHER'}]};
test('workshop scope and privacy',()=>{
 const result=workshopSheet(order);
 assert.equal(result.length,1);assert.equal(result[0].reference,'#RPM01 / rew. 2');
 assert.match(JSON.stringify(result),/2× WG/);assert.doesNotMatch(JSON.stringify(result),/PRIVATE|5600|OTHER/);
});
test('no worksheets for unconfirmed, stale or incomplete records',()=>{
 for(const patch of [{status:'new'},{status:'cancelled'},{status:'shipped'},{acceptedAt:undefined},{revision:0},{items:[{...line,options:{}}]},{items:[{...line,productId:32}]}])assert.equal(workshopSheet({...order,...patch}),null);
});
