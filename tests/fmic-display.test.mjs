import test from 'node:test';
import assert from 'node:assert/strict';
import {displayListing,displayRow,storefrontName,shouldShowHelChart} from '../app/lib/fmic-display.ts';
const suffix=' przewody hamulcowe HEL teflonowe w stalowym oplocie';
const name='Renault 19 1.9D 1989-1985 czarne'+suffix;
test('39 HEL codes omit only the backwards range, without overwriting supplier data',()=>{
 for(const id of ['068','069','070'])for(const code of 'B CTR FTR G N NTR P PI R RTR TR W Y'.split(' ')){
  const sku='REN-4-'+id+'-'+code;
  const variant=Object.freeze({sku,name,price:'503',available:true});
  const result=displayListing({...variant,variants:[variant]});
  assert.equal(result.name,'Renault 19 1.9D czarne'+suffix);
  assert.deepEqual(result.variants[0],{...variant,name:result.name});
  assert.equal(variant.name,name);
  assert.equal(displayRow({...variant,manual_id:3}).name,name);
  const updated=name.replace('1989-1985','1990-1992');
  assert.equal(storefrontName(sku,updated),updated);
 }
 assert.equal(storefrontName('REN-4-071-B',name),name);
});
test('Cometic retains dimensions and side without assigning a different chassis',()=>{
 for(let i=0;i<4;i++){
  const sku='COM-C457'+i+'-027';
  const raw='USZCZELKA GŁOWICY COMETIC '+(i<2?'96':'100')+'MM .027 inch MLS, NISSAN SKYLINE R34 GT-R VR38DETT V6 '+(i%2?'RHS':'LHS');
  assert.equal(storefrontName(sku,raw),raw.replace('SKYLINE R34 GT-R ',''));
  assert.equal(storefrontName('OTHER',raw),raw);
 }
});
test('colour guide applies only to missing HEL brake hose images',()=>{
 assert.ok(shouldShowHelChart(name,null));
 assert.ok(!shouldShowHelChart(name,'https://fmic.pl/real.jpg'));
 assert.ok(!shouldShowHelChart('HEL przewód sprzęgła'));
 assert.ok(!shouldShowHelChart('Kolektor turbo 2JZ GE — RPM Custom'));
});
