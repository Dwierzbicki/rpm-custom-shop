import * as display from '../app/lib/fmic-display.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import * as nodeCrypto from 'node:crypto';
import ts from 'typescript';

function load(path, deps = {}, env = {}) {
  const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText;
  const exports = {};
  vm.runInNewContext(js, {
    exports, URL, crypto: webcrypto, TextEncoder, TextDecoder, process: {env},
    require(name) {
      assert.ok(Object.hasOwn(deps, name), name);
      return deps[name];
    },
  });
  return exports;
}

const NextResponse = Object.assign(Response, {
  next: () => new Response(null),
  json: Response.json,
  redirect: (url, status=307) => new Response(null, {status,headers:{Location:url.href}}),
});
const siteLock = load('app/lib/site-lock.ts');
const nativeSecurity=load('app/lib/native-auth-security.ts',{'node:crypto':nodeCrypto});
const readRoutes = [
  ['', '../../admin/fmic-preview/route', '../../../lib/fmic-catalog-access'],
  ['/suggest', '../../../admin/fmic-preview/suggest/route', '../../../../lib/fmic-catalog-access'],
  ['/product', '../../../admin/fmic-preview/product/route', '../../../../lib/fmic-catalog-access'],
];

test('catalog reads require pilot mode or an explicit public catalog opt-in', async () => {
  for (const [env, expected] of [
    [{}, 503],
    [{FMIC_PUBLIC_CATALOG_ENABLED: '0'}, 503],
    [{SITE_LOCK_ENABLED: '1'}, 200],
    [{SITE_LOCK_ENABLED:'1',SHOP_AVAILABILITY_ENABLED:'1'},503],
    [{SITE_LOCK_ENABLED:'1',SHOP_AVAILABILITY_ENABLED:'1',FMIC_PUBLIC_CATALOG_ENABLED:'1'},200],
    [{FMIC_PUBLIC_CATALOG_ENABLED: '1'}, 200],
    [{SITE_LOCK_ENABLED: '1', FMIC_PUBLIC_CATALOG_ENABLED: '1'}, 200],
  ]) {
    const access = load('app/lib/fmic-catalog-access.ts', {}, env);
    for (const [suffix, reader, flag] of readRoutes) {
      const GET = load('app/api/catalog/fmic' + suffix + '/route.ts', {
        'next/server': {NextResponse},
        [flag]: access,
        [reader]: {GET: () => Response.json({fixture: true})},
      }, env).GET;
      const response = await GET(new Request('https://example.test/api/catalog/fmic' + suffix));
      assert.equal(response.status, expected, JSON.stringify({env, suffix}));
      if (expected === 503) assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
      else assert.deepEqual(await response.json(), {fixture: true});
    }
  }
});

