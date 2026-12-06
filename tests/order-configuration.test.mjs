import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function load(path,requireModule=()=>{throw Error('Unexpected dependency')}){
 const source=readFileSync(new URL('../app/lib/'+path,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 new Function('exports','require',compiled)(exports,requireModule);
 return exports;
}

const configuration=load('product-configuration.ts');
const {verifyOrderConfiguration}=load('order-configuration.ts',name=>{
 assert.equal(name,'./product-configuration');
 return configuration;
});
const product={price:100.2,configurable:true,optionGroups:[
 {id:'rpm-flange',name:'Flansza',required:true,options:[{id:'t3-single',label:'T3',price:12.34},{id:'t4-twin',label:'T4 TS',price:20}]},
 {id:'rpm-wg-diameter',name:'WG',required:true,options:[{id:'internal',label:'Wewnętrzny',price:0},{id:'wg-44',label:'44 mm',price:5}]},
 {id:'rpm-thermal-insulation',name:'Izolacja',options:[{id:'termshield',label:'TermShield',price:10}]},
 {id:'rpm-wastegate',name:'Wastegate',required:true,options:[{id:'legacy',label:'Stary',price:1000}]},
]};
test('verified RPM options use current catalog prices and the automatic Wastegate value',()=>{
 assert.deepEqual(verifyOrderConfiguration(product,{Flansza:'T3',WG:'Wewnętrzny',Izolacja:'TermShield',Wastegate:'Stary'}),{
  ok:true,unitPrice:122.54,options:{Flansza:'T3',WG:'Wewnętrzny',Izolacja:'TermShield',Wastegate:'0× WG'},
 });
 assert.deepEqual(verifyOrderConfiguration(product,{Flansza:'T4 TS',WG:'44 mm'}),{
  ok:true,unitPrice:125.2,options:{Flansza:'T4 TS',WG:'44 mm',Wastegate:'2× WG'},
 });
});
test('rejects invalid choices and products with missing configuration rules',()=>{
 for(const requested of [{Flansza:'T4 TS',WG:'Wewnętrzny'},{Flansza:'T3',WG:'Wewnętrzny',Izolacja:'Nieznana'},[],{}]){
  const result=verifyOrderConfiguration(product,requested);
  assert.equal(result.ok,false);assert.equal(result.status,400);
 }
 assert.equal(verifyOrderConfiguration({price:100,configurable:true},{}).status,409);
 assert.deepEqual(verifyOrderConfiguration({price:5.25},undefined),{ok:true,unitPrice:5.25,options:{}});
});
