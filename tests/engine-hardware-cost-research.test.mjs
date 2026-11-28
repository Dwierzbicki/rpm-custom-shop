import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('M54 research snapshot has 78 OEM records and traceable positive price data',()=>{
 const source=read('app/engine-hardware/m54-purchase-quotes.ts');
 const parse=name=>{const start=source.indexOf('=',source.indexOf('export const '+name))+1;const end=source.indexOf(';',start);return JSON.parse(source.slice(start,end).trim())};
 const oe=parse('oeQuotes'), industrial=parse('industrialQuotes');
 assert.equal(Object.keys(oe).length,78);
 assert.equal(Object.values(oe).filter(r=>r.priceGross!==null).length,65);
 for(const [id,r] of Object.entries(oe)){
  assert.match(id,/^\d{11}$/);
  assert.match(r.url,/^https:\/\//);
  if(r.priceGross!==null){assert.ok(r.priceGross>0);assert.ok(r.pack>=1);}
 }
 assert.equal(Object.keys(industrial).length,16);
 for(const [id,r] of Object.entries(industrial)){assert.ok(id in oe);assert.ok(r.priceGross>0&&r.pack>=1);assert.match(r.url,/^https:\/\//);}
});
test('benchmark packages and unresolved overlap excluded from package budget',()=>{
 const source=read('app/admin/engine-hardware/HardwareCostResearch.tsx');
 assert.ok(source.includes("first=unitNet===null||pack===null||excludedOems.has(p.oem)||(source==='industrial'&&industrial.match==='benchmark')"));
 assert.ok(read('app/engine-hardware/purchase-research-profiles.ts').includes("excludedOems:new Set(['07119905739'])"));
});
