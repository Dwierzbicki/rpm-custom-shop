import test from 'node:test';
import assert from 'node:assert/strict';
import {compareCatalog} from '../scripts/fmic-preview.cjs';
const catalog=[{sku:'A',proposed_gross:'100.00',available:true},{sku:'B',proposed_gross:'11.00',available:false},{sku:'C',proposed_gross:'80.00',available:true}];
const item=(sku,price='90.00',availability='in stock')=>({sku,availability,proposed_gross:price});
test('preview distinguishes price, availability, missing and new products',()=>{
 const preview=compareCatalog(catalog);
 preview.accept(item('A','90.00','out of stock'));
 preview.accept(item('B'));
 preview.accept(item('D'));
 assert.deepEqual(preview.summary(),{before:{total:3,available:2},after:{total:3,available:2},changes:{added:1,increased:1,decreased:1,becameAvailable:1,becameUnavailable:1},missing:1,missingAvailable:1});
 assert.equal(catalog[0].available,true);
});
test('preview rejects duplicate SKU, bad price and unknown availability',()=>{
 const preview=compareCatalog([]);
 preview.accept(item('A','8.40'));
 preview.accept(item('SMALL','0.48'));
 for(const invalid of [item('A'),item('B','0.00'),item('C','8.401'),item('D','90.00','unknown'),item('')])assert.throws(()=>preview.accept(invalid));
});
