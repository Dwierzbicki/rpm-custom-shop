import assert from 'node:assert/strict';
const origin=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const fetchPath=async p=>{const r=await fetch(new URL(p,origin),{redirect:'manual'});return {r,body:await r.text()}};
const home=await fetchPath('/');assert.equal(home.r.status,200);assert.match(home.body,/name="robots"[^>]*content="noindex, nofollow"/i);
const robots=await fetchPath('/robots.txt');assert.equal(robots.r.status,200);assert.match(robots.body,/Disallow: \//);assert.doesNotMatch(robots.body,/Sitemap:/i);
const sitemap=await fetchPath('/sitemap.xml');assert.equal(sitemap.r.status,200);assert.doesNotMatch(sitemap.body,/<loc>/i);
for(const p of ['/koszyk','/garage','/sklep','/sklep/uklad-wydechowy']){
 const result=await fetchPath(p);assert.equal(result.r.status,200,p);assert.match(result.body,/name="robots"[^>]*content="noindex, nofollow"/i,p);
}
for(const p of ['/koszyk','/garage','/account','/login','/register','/forgot-password','/site-access','/admin/login','/admin/overview','/api/account','/api/admin/orders']){
 const result=await fetchPath(p);
 assert.match(result.r.headers.get('x-robots-tag')??'',/noindex/i,p);
 assert.match(result.r.headers.get('cache-control')??'',/no-store/i,p);
}
for(const p of ['/','/sklep','/robots.txt','/sitemap.xml']){
 const result=await fetchPath(p);
 assert.equal(result.r.headers.get('x-robots-tag'),null,p);
}
const invalid=await fetchPath('/sklep/nieistniejaca-kategoria-qa');assert.equal(invalid.r.status,404);
console.log('PASS SEO HTTP: default noindex, empty sitemap, category metadata and invalid category');


// Machine endpoints must not be indexed even when the site gate is disabled.
for(const p of ['/api/health','/api/catalog','/api/catalog/fmic','/api/catalog/fmic/suggest?q=E46','/api/settings','/api/account']){
 const result=await fetchPath(p);
 assert.match(result.r.headers.get('x-robots-tag')??'',/noindex/i,p);
}
console.log('PASS SEO HTTP: public and private APIs carry noindex without a site gate');


const info=await fetchPath('/informacje');assert.equal(info.r.status,200);
for(const id of ['zamowienia','dostawa','zwroty','wzor-odstapienia','regulamin-konta','dane-osobowe','cookies','kontakt'])assert.match(info.body,new RegExp('id="'+id+'"'),id);
for(const id of ['regulamin-konta','dane-osobowe','cookies'])assert.ok(info.body.includes('href="/informacje#'+id+'"'),id);
assert.match(info.body,/Sam wybór faktury na firmę nie wyłącza/);
assert.match(info.body,/nie znosi prawa do reklamacji/);
assert.match(info.body,/niewiążącego zgłoszenia/);
console.log('PASS customer information and legal footer links');
