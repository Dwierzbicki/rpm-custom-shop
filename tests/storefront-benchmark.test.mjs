import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedOrigin,clsSessionMax,resourceTotals,median,scenarios,profiles} from '../scripts/storefront-benchmark.mjs';
test('benchmark restricts destinations and read-only scenarios',()=>{
 assert.equal(approvedOrigin('https://rpmcustom.pl/'),'https://rpmcustom.pl');
 assert.equal(approvedOrigin('http://127.0.0.1:3000'),'http://127.0.0.1:3000');
 for(const url of ['https://evil.invalid','https://rpmcustom.pl.evil.invalid','https://x:y@rpmcustom.pl','https://rpmcustom.pl/admin','https://rpmcustom.pl/?token=x'])assert.throws(()=>approvedOrigin(url));
 assert.deepEqual(scenarios.map(s=>s.path),['/','/sklep','/sklep?q=E46','/koszyk']);
 assert.equal(profiles.length,2);
 assert.ok(scenarios.filter(s=>['catalog','search'].includes(s.name)).every(s=>s.ready==='.fplp-grid'));
});
test('CLS uses maximum session window and excludes recent input',()=>{
 assert.equal(clsSessionMax([]),0);
 const rows=[{startTime:0,value:0.1},{startTime:500,value:0.2},{startTime:600,value:2,hadRecentInput:true},{startTime:1800,value:0.15}];
 assert.ok(Math.abs(clsSessionMax(rows)-0.3)<1e-10);
 assert.ok(Math.abs(clsSessionMax(Array.from({length:7},(_,i)=>({startTime:i*900,value:0.1})))-0.6)<1e-10);
});
test('asset totals distinguish same-origin transfer from decoded bytes and ignore third parties',()=>{
 const origin='https://rpmcustom.pl';
 const entry=(path,transferSize,decodedBodySize,initiatorType='script')=>({name:new URL(path,origin).href,transferSize,decodedBodySize,initiatorType});
 const totals=resourceTotals([entry('/_next/a.js?v=1',10,40),entry('/_next/b.css',8,20,'link'),entry('/image.webp',100,200,'img'),entry('/cached.js',0,50),entry('https://external.invalid/z.js',999,999)],origin);
 assert.deepEqual(totals,{js:{requests:2,transferBytes:10,decodedBytes:90},css:{requests:1,transferBytes:8,decodedBytes:20},image:{requests:1,transferBytes:100,decodedBytes:200}});
 assert.equal(median([null,3,1,2]),2);assert.equal(median([1,4]),2.5);assert.equal(median([null,NaN]),null);
});
