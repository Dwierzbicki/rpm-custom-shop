import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('RPM estimate never silently falls back to OE; conflicts are excluded',()=>{
 const s=read('app/admin/engine-hardware/HardwareCostResearch.tsx');
 assert.ok(s.includes("const source=mode==='oe'?(oe?.priceGross!=null?'oe':'missing'):a?.costGrosz!=null?'actual':aftermarket?.status==='crossref'?'aftermarket':candidate&&industrial?'industrial':'missing'"));
 assert.ok(s.includes("source==='aftermarket'?aftermarket.priceGross/aftermarket.pack/1.23"));
 const q=read('app/engine-hardware/m54-aftermarket-quotes.ts');
 const data=JSON.parse(q.slice(q.indexOf('>={')+2,q.lastIndexOf(';')));
 assert.equal(data['11211720633'].status,'conflict');
 assert.equal(data['11121740065'].pack,1);
 assert.equal(data['07119963200'].pack,100);
 for(const v of Object.values(data)){assert.ok(v.priceGross>0&&v.pack>0);assert.match(v.url,/^https:\/\//);assert.match(v.evidence,/^https:\/\//)}
});
