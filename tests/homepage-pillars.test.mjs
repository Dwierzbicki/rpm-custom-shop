import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const home=readFileSync(new URL('../app/components/storefront/HomeSections.tsx',import.meta.url),'utf8');
test('homepage keeps a clean hero and no duplicate navigation tiles',()=>{
 assert.doesNotMatch(home,/className="hero-buttons"/);
 assert.doesNotMatch(home,/className="rpm-home-pillars"/);
 assert.ok(home.indexOf('<BrandCarousel lang={lang}/>')<home.indexOf('id="rpm-motolab"'));
 assert.ok(home.indexOf('id="rpm-motolab"')<home.indexOf('id="rpm-home-manifolds"'));
 assert.ok(home.indexOf('id="rpm-home-manifolds"')<home.indexOf('className="rpm-home-merch'));
});
test('own product section only uses live RPM inventory and retains the configurator fallback',()=>{
 assert.match(home,/isRetiredDemoProductId\(product.id\)/);
 assert.match(home,/product.brand.trim\(\).toLowerCase\(\)!=='rpm custom'/);
 assert.match(home,/manifolds.length>0/);
 assert.match(home,/src="\/manifold-workshop.webp"/);
 assert.match(home,/href="\/konfigurator-kolektora"/);
 assert.match(home,/p.price>0/);
});

test('partnership cards keep stable DOM identity across language changes',()=>{
 assert.match(home,/className="rpm-about-pillar" key=\{id\}/);
 assert.doesNotMatch(home,/className="rpm-about-pillar" key=\{title\}/);
 const carousel=readFileSync(new URL('../app/components/storefront/BrandCarousel.tsx',import.meta.url),'utf8');
 assert.match(carousel,/const BrandLogo=memo/);
 assert.match(carousel,/ref=\{imageRef\}/);
 assert.match(carousel,/loading="lazy"/);
});
