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

test('public model follows the physical flange label even after an admin changes catalog IDs',async()=>{
 const group={id:'rpm-flange',name:'Flansza',required:true,options:[{id:'t4-twin',label:'T25 Twin Scroll',price:350},{id:'t25-single',label:'T4 Twin Scroll',price:500},{id:'custom',label:'Custom',price:0,private:'not public'}]};
 const candidate={id:999,sku:'TEST-001',name:'Test manifold',engine:'Test R6',brand:'RPM Custom',category:'Kolektory',visible:true,configurable:true,optionGroups:[group,presets.wastegateDiameterGroup()]};
 const model=load('manifold-v2-catalog',{'./catalog-db':{getCatalog:async scope=>{assert.equal(scope,'published-manifolds');return [candidate,{...candidate,visible:false},{...candidate,brand:'Other'}]}},'./manifold-configurator':load('manifold-configurator',{'./product-configuration':product,'./manifold-options':presets}),'./product-configuration':product});
 const published=await model.publishedManifolds();assert.equal(published.length,1);
 const [p]=model.publicManifoldModel(published);const [t25,t4,custom]=p.groups[0].options;
 assert.equal(t25.id,'t4-twin');assert.equal(t25.price,350);assert.equal(t25.image,'/manifold-configurator/t25t.webp');assert.equal(t25.egtLimit,8);assert.equal(t25.internal,true);
 assert.equal(t4.image,'/manifold-configurator/t4t.webp');assert.equal(t4.internal,false);assert.equal(t4.wg,'2× WG');assert.equal(custom.image,null);assert.equal(custom.private,undefined);
});
