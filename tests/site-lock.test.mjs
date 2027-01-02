import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/site-lock.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {isRoadAssistance,isAdminPath,authorizedBasic,isPublicSocialArtwork,isPublicManifoldPage,isPublicManifoldInquiry,safeReturnPath}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const basic=(s)=>'Basic '+Buffer.from(s).toString('base64');
test('site gate rejects missing, malformed and incorrect credentials',async()=>{
 for(const header of [null,'Bearer abc','Basic !!!',basic('user:wrong'),basic('other:pass')])assert.equal(await authorizedBasic(header,'user','pass'),false);
 assert.equal(await authorizedBasic(basic('user:pass'),'user','pass'),true);
});
test('only exact road service prefix is excluded',()=>{
 assert.equal(isRoadAssistance('/autopomoc'),true);assert.equal(isRoadAssistance('/autopomoc/api/orders'),true);assert.equal(isRoadAssistance('/autopomoc-other'),false);assert.equal(isRoadAssistance('/api/catalog'),false);
});
test('admin paths retain their own authentication',()=>{
 for(const path of ['/admin','/admin/login','/api/admin','/api/admin/orders','/admin-homepage-preview'])assert.equal(isAdminPath(path),true);
 for(const path of ['/','/sklep','/api/catalog','/admin-other','/admin-homepage-preview-other'])assert.equal(isAdminPath(path),false);
});

test('only exact branded assets can be requested without a storefront session',()=>{for(const path of ['/optimized/social-card.jpg','/optimized/logo.webp']){for(const method of ['GET','HEAD'])assert.equal(isPublicSocialArtwork(path,method),true);assert.equal(isPublicSocialArtwork(path,'POST'),false);assert.equal(isPublicSocialArtwork(path+'/other','GET'),false);}for(const path of ['/','/sklep','/produkt/x/RPM-00032','/api/catalog','/admin','/optimized/icon.png','/optimized/social-card.jpg/'])assert.equal(isPublicSocialArtwork(path,'GET'),false)});

test('public configurator allows only GET and HEAD of the exact landing and robots paths',()=>{
 for(const method of ['GET','HEAD']){
  assert.equal(isPublicManifoldPage('/konfigurator-kolektora',method),true);
  assert.equal(isPublicManifoldPage('/konfigurator',method),true);
  assert.equal(isPublicManifoldPage('/robots.txt',method),true);
  for(const path of ['/konfigurator-kolektora/cart','/admin/products/manifolds','/api/admin/products','/api/catalog','/koszyk','/_next/static/chunk.js'])assert.equal(isPublicManifoldPage(path,method),false);
 }
 assert.equal(isPublicManifoldPage('/konfigurator-kolektora','POST'),false);
});

test('workshop artwork is public only at its exact read-only paths',()=>{
 for(const path of ['/manifold-workshop.webp','/manifold-workshop-social.jpg','/manifold-workshop-upper.webp','/manifold-workshop-lower.webp','/manifold-workshop-thumb.webp','/manifold-workshop-upper-thumb.webp','/manifold-workshop-lower-thumb.webp']){
  assert.equal(isPublicSocialArtwork(path,'GET'),true);
  assert.equal(isPublicSocialArtwork(path,'HEAD'),true);
  assert.equal(isPublicSocialArtwork(path,'POST'),false);
  assert.equal(isPublicSocialArtwork(path+'/other','GET'),false);
 }
});

test('site gate return paths remain local after URL normalization',()=>{
 for(const value of ['//example.invalid','/a/..//example.invalid','/a/%2e%2e//example.invalid','/a/../site-access','/\\example.invalid','https://example.invalid','/a\n/b'])assert.equal(safeReturnPath(value),'/',value);
 assert.equal(safeReturnPath('/sklep?q=turbo'),'/sklep?q=turbo');
 assert.equal(safeReturnPath('/a/../koszyk?x=1'),'/koszyk?x=1');
});

test('new artwork and inquiry are explicitly scoped',()=>{assert.equal(isPublicManifoldInquiry('/api/manifold-inquiries','POST'),true);for(const method of ['GET','PATCH','DELETE','HEAD'])assert.equal(isPublicManifoldInquiry('/api/manifold-inquiries',method),false);assert.equal(isPublicManifoldInquiry('/api/admin/manifold-inquiries','POST'),false);assert.equal(isPublicSocialArtwork('/manifold-configurator/t4t.webp','GET'),true);assert.equal(isPublicSocialArtwork('/manifold-configurator/t25t.webp','GET'),true);assert.equal(isPublicSocialArtwork('/manifold-configurator/client.js','GET'),true);assert.equal(isPublicSocialArtwork('/manifold-configurator/private.json','GET'),false);assert.equal(isPublicSocialArtwork('/manifold-configurator/client.js','POST'),false)});
