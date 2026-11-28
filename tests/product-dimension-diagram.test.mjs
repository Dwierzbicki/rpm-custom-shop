import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const m={exports:{}};
new Function('exports','module',ts.transpileModule(fs.readFileSync(new URL('../app/lib/product-dimension-diagram.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m.exports,m);
const {productDiagram}=m.exports;
const f=(key,value)=>({key,label:key,value});
test('ZRP 2JZ: retain known dimensions and omit unknown big-end bore',()=>{
 assert.deepEqual(productDiagram([f('rod_length','142 mm'),f('pin_diameter','22 mm'),f('rod_type','H-Beam')],['Silnik i turbo','Kute korbowody']),{kind:'rod',dimensions:{rod_length:'142 mm',pin_diameter:'22 mm'}});
});
test('conflicting or non-dimensional records do not become drawing measurements',()=>{
 assert.equal(productDiagram([f('rod_length','142 mm'),f('rod_length','135 mm'),f('pin_diameter','22'),f('big_end_bore','-1 mm')],['Kute korbowody']),undefined);
 assert.equal(productDiagram([f('rod_length','142 mm')],['Other']),undefined);
});
test('decimal units, explicit pairs and triples retain the source order',()=>{
 assert.deepEqual(productDiagram([f('compression_height','32,5 mm')],['Kute tłoki']),{kind:'piston',dimensions:{compression_height:'32.5 mm'}});
 assert.deepEqual(productDiagram([f('compressor_wheel','58 / 76 mm'),f('turbine_wheel','60 × 55 mm')],['Turbosprężarki tuningowe']),{kind:'turbo',dimensions:{compressor_wheel:'58 × 76 mm',turbine_wheel:'60 × 55 mm'}});
 assert.deepEqual(productDiagram([f('core_dimensions','600 x 300 x 76 mm')],['Układ dolotowy','Intercooler','Uniwersalne']),{kind:'intercooler',dimensions:{core_dimensions:'600 × 300 × 76 mm'}});
 assert.equal(productDiagram([f('core_dimensions','600 × 300 mm')],['Intercooler']),undefined);
});
test('no empty panels and no conversion of approximate or ranged dimensions',()=>{
 assert.equal(productDiagram([],['Kute tłoki']),undefined);
 assert.equal(productDiagram([f('pin_diameter','ok. 22 mm'),f('rod_length','135–142 mm')],['Kute korbowody']),undefined);
});
