import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function load(file,dependencies={}){
 const exports={};
 const js=ts.transpileModule(readFileSync(new URL('../app/lib/'+file+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(js,{exports,URLSearchParams,require(name){assert.ok(Object.hasOwn(dependencies,name),name);return dependencies[name]}});
 return exports;
}
const product=load('product-configuration');
const presets=load('manifold-options');
const {manifoldSelection,manifoldOptionQuery,isRpmManifold}=load('manifold-configurator',{
 './product-configuration':product,'./manifold-options':presets
});
const groups=presets.manifoldPreset('bmw');
test('share links retain official options without storing data or prices',()=>{
 const query=new URLSearchParams('silnik=m50&nadwozie=e36&flansza=t3-single&wg=internal&egt=no&izolacja=none&cena=1');
 const selection=manifoldSelection(groups,query);
 assert.equal(selection.invalid,false);
 assert.equal(manifoldOptionQuery(selection.options).toString(),'silnik=m50&nadwozie=e36&flansza=t3-single&wg=internal&egt=no&izolacja=none');
 const described=product.describeConfiguration({price:2500,configurable:true,optionGroups:groups},{chosenOptions:selection.options,qty:1});
 assert.equal(described.unitPrice,2500);
 assert.equal(described.canAdd,true);
});
test('unknown, repeated and incompatible manifold options cannot populate the purchase form',()=>{
 for(const query of ['flansza=t4-twin&wg=internal','flansza=t3-single&flansza=t4-twin&wg=internal','nadwozie=<fake>']){
  const selection=manifoldSelection(groups,new URLSearchParams(query));
  assert.equal(selection.invalid,true);
  assert.equal(selection.options['rpm-wg-diameter'],undefined);
  assert.equal(selection.options['rpm-chassis'],undefined);
 }
 const wg=manifoldSelection(groups,new URLSearchParams('flansza=t4-single&wg=wg-45')).options;
 assert.equal(product.automaticWastegate(wg['rpm-flange'],wg['rpm-wg-diameter']),'2× WG');
 assert.equal(isRpmManifold('RPM Custom','Kolektory'),true);
 assert.equal(isRpmManifold('RPM Custom','Turbosprężarki'),false);
});

test('published custom option groups can be shared and revalidated like built-in options',()=>{
 const extended=[...groups,{id:'heat-shield',name:'Osłona dodatkowa',required:true,options:[{id:'one',label:'Jedna',price:300}]}];
 const selection=manifoldSelection(extended,new URLSearchParams('op-heat-shield=one'));
 assert.equal(selection.invalid,false);
 assert.equal(manifoldOptionQuery(selection.options).get('op-heat-shield'),'one');
 assert.equal(manifoldSelection(extended,new URLSearchParams('op-heat-shield=removed')).invalid,true);
});
