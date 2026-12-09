import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(new URL('../app/itb-designer/lib/'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {readZip,packagePath}=await load('import-zip.ts');
const {zipStored}=await load('zip.ts');
test('read actual stored 3MF package entries and reject corruption',async()=>{
 const blob=zipStored([{name:'3D/3dmodel.model',data:new TextEncoder().encode('<model/>')}]);
 const data=await blob.arrayBuffer();assert.equal(new TextDecoder().decode(await readZip(data).read('3D/3dmodel.model')),'<model/>');
 const bad=data.slice(0);new Uint8Array(bad)[30+'3D/3dmodel.model'.length]^=1;await assert.rejects(readZip(bad).read('3D/3dmodel.model'),/kontrolna/);
});
test('reject unsafe archive paths and non-ZIP input',()=>{for(const p of ['../foo','3D/../x','http://x','3D\\foo','3D/%2e%2e/x'])assert.throws(()=>packagePath(p));assert.equal(packagePath('/3D/Objects/a.model'),'3D/Objects/a.model');assert.equal(packagePath('a.model','3D/'),'3D/a.model');assert.throws(()=>readZip(new ArrayBuffer(4)))});
test('DEFLATE entry reads with size and CRC verification',async()=>{
 const name=new TextEncoder().encode('3D/3dmodel.model'),data=new TextEncoder().encode('hello model');const zip=await zipStored([{name:'3D/3dmodel.model',data}]).arrayBuffer();const b=new Uint8Array(zip),oldEnd=b.length-22,oldCentral=new DataView(zip).getUint32(oldEnd+16,true),packed=deflateRawSync(data),delta=packed.length-data.length;
 const out=new Uint8Array(b.length+delta);out.set(b.subarray(0,30+name.length));out.set(packed,30+name.length);out.set(b.subarray(oldCentral),oldCentral+delta);const d=new DataView(out.buffer),central=oldCentral+delta,end=oldEnd+delta;d.setUint16(8,8,true);d.setUint32(18,packed.length,true);d.setUint16(central+10,8,true);d.setUint32(central+20,packed.length,true);d.setUint32(end+16,central,true);
 assert.equal(new TextDecoder().decode(await readZip(out.buffer).read('3D/3dmodel.model')),'hello model');
});
