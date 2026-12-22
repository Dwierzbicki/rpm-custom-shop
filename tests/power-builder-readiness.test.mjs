import {assess} from '../scripts/power-builder-readiness.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const part={sku:'A',expectedName:'Part A'};
const product={sku:'A',name:'part  A',proposed_gross:'25.00',available:true,published:true};
test('counts distinct SKUs and reports conflicts in expected identity',()=>{
 const good=assess({a:part,b:part},[product]);
 assert.equal(good.checked,1);assert.equal(good.published,1);
 assert.deepEqual(good.identityReview,[]);
 assert.deepEqual(assess({a:part,b:{...part,expectedName:'Other'}},[product]).identityReview,['A']);
});
test('distinguishes missing, unavailable and incomplete products',()=>{
 const selected={a:part,b:{...part,sku:'B'},c:{...part,sku:'C'}};
 const result=assess(selected,[{...product,available:false,published:false,proposed_gross:null},{...product,sku:'B',missing:true}]);
 assert.deepEqual(result.missing,['B','C']);assert.deepEqual(result.unavailable,['A']);
 assert.deepEqual(result.priceReview,['A']);assert.deepEqual(result.descriptionReview,['A']);
 assert.equal(result.available,0);
});
