import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOffers,compareOffers} from '../app/lib/fmic-price-monitor.ts';

test('exact variant, repeated shops, missing SKU and signed cents',()=>{
 const offers=parseOffers('A-1;first;95,01\r\nA-1;second;94.99\nA-1;third;95\nA1;fourth;100');
 const product={sku:'A-1',source_price:'99.00',proposed_gross:'95.00',available:false};
 const result=compareOffers(offers,[product]);
 assert.deepEqual(result.map(r=>r.delta),[-1,1,0,null]);
 assert.equal(result[0].product.available,false);
 assert.equal(result[3].product,undefined);
});
test('reject invalid amounts and missing fields',()=>{
 for(const bad of ['',';a;1','x;;1','x;a;0','x;a;-1','x;a;1e3','x;a;1,001','x;a;10;pln'])
  assert.throws(()=>parseOffers(bad));
});
test('compare at most 500 offers without silently cutting input',()=>{
 const batch='X;shop;1.50\n'.repeat(500);
 assert.equal(parseOffers(batch).length,500);
 assert.throws(()=>parseOffers(batch+'X;shop;1'));
});
