import assert from 'node:assert/strict';
const origin=process.env.RPM_BASE_URL??'http://127.0.0.1:3002';
const request=(path,init)=>fetch(new URL(path,origin),{redirect:'manual',...init});
const health=await request('/api/health');assert.equal(health.status,200);assert.deepEqual(await health.json(),{status:'ok'});
const robots=await request('/robots.txt');assert.equal(robots.status,200);const txt=await robots.text();assert.match(txt,/Disallow: \//);assert.doesNotMatch(txt,/Sitemap:/i);
const sitemap=await request('/sitemap.xml');assert.equal(sitemap.status,200);assert.doesNotMatch(await sitemap.text(),/<loc>/i);
for(const p of ['/api/catalog','/api/catalog/fmic','/api/admin/system-health','/api/admin/orders','/api/admin/order-notifications','/api/admin/customer-security','/api/admin/customers','/api/admin/customer-notifications','/api/admin/partner-jobs','/api/admin/partner-jobs/result?id=1&chart=1','/api/admin/dyno-review','/api/settings'])assert.equal((await request(p)).status,401,p);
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
