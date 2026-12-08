import assert from 'node:assert/strict';
const origin=process.env.RPM_BASE_URL??'http://127.0.0.1:3002';
const target=new URL(origin);
assert.ok(target.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(target.hostname)&&!target.username&&!target.password&&target.pathname==='/'&&!target.search&&!target.hash,'Locked store acceptance requires an isolated loopback server');
const request=(path,init)=>fetch(new URL(path,target),{...init,redirect:'manual',signal:AbortSignal.timeout(15000)});
function assertPrivate(response,label){
 assert.match(response.headers.get('x-robots-tag')??'',/noindex/i,label+' noindex');
 assert.match(response.headers.get('cache-control')??'',/no-store/i,label+' no-store');
}
for(const method of ['GET','HEAD']){
 const response=await request('/api/health',{method});
 assert.equal(response.status,200,method+' health');
 assertPrivate(response,method+' health');
 if(method==='HEAD')assert.equal(await response.text(),'');
 else assert.deepEqual(await response.json(),{status:'ok'});
}
for(const cookie of ['rpm_site_session=invalid','rpm_site_session=9999999999999.'+'0'.repeat(64)]){
 const response=await request('/api/catalog',{headers:{cookie}});
 assert.equal(response.status,401,'invalid site session must not grant access');
 assertPrivate(response,'invalid session');
}
for(const path of ['/api/orders','/api/account','/api/admin/orders']){
 const response=await request(path,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
 assert.equal(response.status,401,path+' must reject anonymous writes before handler');
 assertPrivate(response,path);
}
console.log('PASS isolated liveness, invalid site sessions and anonymous write boundaries');
const health=await request('/api/health');assert.equal(health.status,200);assert.deepEqual(await health.json(),{status:'ok'});
const robots=await request('/robots.txt');assert.equal(robots.status,200);const txt=await robots.text();assert.match(txt,/Disallow: \//);assert.doesNotMatch(txt,/Sitemap:/i);
const sitemap=await request('/sitemap.xml');assert.equal(sitemap.status,200);assert.doesNotMatch(await sitemap.text(),/<loc>/i);
for(const p of ['/api/catalog','/api/catalog/fmic','/api/admin/system-health','/api/admin/orders','/api/admin/order-notifications','/api/admin/customer-security','/api/admin/customers','/api/admin/customer-notifications','/api/admin/partner-jobs','/api/admin/partner-jobs/result?id=1&chart=1','/api/admin/dyno-review','/api/settings']){const response=await request(p);assert.equal(response.status,401,p);assertPrivate(response,p);}
for(const p of ['/sklep','/koszyk','/garage','/admin/overview','/produkt/fixture/RPM-00032']){
 const response=await request(p);assert.ok([302,303,307,308].includes(response.status),p+' '+response.status);assert.match(response.headers.get('location')??'',/\/site-access/);assert.match(response.headers.get('x-robots-tag')??'',/noindex/i);
}
const home=await request('/');assert.match(home.headers.get('x-robots-tag')??'',/noindex/i);assert.equal(home.status,200);
console.log('PASS locked store: HTTP access/SEO checks including private partner evidence with indexing flag deliberately enabled');

const quote=await request('/konfigurator-kolektora?format=quote');
assert.ok([200,503].includes(quote.status),'quote HTTP status '+quote.status);
assert.match(quote.headers.get('content-type')??'',/application\/json/i);
assert.match(quote.headers.get('x-robots-tag')??'',/noindex/i);
assert.match(quote.headers.get('cache-control')??'',/no-store/i);
console.log('PASS public configurator quote is nonindexable even when catalog unavailable');
