import test from 'node:test';
import assert from 'node:assert/strict';
import {readDrafts} from '../app/lib/description-pack.ts';

const row={sku:'HEL-01',name:'Przewód – czarny',version:'a'.repeat(64),description:'Opis techniczny.'};
const parse=(...drafts)=>readDrafts(JSON.stringify({drafts}));

test('pack preserves identity and Polish text, trims description only',()=>{
  assert.deepEqual(parse({...row,description:'  Opis techniczny.\n'}),[row]);
  assert.equal(parse(...Array.from({length:100},(_,i)=>({...row,sku:String(i)}))).length,100);
});
test('reject malformed or oversized data and raw export',()=>{
  for(const raw of ['{','null','{"products":[]}','{"drafts":[]}', 'ą'.repeat(1000001)])
    assert.throws(()=>readDrafts(raw));
  assert.throws(()=>parse(...Array.from({length:101},(_,i)=>({...row,sku:String(i)}))));
});
test('reject duplicate SKU and invalid identity before saving any draft',()=>{
  assert.throws(()=>parse(row,row),/Powtórzone/);
  for(const bad of [{version:'xyz'},{name:null},{sku:' HEL-01'},{sku:123},{name:'\0'},{description:'\ud800'}])
    assert.throws(()=>parse({...row,...bad}));
});
test('reject publication flag, other extra fields, markup or empty descriptions',()=>{
  for(const bad of [{published:true},{price:1},{brand:'other'},{description:' '},{description:'<img>'},{description:'A'.repeat(10001)}])
    assert.throws(()=>parse({...row,...bad}));
});
