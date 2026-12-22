import test from 'node:test';
import assert from 'node:assert/strict';
const load=path=>import('../'+path);
const {readRecent,viewed}=await load('app/lib/recent-parts.ts');
const {scheduledFeedDateValid:valid}=await load('app/lib/fmic-sync-policy.ts');
test('disabled by default and malformed data cannot activate history',()=>{
 for(const bad of [null,'','{','{}','[null]','[{"sku":1}]','[{"sku":" ","name":"abc"}]'])assert.equal(readRecent(bad),null);
});
test('four most recent unique SKUs, no prices or stale availability',()=>{
 let parts=[];
 for(const sku of ['a','b','c','d','e','b'])parts=viewed(parts,{sku,name:'Part '+sku,price:45,available:true});
 assert.deepEqual(readRecent(JSON.stringify(parts)),['b','e','d','c'].map(sku=>({sku,name:'Part '+sku})));
});
test('scheduled import requires a recent valid HTTP date and cannot roll back',()=>{
 const now=Date.UTC(2026,11,22,12);
 const date=m=>new Date(now+m*60000).toUTCString();
 for(const bad of [null,'bad',date(-2881),date(6),new Date(now).toISOString()])assert.equal(valid(bad,null,now),false);
 assert.equal(valid(date(-10),date(-9),now),false);
 assert.equal(valid(date(-2880),null,now),true);
 assert.equal(valid(date(0),date(0),now),true);
 assert.equal(valid(date(0),date(-30),now),true);
});
