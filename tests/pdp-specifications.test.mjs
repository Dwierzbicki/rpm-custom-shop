import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const m={exports:{}};
new Function('exports','module',ts.transpileModule(fs.readFileSync(new URL('../app/lib/pdp-specifications.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m.exports,m);
const {groupProductSpecifications,productIdentifiers}=m.exports;
const fields=['model','power','bearing','ar','compressor_wheel','compressor_inlet','turbine_wheel','turbine_inlet','oil_feed','water_thread','custom'].map(key=>({key,label:key,value:'fixture '+key}));
test('turbo groups retain every supplied field, including unknown fields',()=>{
 const groups=groupProductSpecifications(fields,['Turbosprężarki tuningowe']);
 assert.deepEqual(groups.map(g=>g.key),['general','compressor','turbine','lubrication','other']);
 assert.deepEqual(groups.flatMap(g=>g.fields).map(f=>f.key).sort(),fields.map(f=>f.key).sort());
 assert.equal(groups.find(g=>g.key==='compressor').fields[0].key,'compressor_wheel');
});
test('ordinary product has general fields and no empty invented groups',()=>{
 assert.deepEqual(groupProductSpecifications(fields.slice(0,1),['Korbowody']),[{key:'general',title:'Parametry produktu',fields:fields.slice(0,1)}]);
 assert.deepEqual(groupProductSpecifications([],['Turbosprężarki tuningowe']),[]);
});
test('shipping weight is not a customer-facing identifier and duplicate SKU is omitted',()=>{
 assert.deepEqual(productIdentifiers({sku:'123',mpn:'123',ean:'',shipping_weight:'8 kg'}),[]);
 assert.deepEqual(productIdentifiers({sku:'123',mpn:'ABC',ean:'987',shipping_weight:'8 kg'}),[['Numer katalogowy (MPN)','ABC'],['EAN','987']]);
});

test('category-specific priorities and density adapt to available fields',()=>{
 const rods=['rod_type','material','pin_diameter','rod_length','rod_bolts','kit_contents'].map(key=>({key,label:key,value:'fixture '+key}));
 const view=m.exports.productPresentation(rods,['Silnik i turbo','Kute korbowody']);
 assert.equal(view.profile,'rods');
 assert.equal(view.density,'standard');
 assert.deepEqual(view.highlights.map(f=>f.key),['rod_length','pin_diameter','rod_type','material']);
 const groups=groupProductSpecifications(rods,['Silnik i turbo','Kute korbowody']);
 assert.deepEqual(groups.map(g=>g.key),['dimensions','construction','fitment']);
 assert.equal(groups.flatMap(g=>g.fields).length,rods.length);
 assert.equal(m.exports.productPresentation(rods.slice(0,2),['Kute korbowody']).density,'compact');
 assert.equal(m.exports.productPresentation([],['Turbosprężarki tuningowe']).highlights.length,0);
});

test('additional specifications omit only identical facts already displayed above purchase',()=>{
 const data=[{key:'rod_length',label:'Długość',value:'142 mm'},{key:'material',label:'Materiał',value:'4340'},{key:'rod_length',label:'Inny wymiar',value:'135 mm'}];
 const groups=groupProductSpecifications(data,['Kute korbowody']);
 const remaining=m.exports.additionalProductSpecifications(groups,[data[0],data[1]]);
 assert.deepEqual(remaining.flatMap(g=>g.fields),[data[2]]);
 assert.equal(groups.flatMap(g=>g.fields).length,3);
 assert.deepEqual(m.exports.additionalProductSpecifications(groups,data),[]);
});
