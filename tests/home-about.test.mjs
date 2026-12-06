import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('homepage Turbo Familia section describes the partnership and links to the team',()=>{
 const home=read('app/components/storefront/HomeSections.tsx');
 const about=home.match(/<section className="rpm-hp-about"[^>]*>[\s\S]*?<\/section>/)?.[0];
 assert.ok(about);
 assert.match(about,/aria-labelledby="turbo-familia-title"/);
 assert.match(about,/<h2 id="turbo-familia-title">/);
 assert.match(about,/href="https:\/\/www\.facebook\.com\/TurboFamiliaCrew\?locale=pl_PL" target="_blank" rel="noopener noreferrer"/);
 assert.match(about,/STROJENIE\. HAMOWNIA\. ELEKTRONIKA\./);
 assert.match(about,/TUNING\. DYNO\. WIRING\./);
 assert.match(about,/KONTAKT NA FACEBOOKU/);
 assert.match(about,/CONTACT ON FACEBOOK/);
 assert.match(home,/id="rpm-motolab"/);
 assert.match(home,/id="rpm-custom-home"/);
 assert.doesNotMatch(about,/onOpenGarage/);
});
test('cascade panel has neutral border while category underline animation remains',()=>{
 const css=read('app/styles/header-motorsport.css');
 const panel=css.match(/\.rpm-header-v2 \.rpm-cascade-groups,\.rpm-header-v2 \.rpm-cascade-leaves\{([^}]+)\}/)?.[1];
 assert.ok(panel);
 assert.doesNotMatch(panel,/border-top:2px solid #f12748/);
 assert.match(panel,/border:1px solid #3b414c/);
 assert.match(css,/transform:scaleX\(0\)/);
 assert.match(css,/transform:scaleX\(1\)/);
});
