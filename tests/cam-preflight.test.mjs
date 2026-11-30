import test from 'node:test';
import assert from 'node:assert/strict';
import {stockFit,suggestStock,setupIssue,formatDuration,validateMachine} from '../app/cam-studio/cam-workspace.mjs';
const size=[80,80,70],p={width:100,length:100,height:80,bottom:2,diameter:6,step:1.5,clearance:10,feed:400,plunge:100,rpm:6000},m={x:300,y:200,z:120,rapid:1500};
test('stock fit and suggestions include bottom allowance',()=>{assert.equal(stockFit(size,p).ok,true);assert.equal(stockFit(size,{...p,bottom:11}).ok,false);assert.deepEqual(suggestStock(size,2),{width:90,length:90,height:77});});
test('preflight rejects invalid numbers, tool step and machine envelope',()=>{assert.equal(setupIssue(size,p,m),'');assert.match(setupIssue(size,{...p,step:7},m),/Krok/);assert.match(setupIssue(size,{...p,feed:NaN},m),/dodatnie/);assert.match(setupIssue(size,{...p,step:.01},m),/Siatka/);assert.match(setupIssue(size,p,{...m,z:89}),/zakres/);assert.throws(()=>validateMachine({...m,rapid:0}));});
test('time formatted for readable preview',()=>{assert.equal(formatDuration(3661),'01:01:01');assert.equal(formatDuration(NaN),'—');});
