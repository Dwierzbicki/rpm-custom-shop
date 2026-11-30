import test from 'node:test';
import assert from 'node:assert/strict';
import {checkTravel,makeTimeline,pointAt} from '../app/cam-studio/cam-workspace.mjs';
test('machine envelope rejects oversized stock and clearance',()=>{const p={width:100,length:80,height:70,clearance:10};const m={x:100,y:80,z:80,rapid:1000};assert.doesNotThrow(()=>checkTravel(p,m));assert.throws(()=>checkTravel({...p,clearance:11},m));assert.throws(()=>checkTravel(p,{...m,rapid:NaN}));});
test('timeline uses cutting and rapid feed rates and interpolates tool position',()=>{const s=[{a:[0,0,10],b:[0,0,0],rapid:false},{a:[0,0,0],b:[10,0,0],rapid:false},{a:[10,0,0],b:[10,0,10],rapid:true}];const t=makeTimeline(s,{plunge:60,feed:120},600);assert.equal(t.seconds,16);assert.deepEqual(pointAt(s,t,5),[0,0,5]);assert.deepEqual(pointAt(s,t,12.5),[5,0,0]);assert.deepEqual(pointAt(s,t,99),[10,0,10]);});
