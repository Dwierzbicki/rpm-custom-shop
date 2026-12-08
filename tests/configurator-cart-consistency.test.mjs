import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
function load(path,deps={},globals={}){
 const exports={};
 const js=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('exports','require',...Object.keys(globals),js)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},...Object.values(globals));
 return exports;
}
const config=load('app/lib/product-configuration.ts'),presets=load('app/lib/manifold-options.ts');
const quote=load('app/lib/manual-cart-review.ts',{'./product-configuration':config});
const {manifoldConfiguration}=load('app/lib/motolab-manifold-config.ts',{'./product-configuration':config});
const {manifoldSelection,manifoldOptionQuery}=load('app/lib/manifold-configurator.ts',{'./product-configuration':config,'./manifold-options':presets});
function product(kind){
 const bmw=kind==='bmw';
 return presets.withManifoldOptions({id:bmw?32:33,sku:bmw?'RPM-00032':'RPM-00033',name:'Fixture',brand:'RPM Custom',category:'Kolektory',engine:bmw?'BMW M54':'Toyota 2JZ GE',description:'Fixture',price:3500.01,configurable:true,visible:true,stockStatus:'order',optionGroups:presets.withEgtUnitPrice(presets.manifoldPreset(kind),123.47)});
}
test('BMW and 2JZ configurations round-trip between public configurator, Power Builder and server validation',()=>{
 for(const kind of ['bmw','2jz-ge']){
  const p=product(kind);
  for(const flange of ['t3-single','t3-twin','t4-single','t4-twin','vband-single','t25-single']){
   const fixed={'rpm-flange':flange,'rpm-wg-diameter':'wg-45',...(kind==='bmw'?{'rpm-engine':'m54'}:{})};
   const max=config.egtQuantityLimit(flange);
   for(const count of [1,max]){
    const extras={...(kind==='bmw'?{'rpm-chassis':'e46'}:{}),'rpm-egt':'egt-count-'+count,'rpm-thermal-insulation':'termshield'};
    const chosenOptions={...fixed,...extras};
    const direct=config.configuredCartLine(p,{chosenOptions,qty:1,engine:'',flange:'',wg:'',egt:false});
    assert.ok(direct,kind+' '+flange);
    const parsed=manifoldSelection(p.optionGroups,manifoldOptionQuery(chosenOptions));
    assert.equal(parsed.invalid,false);
    assert.deepEqual(parsed.options,chosenOptions);
    const builder=manifoldConfiguration(p,{sku:p.sku,options:fixed},extras);
    assert.ok(builder?.line);
    assert.deepEqual(builder.line,direct);
    const checked=quote.verifyManualLine(direct,[p]);
    assert.equal(checked.ok,true);
    assert.equal(checked.item.unitPrice,direct.unitPrice);
    assert.equal(direct.unitPrice,(350001+12347*count+160000)/100);
    assert.equal(checked.item.options.Wastegate,config.automaticWastegate(flange,'wg-45'));
    assert.equal(quote.reviewManualCart([direct],[p]).length,0);
    const forged={...direct,options:{...direct.options,Wastegate:'99× WG'}};
    assert.equal(quote.verifyManualLine(forged,[p]).ok,false);
   }
  }
 }
});
test('incompatible WG and eighth EGT cannot be bought through either configuration path',()=>{
 const p=product('bmw');
 const base={'rpm-engine':'m54','rpm-chassis':'e46','rpm-thermal-insulation':'none'};
 for(const options of [
  {...base,'rpm-flange':'t4-twin','rpm-wg-diameter':'internal','rpm-egt':'egt-count-8'},
  {...base,'rpm-flange':'t3-single','rpm-wg-diameter':'wg-45','rpm-egt':'egt-count-8'}
 ]){
  assert.equal(config.configuredCartLine(p,{chosenOptions:options,qty:1,engine:'',flange:'',wg:'',egt:false}),null);
  const supplied=Object.fromEntries(p.optionGroups.map(g=>[g.name,g.options.find(o=>o.id===options[g.id]).label]));
  assert.equal(quote.verifyManualLine({productId:p.id,qty:1,options:supplied},[p]).ok,false);
 }
});
test('fractional surcharge unit price has exact two-decimal precision in both paths',()=>{
 const p={id:100,sku:'QA',name:'Fixture',price:0.1,configurable:true,optionGroups:[{id:'option',name:'Option',required:true,options:[{id:'selected',label:'Selected',price:0.2}]}]};
 const line=config.configuredCartLine(p,{chosenOptions:{option:'selected'},qty:3,engine:'',flange:'',wg:'',egt:false});
 assert.equal(line.unitPrice,0.3);assert.equal(quote.verifyManualLine(line,[p]).item.unitPrice,0.3);
 assert.equal(config.describeConfiguration(p,{chosenOptions:{option:'selected'},qty:3}).totalPrice,0.9);
});
