import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';

// Exercise the route against the real query builders, with no server or network.
const source=path=>readFileSync(new URL('../app/'+path,import.meta.url),'utf8');
const lib=async file=>import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source('lib/'+file+'.ts'))).toString('base64'));
const sqlLibs=await Promise.all(['listing-variants','fmic-category-membership','fmic-image-ranking','fmic-facets','fmic-display'].map(lib));
const code=stripTypeScriptTypes(source('api/admin/fmic-preview/route.ts').replace(/^import .*$/gm,'')).replace(/^export /gm,'');
function fixture(empty=false){
 const queries=[];
 const deps=Object.assign({},...sqlLibs,{
  createHash,NextResponse:{json:r=>r},recordOperation(){},catalogTemporaryFailure:()=>false,
  resolveCategoryPath:path=>path==='/sklep'?[]:['Silnik'],manualCategoryPath:()=>['Silnik'],
  getCatalog:async()=>[{id:3,name:'Own',brand:'RPM Custom',sku:'OWN',price:80,stockStatus:'available'}],
  brandSearchNames:()=>[],searchPatterns:()=>[],searchConditions:()=>'TRUE',matchesSearch:()=>true,
  listingCacheKeys:()=>({count:'total',items:'rows',facets:'options',categories:'cats'}),
  cachedSearch:(_key,_ttl,load)=>load(),compareOptions:()=>0,
  catalogQuery:async(sql,args=[])=>{
   if(sql.startsWith('SELECT to_regclass'))return {rows:[{present:true,ready:true}]};
   if(sql.startsWith('SELECT EXISTS'))return {rows:[{enabled:true}]};
   queries.push({sql,args});
   if(sql.includes('page_rows AS'))return {rows:empty?[]:[{sku:'ABC',name:'Part',listing_total:30}]};
   if(sql.includes(' AS total FROM catalog'))return {rows:[{total:30}]};
   if(sql.includes('memberships.path AS path'))return {rows:[{path:['Silnik'],count:9}]};
   return {rows:[{facet:'producer',value:'RPM Custom',count:1}]};
  }
 });
 const get=new Function(...Object.keys(deps),code+'\nreturn GET')(...Object.values(deps));
 return {queries,request:q=>get(new Request('https://example.test/api/catalog/fmic?'+q))};
}
test('cards count representatives once before pagination, preserving stock, sort and manual rows',async()=>{
 const {queries,request}=fixture();
 const result=await request('part=cards&stock=available&sort=priceDesc&page=2');
 assert.equal(queries.length,1);
 assert.match(queries[0].sql,/count\(\*\) OVER\(\)::int AS listing_total FROM representatives ORDER BY proposed_gross DESC/);
 assert.equal(queries[0].args[2],'available');
 assert.deepEqual(queries[0].args.slice(-2),[24,24]);
 assert.equal(result.filtersPending,true);
 assert.equal(result.total,30);
 assert.deepEqual(result.items,[{sku:'ABC',name:'Part'}]);
});
test('late filters never re-read cards, retain own category counts',async()=>{
 const {queries,request}=fixture();
 const result=await request('part=filters');
 assert.equal(queries.length,2);
 assert.ok(queries.every(q=>!q.sql.includes('page_rows AS')));
 assert.equal(result.categories[0].count,10);
 assert.equal(result.facets[0].options[0].value,'RPM Custom');
 assert.ok(!('items' in result));
});
test('empty out-of-range page recovers total, existing clients and search keep full responses',async()=>{
 const {request}=fixture(true);
 assert.equal((await request('part=cards&page=40')).total,30);
 assert.equal((await request('part=cards')).total,0);
 for(const q of ['','part=cards&q=abc','part=filters&category=/sklep/silnik']){
  const d=await request(q);
  assert.ok(d.items&&d.facets&&d.categories&&!d.filtersPending);
 }
});
