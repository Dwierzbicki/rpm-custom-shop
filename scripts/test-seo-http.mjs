import assert from 'node:assert/strict';
const origin=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const fetchPath=async p=>{const r=await fetch(new URL(p,origin),{redirect:'manual'});return {r,body:await r.text()}};
const home=await fetchPath('/');assert.equal(home.r.status,200);assert.match(home.body,/name="robots"[^>]*content="noindex, nofollow"/i);
const robots=await fetchPath('/robots.txt');assert.equal(robots.r.status,200);assert.match(robots.body,/Disallow: \//);assert.doesNotMatch(robots.body,/Sitemap:/i);
const sitemap=await fetchPath('/sitemap.xml');assert.equal(sitemap.r.status,200);assert.doesNotMatch(sitemap.body,/<loc>/i);
for(const p of ['/koszyk','/garage','/sklep','/sklep/uklad-wydechowy']){
 const result=await fetchPath(p);assert.equal(result.r.status,200,p);assert.match(result.body,/name="robots"[^>]*content="noindex, nofollow"/i,p);
}
const invalid=await fetchPath('/sklep/nieistniejaca-kategoria-qa');assert.equal(invalid.r.status,404);
console.log('PASS SEO HTTP: default noindex, empty sitemap, category metadata and invalid category');
