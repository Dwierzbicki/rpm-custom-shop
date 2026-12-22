import test from 'node:test';
import assert from 'node:assert/strict';
import {readDrafts,publicationIssue,packLimits,chunkSize} from '../app/lib/description-pack.ts';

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

test('large browser packs keep request limits and detect duplicates across chunks',()=>{
 const rows=Array.from({length:5000},(_,i)=>({...row,sku:'S'+i}));
 for(const n of packLimits){
   const file=JSON.stringify({drafts:rows.slice(0,n)});
   const parsed=readDrafts(file,true);
   assert.equal(parsed.length,n);
   for(let i=0;i<n;i+=chunkSize)assert.deepEqual(parse(...parsed.slice(i,i+chunkSize)),parsed.slice(i,i+chunkSize));
 }
 assert.throws(()=>readDrafts(JSON.stringify({drafts:[...rows,row]}),true));
 rows[4999]=rows[0];
 assert.throws(()=>readDrafts(JSON.stringify({drafts:rows}),true),/Powtórzone/);
});
test('publish checks variant colour and explicit measurements',()=>{
 const d={...row,name:'Czarne przewody 12 mm',description:'Czarna osłona przewodu. Przed zakupem sprawdź wymiar 12 mm i typ przyłączy.'};
 assert.equal(publicationIssue(d),'');
 assert.match(publicationIssue({...d,description:d.description.replace('12','14')}),/14mm/);
 assert.match(publicationIssue({...d,description:d.description.replace('Czarna','Czerwona')}),/kolor/);
 assert.ok(publicationIssue(row));
});
