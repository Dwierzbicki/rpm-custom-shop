import test from 'node:test';
import assert from 'node:assert/strict';
import {surfacePlan} from '../app/cam-studio/surface-plan.mjs';
const mesh=[0,0,0,10,0,0,0,10,5,10,0,0,10,10,5,0,10,5];
const p={width:20,length:20,height:10,bottom:0,diameter:2,step:1,clearance:5,feed:300,plunge:100,rpm:5000,origin:'center'};
test('simulation export has absolute mm, retracts and no spindle start',()=>{const r=surfacePlan(mesh,p);assert.match(r.gcode,/SIMULATION ONLY/);assert.match(r.gcode,/G21 G17 G90 G94 G54/);assert.match(r.gcode,/M5\nM30/);assert.doesNotMatch(r.gcode,/^M[34](?:\s|$)/m);assert.ok(r.segments.every(s=>s.b[2]>=-10&&s.b[2]<=5));assert.ok(r.segments.filter(s=>s.rapid&&s.a[2]!==s.b[2]).every(s=>s.a[0]===s.b[0]&&s.a[1]===s.b[1]));});
test('invalid stock, geometry and excessive resolution are rejected',()=>{assert.throws(()=>surfacePlan(mesh,{...p,width:5}));assert.throws(()=>surfacePlan(mesh,{...p,step:0}));assert.throws(()=>surfacePlan(mesh,{...p,step:.01}));assert.throws(()=>surfacePlan([NaN,...mesh.slice(1)],p));});
test('corner origin places model and toolpaths within stock',()=>{const r=surfacePlan(mesh,{...p,origin:'corner'});assert.deepEqual(r.stockCenter,[10,10,-5]);assert.ok(r.segments.every(s=>s.b[0]>=0&&s.b[0]<=20&&s.b[1]>=0&&s.b[1]<=20));});
