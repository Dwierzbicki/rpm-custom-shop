import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../app/cr-calculator/model.ts',import.meta.url),'utf8');
const {outputText,diagnostics}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});
assert.equal(diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const m=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
for(const [id,preset] of Object.entries(m.PRESETS)){
 test('CR model: '+id,()=>{
  const p=preset.params,c=m.calculateCompression(p);
  assert.ok(c.valid);
  near(m.pistonTravel(p,0),0);near(m.pistonTravel(p,180),p.stroke);near(m.pistonTravel(p,360),0);
  near(m.volumeAtAngle(p,0),c.clearance);near(m.volumeAtAngle(p,180),c.clearance+c.swept);
  for(const target of [8.5,9,10,11,12]){
   const next={...p,pistonCc:m.requiredPistonCc(p,target)};
   if(m.validEngineParams(next))near(m.calculateCompression(next).ratio,target);
  }
  assert.ok(m.calculateCompression({...p,gasketThickness:p.gasketThickness+.5}).ratio<c.ratio);
  assert.ok(m.calculateCompression({...p,pistonCc:p.pistonCc+2}).ratio<c.ratio);
  assert.ok(m.calculateCompression({...p,deckClearance:p.deckClearance-.5}).ratio>c.ratio);
  near(m.calculateCompression({...p,rodLength:p.rodLength+5}).ratio,c.ratio);
  near(m.dynamicCompression(p,0),c.ratio);near(m.dynamicCompression(p,180),1);
  assert.ok(m.dynamicCompression(p,60)<c.ratio);
  assert.ok(Number.isNaN(m.dynamicCompression(p,181)));
  near(m.nominalSquish(p),p.gasketThickness+p.deckClearance);
  assert.ok(m.calculateCompression(m.milledParams(p,.1,.1,3000)).ratio>c.ratio);
 });
}
test('CR nominal example presets',()=>{
 for(const [id,cr] of [['m54',10.2],['2jz-ge',10],['2jz-ge-vvti',10.5],['2jz-gte',8.5]])near(m.calculateCompression(m.PRESETS[id].params).ratio,cr,.002);
});
test('CR geometry and input validation',()=>{
 near(m.geometryDeck(210,89.6,135,30),.2);
 const p=m.PRESETS.m54.params;
 assert.equal(m.validEngineParams({...p,cylinders:6.5}),false);
 assert.equal(m.validEngineParams({...p,bore:NaN}),false);
 assert.equal(m.validEngineParams({}),false);
 assert.equal(m.calculateCompression({...p,chamber:15,pistonCc:-30}).valid,false);
 near(m.nominalSquish({...p,gasketThickness:1.7,deckClearance:-.2}),1.5);
 const milled=m.milledParams(p,.2,.3,4000);
 near(milled.deckClearance,p.deckClearance-.2);near(milled.chamber,p.chamber-1.2);
});
