import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const policy=load('app/lib/shop-availability.ts');
const closed=load('app/lib/shop-closed-page.ts');
test('strict settings and exact storefront boundaries',()=>{
 for(const a of [null,{},[],{shopEnabled:'false',configuratorEnabled:true},{shopEnabled:true,configuratorEnabled:1},{shopEnabled:true,configuratorEnabled:true,extra:true}])assert.equal(policy.validShopAvailability(a),false);
 for(const shopEnabled of [true,false])for(const configuratorEnabled of [true,false])assert.equal(policy.validShopAvailability({shopEnabled,configuratorEnabled}),true);
 for(const path of ['/','/sklep','/sklep/test','/produkt/test/RPM-00032','/koszyk','/checkout','/api/orders','/api/catalog/fmic/cart-quote','/api/account/motolab/checkout'])assert.equal(policy.isStorefrontPath(path),true,path);
 for(const path of ['/api/admin/orders','/admin','/autopomoc/api/orders','/api/b2b-agent','/sklep-fake','/api/orders-other','/_next/data/xyz'])assert.equal(policy.isStorefrontPath(path),false,path);
 assert.equal(policy.isStorefrontAsset('/_next/static/main.js','GET'),true);
 assert.equal(policy.isStorefrontAsset('/_next/static/main.js','POST'),false);
 assert.equal(policy.isStorefrontAsset('/_next/data/secret','GET'),false);
});
test('settings default to store closed, configuration open; errors and malformed data fail closed',async()=>{
 for(const [result,expected] of [
  [{rows:[]},{shopEnabled:false,configuratorEnabled:true}],
  [{rows:[{data:{shopEnabled:true,configuratorEnabled:false}}]},{shopEnabled:true,configuratorEnabled:false}],
  [{rows:[{data:{shopEnabled:'true',configuratorEnabled:true}}]},{shopEnabled:false,configuratorEnabled:false}],
  [Object.assign(Error('missing'),{code:'42P01'}),{shopEnabled:false,configuratorEnabled:true}],
  [Error('db unavailable'),{shopEnabled:false,configuratorEnabled:false}]
 ]){
  const db=load('app/lib/shop-availability-db.ts',{'./db':{getDbPool:()=>({query:async()=>{if(result instanceof Error)throw result;return result}})},'./shop-availability':policy});
  assert.deepEqual(await db.publicShopAvailability(),expected);
 }
});
test('closed storefront never displays login or checkout and provides configurable CTA',async()=>{
 const r=closed.closedShopResponse(true,'GET',true);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'private, no-store');assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 const html=await r.text();assert.match(html,/SKLEP W TRAKCIE BUDOWY/);assert.match(html,/href="\/konfigurator"/);assert.doesNotMatch(html,/<form|name="password"/);
 assert.doesNotMatch(await closed.closedShopResponse(false).text(),/href="\/konfigurator"/);
 assert.match(await closed.closedShopResponse(false,'GET',false,true,true).text(),/href="\/sklep"/);
 assert.equal(await closed.closedShopResponse(true,'HEAD',true).text(),'');
 assert.equal(closed.closedShopApi().status,503);
});