test('enabling the public catalog does not bypass the site or admin session checks', async () => {
  const credentials = {
    ADMIN_USERNAME: 'fixture-admin',
    ADMIN_PASSWORD: 'fixture-password',
    ADMIN_SESSION_SECRET: 'test-secret-for-local-fixtures-only',
  };
  const makeMiddleware = gate => load('middleware.ts', {
    'next/server': {NextResponse},
    './app/lib/site-lock': siteLock,
    './app/lib/shop-availability':{availabilityEnabled:()=>false},
    './app/lib/shop-availability-db':{},'./app/lib/shop-closed-page':{},
    './app/lib/native-auth-security':nativeSecurity,
    './app/lib/admin-session-security': {adminConfig:()=>credentials,adminCredentialKey:()=> 'fixture-key',ADMIN_COOKIE:'rpm_admin_session'},
    './app/lib/admin-session-db': {verifyAdminSession:async(token,key)=>token==='fixture-admin-token'&&key==='fixture-key'},
    './app/lib/motolab-access': {resolveMotoLabAccess:async token=>token==='fixture-customer-token'?{allowed:true,customerId:'fixture-customer',plan:'beta'}:{allowed:false,reason:'authentication-required'}},
  }, {...credentials, SITE_LOCK_ENABLED: gate, FMIC_PUBLIC_CATALOG_ENABLED: '1'}).middleware;
  function request(path, cookie, adminToken, method='GET', headers={}, customerToken) {
    const url = new URL(path, 'https://example.test');
    return {url: url.href, method, headers: new Headers(headers),
      nextUrl: url, cookies: new Map([...(cookie?[[siteLock.SITE_COOKIE,{value:cookie}]]:[]),...(adminToken?[['rpm_admin_session',{value:adminToken}]]:[]),...(customerToken?[[nativeSecurity.SESSION_COOKIE,{value:customerToken}]]:[])])};
  }
  const locked = makeMiddleware('1');
  const open = makeMiddleware('0');
  const privateResponse = (response,status,path) => {
    assert.equal(response.status,status,path);
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow',path);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store',path);
  };
  for (const path of ['/account','/account/orders','/login','/register','/forgot-password','/reset-password','/garage','/koszyk','/checkout','/site-access','/api/account','/api/auth/native']){
    privateResponse(await open(request(path)),200,path);
  }
  for(const path of ['/','/sklep','/accounting','/login-help','/robots.txt','/sitemap.xml','/konfigurator-kolektora']){
    const response=await open(request(path));
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('X-Robots-Tag'),null,path);
  }
  for(const path of ['/api/catalog','/api/catalog/fmic','/api/catalog/fmic/cart-quote','/api/settings']){
    const response=await open(request(path));
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow',path);
    assert.equal(response.headers.get('Cache-Control'),null,path);
  }
  privateResponse(await open(request('/admin/login')),200,'admin login');
  privateResponse(await open(request('/api/admin/login')),200,'admin login API');
  privateResponse(await open(request('/admin/login',undefined,'fixture-admin-token')),307,'authenticated login redirect');
  privateResponse(await open(request('/admin/office')),307,'unauthenticated admin redirect');
  privateResponse(await open(request('/api/admin/orders')),401,'unauthenticated admin API');
  privateResponse(await open(request('/admin/overview',undefined,'fixture-admin-token')),200,'authenticated admin page');
  const expires = String(Date.now() + 60000);
  const signature = await siteLock.signSiteSession(expires, credentials.ADMIN_SESSION_SECRET,
    credentials.ADMIN_USERNAME, credentials.ADMIN_PASSWORD);
  const cookie = expires + '.' + signature;
  for(const path of ['/power-guides','/cr-calculator','/itb-designer','/engine-hardware','/tube-cut-designer','/cam-studio']){
    for(const [middleware,siteCookie] of [[open,undefined],[locked,cookie]]){
      const guest=await middleware(request(path+'?project=1',siteCookie,'fixture-admin-token'));
      privateResponse(guest,303,path);
      const destination=new URL(guest.headers.get('Location'));
      assert.equal(destination.pathname,'/login');
      assert.equal(destination.searchParams.get('next'),path+'?project=1');
      privateResponse(await middleware(request(path,siteCookie,undefined,'GET',{},'fixture-customer-token')),200,path);
      privateResponse(await middleware(request(path,siteCookie,undefined,'GET',{},'revoked')),303,path);
    }
  }
  for(const path of ['/api/power-guides','/api/cr-reference-model','/api/motolab-dyno','/itb-designer/api/export','/api/catalog/fmic/build-discovery','/api/catalog/fmic/build-quote']){
    privateResponse(await open(request(path)),401,path);
    privateResponse(await locked(request(path,cookie)),401,path);
    privateResponse(await open(request(path,undefined,undefined,'GET',{},'fixture-customer-token')),200,path);
  }
  for(const [mw,siteCookie] of [[open,undefined],[locked,cookie]]){
    const response=await mw(request('/?power-guides=1&engine=m52',siteCookie));
    privateResponse(response,307,'legacy guide alias');
    assert.equal(new URL(response.headers.get('Location')).pathname,'/power-guides');
    assert.equal(new URL(response.headers.get('Location')).search,'?engine=m52');
    privateResponse(await mw(request('/api/catalog/fmic/build-quote',siteCookie,undefined,'POST')),401,'guest build quote');
    privateResponse(await mw(request('/api/catalog/fmic/build-quote',siteCookie,undefined,'POST',{},'fixture-customer-token')),200,'customer build quote');
    assert.equal((await mw(request('/api/catalog/fmic/cart-quote',siteCookie,undefined,'POST'))).status,200,'public cart quote');
  }
  for (const [suffix] of readRoutes) {
    const path = '/api/catalog/fmic' + suffix;
    assert.equal((await locked(request(path))).status, 401);
    const allowed = await locked(request(path, cookie));
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    assert.equal((await open(request(path))).status, 200);
  }
  assert.equal((await locked(request('/api/admin/products', cookie))).status, 401);
  assert.equal((await open(request('/api/admin/products'))).status, 401);
  for(const method of ['POST','PATCH','PUT','DELETE']){
    const path='/api/admin/products';
    assert.equal((await open(request(path,undefined,'fixture-admin-token',method))).status,403);
    assert.equal((await open(request(path,undefined,'fixture-admin-token',method,{origin:'https://evil.example'}))).status,403);
    assert.equal((await open(request(path,undefined,'fixture-admin-token',method,{origin:'https://example.test','sec-fetch-site':'cross-site'}))).status,403);
    assert.equal((await open(request(path,undefined,'fixture-admin-token',method,{origin:'https://example.test'}))).status,200);
    assert.equal((await open(request(path,undefined,undefined,method,{origin:'https://example.test'}))).status,401);
  }
  for(const path of ['/api/admin/customers','/api/admin/partner-jobs','/api/admin/partner-jobs/result','/api/admin/dyno-review']){
    assert.equal((await open(request(path,undefined,'revoked-token'))).status,401,path);
    assert.equal((await open(request(path,undefined,'fixture-admin-token'))).status,200,path);
    assert.equal((await locked(request(path,cookie))).status,401,path);
  }
});

