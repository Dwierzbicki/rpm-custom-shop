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

const componentSource=readFileSync(new URL('../app/lib/engine-components.ts',import.meta.url),'utf8');
const componentModule=ts.transpileModule(componentSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true});
assert.equal(componentModule.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const modelUrl='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');
const componentOutput=componentModule.outputText.replace(/(['"])\.\.\/cr-calculator\/model\1/g,JSON.stringify(modelUrl));
const components=await import('data:text/javascript;base64,'+Buffer.from(componentOutput).toString('base64'));
test('Component catalog validation',()=>{
 const rows=components.COMPONENT_SEED;
 assert.ok(rows.length>=26);
 assert.ok(components.validateComponents(rows));
 assert.equal(components.validateComponents([...rows,rows[0]]),false);
 assert.equal(components.validateComponents([{...rows[0],dimension:NaN}]),false);
 assert.equal(components.validateComponents([{...rows[0],status:'unverified',source:''}]),true);
 assert.equal(components.validateComponents([{...rows[0],source:''}]),false);
});
for(const [id,bore,stroke,rod,block,ch,expected] of [
 ['M50B25',84,75,135,210,37.3,2493.8],
 ['M52B28',84,84,135,210,32.8,2793.05],
 ['M50B30 example',84,89.6,135,210,30,2979.26],
 ['2JZ example',86,86,142,219,33.8,2997.34],
]){
 test('Stroker geometry: '+id,()=>{
  const base={...m.PRESETS.m54.params,gasketBore:bore+1};
  const setup={bore,stroke,rodLength:rod,blockHeight:block,compressionHeight:ch,pistonCc:0};
  const result=components.strokerGeometry(base,setup);
  assert.ok(result.valid);
  near(result.deck,.2);near(result.calc.displacement,expected,.02);
  assert.equal(components.strokerGeometry(base,{...setup,pistonCc:NaN}).valid,false);
  assert.equal(components.strokerGeometry(base,{...setup,compressionHeight:ch+2}).valid,false);
  assert.equal(components.strokerGeometry({...base,gasketBore:bore-1},setup).valid,false);
 });
}

test('CR rejects physically invalid gasket and nonpositive nominal clearance even with positive chamber volume',()=>{const p=m.PRESETS.m54.params;for(const invalid of [{...p,gasketBore:p.bore-.1},{...p,deckClearance:-1.7},{...p,deckClearance:-2}]){const c=m.calculateCompression(invalid);assert.ok(c.clearance>0);assert.equal(c.geometryValid,false);assert.equal(c.valid,false);assert.ok(Number.isNaN(c.ratio));assert.ok(Number.isNaN(m.requiredPistonCc(invalid,9)));assert.ok(Number.isNaN(m.dynamicCompression(invalid,60)));assert.ok(Number.isNaN(m.volumeAtAngle(invalid,180)))}assert.ok(m.calculateCompression({...p,gasketBore:p.bore,deckClearance:-.2}).valid);assert.ok(Number.isNaN(m.pistonTravel({...p,rodLength:10},90)));assert.ok(Number.isNaN(m.pistonTravel(p,Infinity)));assert.ok(Number.isNaN(m.requiredPistonCc({...p,bore:NaN},9)));});

test('slider-crank derivatives agree with independent position differences in SI units',()=>{
 for(const id of ['m54','2jz-gte','m50b25']){
  const p=m.PRESETS[id].params,r=p.stroke/2000,L=p.rodLength/1000,rpm=7000,omega=rpm*2*Math.PI/60,h=.0001;
  const x=theta=>r*(1-Math.cos(theta))+L-Math.sqrt(L*L-(r*Math.sin(theta))**2);
  for(const angle of [0,30,90,120,180,270,330,360]){
   const theta=angle*Math.PI/180,k=m.pistonKinematics(p,angle,rpm,500);
   near(k.travel,1000*x(theta),1e-8);
   near(k.velocity,omega*(x(theta+h)-x(theta-h))/(2*h),1e-5);
   near(k.acceleration,omega**2*(x(theta+h)-2*x(theta)+x(theta-h))/h**2,.02);
   near(k.inertiaForce,-.5*k.acceleration,1e-8);
   near(m.pistonKinematics(p,angle,2*rpm,500).acceleration,4*k.acceleration,1e-7);
  }
  const summary=m.kinematicSummary(p,rpm,500);
  near(summary.meanSpeed,2*p.stroke/1000*rpm/60);
  near(summary.maxRodAngle,Math.asin(r/L)*180/Math.PI);
  near(summary.tdc.acceleration,(r+r*r/L)*omega**2);
  near(summary.bdc.acceleration,(-r+r*r/L)*omega**2);
 }
});
test('kinematics rejects invalid geometry and speed and remains stationary at zero rpm',()=>{
 const p=m.PRESETS.m54.params;
 for(const args of [[{...p,rodLength:p.stroke/2},90,7000],[p,NaN,7000],[p,90,-1],[p,90,Infinity]]){
  assert.ok(Object.values(m.pistonKinematics(...args)).every(Number.isNaN));
 }
 const zero=m.pistonKinematics(p,90,0,500);assert.equal(zero.velocity,0);assert.ok(zero.acceleration===0&&zero.inertiaForce===0);
 assert.ok(Number.isNaN(m.pistonKinematics(p,90,7000,-1).inertiaForce));
});
