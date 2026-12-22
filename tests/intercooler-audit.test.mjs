import test from 'node:test';
import assert from 'node:assert/strict';
import {intercoolerPeer,intercoolerGroups,listingCategoryMembership,alternateSourcePaths} from '../app/lib/fmic-category-membership.ts';
import {intercoolerSpec} from '../app/lib/intercooler-spec.ts';
import {fmicSearchFacets} from '../app/lib/fmic-facets.ts';
const intake=['Układ dolotowy','Intercooler'],cooling=['Układ chłodzenia','Intercoolery'];
test('Both branches include the matching leaf only, in both directions',()=>{
 for(const [a,b] of [['',''],...intercoolerGroups]){
  const left=a?[...intake,a]:intake,right=b?[...cooling,b]:cooling;
  for(const [path,other] of [[left,right],[right,left]]){
   assert.deepEqual(intercoolerPeer(path),other);
   assert.deepEqual(alternateSourcePaths(path),[other]);
   const sql=listingCategoryMembership('$1',path);
   assert.ok(sql.includes('$1')&&sql.includes(other.at(-1)));
   assert.ok(fmicSearchFacets(path).some(f=>f.key==='core_dimensions'));
  }
 }
 for(const invalid of [[],[cooling[0]],[...cooling,'Other'],[intake[0],cooling[1]]])assert.equal(intercoolerPeer(invalid),null);
});
test('Dimensions and inlet/outlet are separate attributes',()=>{
 for(const port of [63,76])assert.deepEqual(intercoolerSpec('PSR Intercooler 600x300x76mm '+port+'mm Wlot & Wylot'),{dimensions:'600×300×76 mm',ports:String(port)});
 assert.equal(intercoolerSpec('Intercooler 600 × 300 × 100 mm Wlot i Wylot 76 mm').ports,'76');
 assert.equal(intercoolerSpec('Intercooler 600x300x76mm').ports,null);
 assert.equal(intercoolerSpec('Intercooler Ford 2011+'),null);
 assert.equal(intercoolerSpec('Box 600x300x76mm'),null);
});