test('manual product reads skip supplier SQL when FMIC is disabled and preserve enabled/admin behavior',async()=>{
 const routePath='app/api/admin/fmic-preview/product/route.ts';
 const manual={id:32,sku:'RPM-00032',name:'Kolektor',price:3500,stockStatus:'order',visible:true,category:'Kolektory'};
 const related={...manual,id:33,sku:'RPM-00033'};
 const hidden={...manual,id:34,sku:'RPM-00034',visible:false};
 for(const enabled of [false,true]){
  const queries=[];
  let poolReads=0;
  const GET=load(routePath,{
   'next/server':{NextResponse},
   '../../../../lib/fmic-display':display,
   '../../../../lib/fmic-image-ranking':{imageOrderSql:'sku',imagePrioritySql:'0'},
   '../../../../lib/fmic-catalog-access':{isFmicCatalogEnabled:()=>enabled},
   '../../../../lib/catalog-db':{getCatalog:async()=>[manual,related,hidden]},
   '../../../../category-routing':{manualCategoryPath:()=>['Kolektory']},
   '../../../../lib/fmic-technical':{},
   '../../../../lib/reviewed-product-specs':{},
   '../../../../lib/web-product-research':{},
   '../../../../lib/fmic-facets':{fmicProducerExpression:"''"},
   '../../../../lib/fmic-enrichment':{},
   '../../../../lib/db':{getDbPool:()=>{poolReads++;return {query:async(sql,args)=>{
    queries.push({sql,args});return {rows:args.length===2?[{sku:'SUPPLIER'}]:[]};
   }}}},
   '../../../../lib/storefront-variant-db':{},
   '../../../../lib/fmic-category-membership':{visibleCatalog:'true',primaryCategory:"ARRAY[]::text[]",categoryMembership:()=> 'true'}
  }).GET;
  const read=(sku,admin=false)=>GET(new Request('https://example.test/api/'+(admin?'admin/fmic-preview':'catalog/fmic')+'/product?'+new URLSearchParams({sku})));
  const response=await read(manual.sku);
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).related.map(p=>p.sku),enabled?['RPM-00033','SUPPLIER']:['RPM-00033']);
  assert.equal(poolReads,enabled?1:0);
  assert.equal(queries.length,enabled?1:0);
  if(enabled)assert.deepEqual(queries[0].args[1],3);
  queries.length=0;poolReads=0;
  for(const sku of ['UNKNOWN',hidden.sku]){
   const missing=await read(sku);
   assert.equal(missing.status,404);
   assert.match(missing.headers.get('Cache-Control'),/no-store/);
  }
  assert.equal(queries.length,enabled?2:0);
  assert.equal(poolReads,enabled?2:0);
  queries.length=0;poolReads=0;
  assert.equal((await read('UNKNOWN',true)).status,404);
  assert.equal(queries.length,1,'admin supplier access remains independent');
 }
});
