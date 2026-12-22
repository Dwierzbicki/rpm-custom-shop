import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('manifold category reuses the bounded product image and keeps the local fallback',()=>{
 const source=readFileSync(new URL('../app/components/storefront/HomeSections.tsx',import.meta.url),'utf8');
 const expr=source.match(/const manifoldThumbnail=([^;]+);/)?.[1];
 assert.ok(expr);
 const resolve=new Function('manifolds','return '+expr);
 const base='https://res.cloudinary.com/if1bnaya/image/upload/';
 const image='v123/rpm-custom/products/item.png';
 const small=base+'f_auto,q_auto,c_limit,w_640/'+image;
 const thumb=url=>resolve([{images:[url]}]);
 const productSource=readFileSync(new URL('../app/components/storefront/ProductImage.tsx',import.meta.url),'utf8');
 const productExpr=productSource.match(/const optimized=([^;]+);/)?.[1];
 assert.ok(productExpr);
 const productUrl=new Function('src','return '+productExpr);
 assert.equal(thumb(base+image),small);
 for(const original of [base+image,base+'v987/folder/subdir/name.webp?version=1']){
  assert.equal(thumb(original),productUrl(original),'category and product must share the same browser cache key');
 }
 assert.equal(resolve([{images:[]}]),undefined);
 assert.equal(resolve([{}, {images:[base+image]}]),undefined);
 for(const url of [small,base+'variants/a.png','/category-photos/exhaust.webp',base.replace('if1bnaya','another')+image])assert.equal(thumb(url),url);
 assert.equal(resolve([]),undefined);
 assert.ok(source.includes("manifoldThumbnail||'/category-photos/exhaust.webp'"));
});
