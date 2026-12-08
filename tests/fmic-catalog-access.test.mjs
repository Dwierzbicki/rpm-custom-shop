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
  redirect: (url) => new Response(null, {status:307,headers:{Location:url.href}}),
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
    './app/lib/native-auth-security':nativeSecurity,
    './app/lib/admin-session-security': {adminConfig:()=>credentials,adminCredentialKey:()=> 'fixture-key',ADMIN_COOKIE:'rpm_admin_session'},
    './app/lib/admin-session-db': {verifyAdminSession:async(token,key)=>token==='fixture-admin-token'&&key==='fixture-key'},
  }, {...credentials, SITE_LOCK_ENABLED: gate, FMIC_PUBLIC_CATALOG_ENABLED: '1'}).middleware;
  function request(path, cookie, adminToken, method='GET', headers={}) {
    const url = new URL(path, 'https://example.test');
    return {url: url.href, method, headers: new Headers(headers),
      nextUrl: url, cookies: new Map([...(cookie?[[siteLock.SITE_COOKIE,{value:cookie}]]:[]),...(adminToken?[['rpm_admin_session',{value:adminToken}]]:[])])};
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
  for(const path of ['/','/sklep','/accounting','/login-help','/api/catalog','/robots.txt','/sitemap.xml','/konfigurator-kolektora']){
    const response=await open(request(path));
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('X-Robots-Tag'),null,path);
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
