import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../app/itb-designer/lib/measurement.ts',import.meta.url),'utf8');
const {measurePoints}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
test('distance uses all three axes and millimetres',()=>{assert.equal(measurePoints('distance',[[1,2,3],[4,6,3]]).value,5);assert.equal(measurePoints('distance',[[0,0,0],[0,0,25]]).value,25);assert.equal(measurePoints('distance',[[0,0,0]]),null)});
test('three-point diameter works in arbitrary 3D plane and translated coordinates',()=>{const r=measurePoints('diameter',[[10,20,35],[10,25,30],[10,20,25]]);assert.ok(Math.abs(r.value-10)<1e-9);assert.equal(r.circle.length,97);for(const p of r.circle)assert.ok(Math.abs(Math.hypot(p[0]-10,p[1]-20,p[2]-30)-5)<1e-9)});
test('rejects duplicate, nearly collinear and nonfinite points',()=>{for(const p of [[[0,0,0],[0,0,0],[1,1,1]],[[0,0,0],[1,0,0],[2,0.000001,0]],[[0,0,0],[1,0,0],[Infinity,0,0]]])assert.ok(measurePoints('diameter',p).error);assert.equal(measurePoints('diameter',[[0,0,0],[1,0,0]]),null)});
