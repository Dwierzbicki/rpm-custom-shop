import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const home=readFileSync(new URL('../app/components/storefront/HomeSections.tsx',import.meta.url),'utf8');
test('homepage promotes three distinct RPM pillars before featured catalogue products',()=>{
 assert.ok(home.indexOf('className="rpm-home-pillars"')<home.indexOf('id="rpm-motolab"'));
 assert.ok(home.indexOf('id="rpm-motolab"')<home.indexOf('id="rpm-home-manifolds"'));
 assert.ok(home.indexOf('id="rpm-home-manifolds"')<home.indexOf('className="rpm-home-merch'));
 assert.match(home,/href="#rpm-home-manifolds"/);
 assert.match(home,/href="#rpm-motolab"/);
});
test('own product section only uses live RPM inventory and retains the configurator fallback',()=>{
 assert.match(home,/isRetiredDemoProductId\(product.id\)/);
 assert.match(home,/product.brand.trim\(\).toLowerCase\(\)!=='rpm custom'/);
 assert.match(home,/manifolds.length>0/);
 assert.match(home,/src="\/manifold-workshop.webp"/);
 assert.match(home,/href="\/konfigurator-kolektora"/);
 assert.match(home,/p.price>0/);
});

test('homepage landmark and partnership cards keep stable DOM identity across language changes',()=>{
 assert.match(home,/aria-labelledby="rpm-home-pillars-title"/);
 assert.match(home,/id="rpm-home-pillars-title"/);
 assert.match(home,/className="rpm-about-pillar" key=\{id\}/);
 assert.doesNotMatch(home,/className="rpm-about-pillar" key=\{title\}/);
 const carousel=readFileSync(new URL('../app/components/storefront/BrandCarousel.tsx',import.meta.url),'utf8');
 assert.match(carousel,/const BrandLogo=memo/);
 assert.match(carousel,/ref=\{imageRef\}/);
 assert.match(carousel,/loading="lazy"/);
});
