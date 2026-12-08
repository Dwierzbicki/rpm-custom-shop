import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/power-builder-auto.ts',import.meta.url),'utf8');
const exports={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {autoRecommendKey}=exports;
const ctx={version:'m52b25tu',power:340,tier:'recommended',usage:'drift',fuel:'petrol',ecu:'ecu',inletMm:76,externalWg:true,injectorCc:500,pumpLph:190};
const option=(key,sku,name,price=100,available=true,extra={})=>({key,candidate:{sku,expectedName:name,note:['',''],...extra},quote:{sku,name,unitPrice:price,available}});
const pick=(id,options,override={},candidate)=>autoRecommendKey({id,qty:1,conditional:true,label:[id,id],candidate},options,{...ctx,...override});
test('340 PS EWG setup preselects external gate and a real BOV; never chooses WG for IWG',()=>{
 const wg=option('wg','TS-0553-1001','Zawór wastegate Turbosmart WG45',2280);
 const fallback=option('pulsar','744324500','Pulsar Wastegate 45mm V-Band',1164);
 assert.equal(pick('wastegate',[wg,fallback]),'wg');
 assert.equal(pick('wastegate',[{...wg,quote:{...wg.quote,available:false}},fallback]),'pulsar');
 assert.equal(pick('wastegate',[wg],{externalWg:false}),undefined);
 assert.equal(pick('bov',[option('accessory','X','Spring',5),option('bov','284300001','Zawór Blow Off Pulsar PSR 50mm 9PSI V-band',285)]),'bov');
});
test('automatic selection checks actual dimensions, availability, price and identity',()=>{
 const correct=option('correct','F','Filtr stożkowy średnica montażowa 76 mm',150);
 const wrong=option('wrong','W','Filtr stożkowy średnica montażowa 63 mm',80);
 assert.equal(pick('filter',[wrong,correct]),'correct');
 assert.equal(pick('filter',[wrong,correct],{inletMm:null}),undefined);
 assert.equal(pick('filter',[{...correct,quote:{...correct.quote,name:'changed'}}]),undefined);
 assert.equal(pick('filter',[{...correct,quote:{...correct.quote,unitPrice:0}}]),undefined);
 assert.equal(pick('bearings-main',[correct]),undefined);
});
test('fuel demand and ECU-dependent sensors constrain recommendations',()=>{
 const pump=option('pump','P','Pompa paliwa DeatschWerks 255 lph',250);
 const smaller=option('small','Q','Pompa paliwa DeatschWerks 100 lph',120);
 assert.equal(pick('pump',[pump,smaller]),'pump');
 assert.equal(pick('pump',[pump],{fuel:'ethanol'}),undefined);
 assert.equal(pick('injectors',[option('small','A','Injector 440cc',20,true,{injectorPackSize:1}),option('good','B','Injector 630cc',80,true,{injectorPackSize:1})]),'good');
 const iat=option('iat','SEN-IAT','Czujnik IAT',57);
 assert.equal(pick('iat-sensor',[iat]),'iat');
 assert.equal(pick('iat-sensor',[iat],{ecu:undefined}),undefined);
 assert.equal(pick('map-sensor',[iat]),undefined);
});

test('intake applications are preselected only for the correct engine head',()=>{
 const m50=option('m50','FP-INTK-M50','Kolektor ssący dolotowy turbo BMW M50 M52',3724);
 const m54=option('m54','FMICPRO-INTAKE-32','Kolektor ssący dolotowy FMIC.Pro BMW E60 530i M54B30',4275);
 const ge=option('ge','FP-INTK-2JZGE','Kolektor ssący dolotowy FMIC.Pro Toyota 2JZ-GE',3030);
 const gte=option('gte','FP-INTK-2JZGTE','Kolektor ssący dolotowy FMIC.Pro Toyota 2JZ-GTE',3030);
 const items=[m50,m54,ge,gte];
 assert.equal(pick('intake-manifold',items,{version:'m50b25'}),'m50');
 assert.equal(pick('intake-manifold',items,{version:'m52b25tu'}),undefined);
 assert.equal(pick('intake-manifold',items,{version:'m54b30'}),'m54');
 assert.equal(pick('intake-manifold',items,{version:'2jz-ge'}),'ge');
 assert.equal(pick('intake-manifold',items,{version:'2jz-gte'}),'gte');
 assert.equal(exports.intakeIncludesRailAndThrottle('FP-INTK-M50'),true);
 assert.equal(exports.intakeIncludesRailAndThrottle('FMICPRO-INTAKE-32'),false);
 const rail=option('rail','R','Listwa paliwowa M54B30',300,true,{enginePart:{application:'exact',kind:'fuel-rail'}});
 assert.equal(pick('rail',[rail]),'rail');
 assert.equal(pick('rail',[rail],{intakeSku:'FP-INTK-M50'}),undefined);
});
test('engine proposals retain stock preferences and require measurement for uncertain variants',()=>{
 const rod=option('rod','R','Korbowody M52B25TU 140mm',3000,true,{enginePart:{application:'exact',kind:'rod',lengthMm:140}});
 assert.equal(pick('rods',[rod],{rods:'stock'}),undefined);
 assert.equal(pick('rods',[rod],{rods:'forged'}),'rod');
 const std=option('std','B','Panewki STD M52B25TU',300,true,{enginePart:{application:'exact',sizeLabel:'STD'}});
 const hx=option('hx','H','Panewki HX STD M52B25TU',250,true,{enginePart:{application:'exact',sizeLabel:'STD / HX'}});
 assert.equal(pick('bearings-main',[std,hx]),'std');
 assert.equal(pick('bearings-main',[hx]),undefined);
 const gasket=option('gasket','G','Uszczelka głowicy M52B25TU',500,true,{enginePart:{application:'exact',kind:'head-gasket'}});
 assert.equal(pick('gasket',[gasket]),undefined);
 assert.equal(exports.autoQuoteReference({id:'gasket'},[gasket],ctx),'gasket');
 assert.equal(exports.autoQuoteReference({id:'gasket'},[gasket,{...gasket,key:'another',candidate:{...gasket.candidate,sku:'G2'},quote:{...gasket.quote,sku:'G2'}}],ctx),undefined);
});

test('ethanol excludes a preselected injector when compatibility evidence is absent',()=>{
 const injector=option('current','INJECTOR','Injector 630cc',80,true,{injectorPackSize:1});
 assert.equal(pick('injectors',[injector],{fuel:'ethanol'},'current'),undefined);
 assert.equal(pick('injectors',[injector],{},'current'),'current');
});

test('known intake SKU cannot override engine restriction via conflicting exact metadata',()=>{const ge=option('ge','FP-INTK-2JZGE','GE intake',100,true,{enginePart:{application:'exact',kind:'intake-manifold'}});const m54=option('m54','FMICPRO-INTAKE-32','M54 intake',100,true,{enginePart:{application:'exact',kind:'intake-manifold'}});assert.equal(pick('intake-manifold',[ge,m54],{version:'2jz-gte'}),undefined);assert.equal(pick('intake-manifold',[ge,m54],{version:'2jz-ge'}),'ge');});

test('ambiguous pump ratings or invalid demand cannot be automatically chosen',()=>{const ambiguous=option('a','P','Pompa DeatschWerks 255 lph / 450 lph');assert.equal(pick('pump',[ambiguous]),undefined);assert.equal(pick('pump',[option('a','P','Pompa DeatschWerks 450 lph')],{pumpLph:NaN}),undefined);assert.equal(pick('pump',[option('a','P','Pompa DeatschWerks 450 lph',100,true,{pumpFlowLph:NaN})]),undefined);});

test('measurement review survives manual choice for all sensitive mechanical slots',()=>{for(const id of exports.measurementReviewSlots){const slot={id};assert.equal(exports.requiresMeasurementReview(slot,{[id]:'part'},['part']),true);for(const choice of ['own','default','unknown'])assert.equal(exports.requiresMeasurementReview(slot,{[id]:choice},['part']),false)}assert.equal(exports.requiresMeasurementReview({id:'pump'},{pump:'part'},['part']),false);});
test('ambiguous STD and wrong bearing kind are never automatically selected',()=>{const ambiguous=option('b','B','Main bearing STD / 0.25 mm',100,true,{enginePart:{application:'exact',sizeLabel:'STD',kind:'main-bearing'}});assert.equal(pick('bearings-main',[ambiguous]),undefined);const wrong=option('r','R','Rod bearing STD',100,true,{enginePart:{application:'exact',sizeLabel:'STD',kind:'rod-bearing'}});assert.equal(pick('bearings-main',[wrong]),undefined);const piston=option('p','P','Piston STD',100,true,{piston:{application:'review'}});assert.equal(pick('pistons',[piston],{internals:'forged'}),undefined);});
