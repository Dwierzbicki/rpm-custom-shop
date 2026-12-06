import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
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
});
const siteLock = load('app/lib/site-lock.ts');
const readRoutes = [
  ['', '../../../lib/fmic-catalog-http', 'listingResponse'],
  ['/suggest', '../../../../lib/fmic-catalog-http', 'suggestionsResponse'],
  ['/product', '../../../../lib/fmic-catalog-http', 'productResponse'],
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
    const http = load('app/lib/fmic-catalog-http.ts', {
      'next/server': {NextResponse},
      './fmic-catalog-access': access,
      './fmic-catalog-listing': {readFmicListing: (params,audience) => ({q:params.get('q'),audience,categories:[]})},
      './fmic-catalog-suggestions': {readFmicSuggestions: (params,audience) => ({q:params.get('q'),audience})},
      './fmic-catalog-product': {readFmicProduct: (sku,audience) => ({sku,audience})},
    }, env);
    for (const [suffix, serverModule, handler] of readRoutes) {
      const GET = load('app/api/catalog/fmic' + suffix + '/route.ts', {[serverModule]:{[handler]:http[handler]}}, env).GET;
      const response = await GET(new Request('https://example.test/rewritten' + suffix + '?q=sample&sku=AB'));
      assert.equal(response.status, expected, JSON.stringify({env, suffix}));
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
      if(expected===200){
        assert.deepEqual(await response.json(),suffix==='/product'
          ?{sku:'AB',audience:'storefront'}
          :{q:'sample',audience:'storefront',...(suffix===''?{categories:[]}: {})});
      }
    }
  }
});

test('preview routes explicitly select supplier scope without relying on the request pathname',async()=>{
 for(const [suffix,serverModule,handler] of readRoutes){
  const GET=load('app/api/admin/fmic-preview'+suffix+'/route.ts',{
   [serverModule]:{[handler]:(params,audience)=>Response.json({audience,sku:params.get('sku')})},
  }).GET;
  const response=await GET(new Request('https://example.test/api/catalog/fmic'+suffix+'?sku=AB'));
  assert.deepEqual(await response.json(),{audience:'preview',sku:'AB'});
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
  }, {...credentials, SITE_LOCK_ENABLED: gate, FMIC_PUBLIC_CATALOG_ENABLED: '1'}).middleware;
  function request(path, cookie) {
    const url = new URL(path, 'https://example.test');
    return {url: url.href, method: 'GET', headers: new Headers(),
      nextUrl: url, cookies: new Map(cookie ? [[siteLock.SITE_COOKIE, {value: cookie}]] : [])};
  }
  const locked = makeMiddleware('1');
  const open = makeMiddleware('0');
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
});
