import test from 'node:test';
import assert from 'node:assert/strict';
import {readItbTransfer} from '../app/cam-studio/itb-transfer.mjs';
test('invalid transfer identifiers are rejected before browser storage access',async()=>{await assert.rejects(readItbTransfer('bad'),/identyfikator/);});

test('CAM reads only current, valid, bounded ITB transfers and closes database on rejection',async()=>{
 const id='12345678-1234-4123-8123-123456789abc';
 const valid={id,version:1,createdAt:Date.now(),blob:new Blob(['fixture STL']),name:'fixture.stl'};
 const original=globalThis.indexedDB;
 let record,closed=0;
 globalThis.indexedDB={open(name,version){
  assert.equal(name,'rpm-cam-transfer');assert.equal(version,1);
  const req={result:{transaction(store,mode){
   assert.equal(store,'models');assert.equal(mode,'readonly');
   return {objectStore:()=>({get(key){assert.equal(key,'latest');const request={result:record};queueMicrotask(()=>request.onsuccess());return request}})};
  },close(){closed++}}};
  queueMicrotask(()=>req.onsuccess());return req;
 }};
 try{
  for(const patch of [{id:'different'},{version:2},{createdAt:NaN},{createdAt:'123'},{createdAt:Date.now()+60000},{createdAt:Date.now()-3600001},{blob:new Blob([])},{blob:new Blob([new Uint8Array(30*1024*1024+1)])},{name:' '}]){record={...valid,...patch};await assert.rejects(readItbTransfer(id),/wygasł/)}
  record=valid;const file=await readItbTransfer(id);assert.equal(file.name,'fixture.stl');assert.equal(file.type,'model/stl');assert.equal(await file.text(),'fixture STL');assert.equal(closed,10);
 }finally{if(original===undefined)delete globalThis.indexedDB;else globalThis.indexedDB=original}
});
