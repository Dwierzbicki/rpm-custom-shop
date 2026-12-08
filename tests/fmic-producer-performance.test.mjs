import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
function load(path,require=()=>{throw Error('unexpected import')}){
 const m={exports:{}};
 new Function('exports','module','require',ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m.exports,m,require);
 return m.exports;
}
test('only brands outside the inference dictionary use explicit metadata pushdown',()=>{
 const {explicitProducerFilter}=load('app/lib/fmic-facets.ts');
 assert.equal(explicitProducerFilter('RPM Custom'),true);
 assert.equal(explicitProducerFilter('Pulsar'),false);
 assert.equal(explicitProducerFilter('HEL'),false);
 assert.equal(explicitProducerFilter('FMIC.Pro'),false);
 assert.equal(explicitProducerFilter(''),false);
});
test('single facet cache key ignores own selection, multi-facet keeps cross-filter state',()=>{
 const {listingCacheKeys}=load('app/lib/fmic-search-performance.ts',()=>({searchTokens:()=>[]}));
 const base={path:[],q:'',stock:'all',sort:null,page:1,min:null,max:null,selected:['']};
 const a=listingCacheKeys(base),b=listingCacheKeys({...base,selected:['RPM Custom']});
 assert.equal(a.facets,b.facets);assert.notEqual(a.count,b.count);assert.notEqual(a.items,b.items);
 assert.notEqual(listingCacheKeys({...base,selected:['','']}).facets,listingCacheKeys({...base,selected:['Pulsar','']}).facets);
});

test('search cache bounds distinct in-flight loads without rejecting hits or identical requests',async()=>{
 const {createSearchCache}=load('app/lib/fmic-search-performance.ts',()=>({searchTokens:()=>[]}));
 const cache=createSearchCache({maxPending:2});
 await cache.get('cached',10000,async()=>42);
 let releaseA,releaseB,loads=0;
 const a=cache.get('a',10000,()=>{loads++;return new Promise(r=>{releaseA=r})});
 const b=cache.get('b',10000,()=>{loads++;return new Promise(r=>{releaseB=r})});
 const shared=cache.get('a',10000,async()=>{throw Error('duplicate loader')});
 await assert.rejects(cache.get('c',10000,async()=>{throw Error('unexpected loader')}),{code:'RPM_CATALOG_BUSY'});
 assert.equal(await cache.get('cached',10000,async()=>{throw Error('unexpected cache miss')}),42);
 assert.equal(loads,2);
 releaseA('a');assert.equal(await a,'a');assert.equal(await shared,'a');
 assert.equal(await cache.get('c',10000,async()=>3),3);
 releaseB('b');await b;
});
test('cache invalidation never frees slots for physically running work; rejected loads recover',async()=>{
 const {createSearchCache}=load('app/lib/fmic-search-performance.ts',()=>({searchTokens:()=>[]}));
 const cache=createSearchCache({maxPending:1});
 let finish;
 const old=cache.get('same',10000,()=>new Promise(r=>{finish=r}));
 await Promise.resolve();
 cache.clear();
 await assert.rejects(cache.get('same',10000,async()=>2),{code:'RPM_CATALOG_BUSY'});
 finish(1);assert.equal(await old,1);
 await assert.rejects(cache.get('same',10000,async()=>{throw Error('fixture')}),/fixture/);
 assert.equal(await cache.get('same',10000,async()=>2),2);
 assert.equal(await cache.get('same',10000,async()=>3),2);
});
