import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import sharp from 'sharp';
import ts from 'typescript';
const load=(path,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const img=load('app/lib/product-image-upload.ts',{sharp});
test('bounded multipart rejects streamed overflow and forged length',async()=>{
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(64));c.enqueue(new Uint8Array(1));c.close()}});
 const r=new Request('https://rpmcustom.pl/api/admin/upload',{method:'POST',body:stream,duplex:'half',headers:{'Content-Type':'multipart/form-data; boundary=fixture'}});
 assert.equal(await img.boundedMultipart(r,64),null);
 assert.equal(await img.boundedMultipart(new Request('https://rpmcustom.pl',{method:'POST',body:'x',headers:{'Content-Length':'65'}}),64),null);
 const form=new FormData();form.set('file',new Blob(['abc'],{type:'image/png'}),'fixture.png');
 const parsed=await img.boundedMultipart(new Request('https://rpmcustom.pl',{method:'POST',body:form}));assert.equal(await parsed.get('file').text(),'abc');
});
test('image decode rejects forged signature, svg and preserves PNG alpha while stripping metadata',async()=>{
 assert.equal(await img.sanitizeProductImage(Buffer.from([255,216,255,1,2,3])),null);
 assert.equal(await img.sanitizeProductImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),null);
 const source=await sharp({create:{width:2600,height:20,channels:4,background:{r:200,g:40,b:70,alpha:.5}}}).png().withMetadata({orientation:1}).toBuffer();
 const safe=await img.sanitizeProductImage(source);assert.ok(safe);assert.equal(safe.mime,'image/png');const m=await sharp(safe.bytes).metadata();assert.equal(m.width,2400);assert.equal(m.hasAlpha,true);assert.equal(m.exif,undefined);assert.equal(m.icc,undefined);
 const large=await sharp({create:{width:5000,height:5000,channels:3,background:'#fff'}}).png().toBuffer();assert.equal(await img.sanitizeProductImage(large),null);
});
test('actual upload handler refuses untrusted, oversized and invalid images without Cloudinary calls',async()=>{
 const auth=load('app/lib/native-auth-security.ts',{'node:crypto':crypto});const route=load('app/api/admin/upload/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'node:crypto':crypto,'../../../lib/native-auth-security':auth,'../../../lib/product-image-upload':img});
 const prev={...process.env},oldFetch=globalThis.fetch;let calls=0;
 try{process.env.CLOUDINARY_CLOUD_NAME='fixture';process.env.CLOUDINARY_API_KEY='fixture';process.env.CLOUDINARY_API_SECRET='fixture';globalThis.fetch=async()=>{calls++;throw Error('must not call')};
 const form=new FormData();form.set('file',new Blob(['not image']),'fixture.png');
 const post=(body,headers={})=>route.POST(new Request('https://rpmcustom.pl/api/admin/upload',{method:'POST',body,headers:{origin:'https://rpmcustom.pl',...headers}}));
 assert.equal((await post(form,{origin:'https://evil.example'})).status,403);
 assert.equal((await post(form,{'Content-Length':String(img.MAX_PRODUCT_MULTIPART_BYTES+1)})).status,413);
 assert.equal((await post(form)).status,415);assert.equal(calls,0);
 }finally{globalThis.fetch=oldFetch;for(const k of Object.keys(process.env))if(!(k in prev))delete process.env[k];Object.assign(process.env,prev)}
});

test('homepage image upload uses the same sanitization and signs the dedicated folder; product upload remains unchanged',async()=>{
 const auth=load('app/lib/native-auth-security.ts',{'node:crypto':crypto});const route=load('app/api/admin/upload/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'node:crypto':crypto,'../../../lib/native-auth-security':auth,'../../../lib/product-image-upload':img});
 const prev={...process.env},oldFetch=globalThis.fetch;const folders=[];
 try{
  process.env.CLOUDINARY_CLOUD_NAME='fixture';process.env.CLOUDINARY_API_KEY='fixture';process.env.CLOUDINARY_API_SECRET='fixture-secret';
  globalThis.fetch=async (url,options)=>{
   assert.equal(url,'https://api.cloudinary.com/v1_1/fixture/image/upload');assert.equal(options.method,'POST');
   const body=options.body,folder=body.get('folder');folders.push(folder);
   assert.equal(body.get('signature'),crypto.createHash('sha1').update('folder='+folder+'&timestamp='+body.get('timestamp')+'fixture-secret').digest('hex'));
   const file=body.get('file');const m=await sharp(Buffer.from(await file.arrayBuffer())).metadata();assert.equal(m.format,'png');assert.equal(m.exif,undefined);
   return Response.json({secure_url:'https://res.cloudinary.com/fixture/image/upload/v1/'+folder+'/fixture.png'});
  };
  const bytes=await sharp({create:{width:64,height:32,channels:3,background:'#345678'}}).png().withMetadata().toBuffer();
  const post=path=>{const form=new FormData();form.set('file',new Blob([bytes],{type:'image/png'}),'fixture.png');return route.POST(new Request('https://rpmcustom.pl/api/admin/upload'+path,{method:'POST',body:form,headers:{origin:'https://rpmcustom.pl'}}))};
  const home=await post('?scope=homepage');assert.equal(home.status,200);assert.match((await home.json()).url,/rpm-custom\/homepage/);
  const product=await post('');assert.equal(product.status,200);assert.match((await product.json()).url,/rpm-custom\/products/);
  assert.deepEqual(folders,['rpm-custom/homepage','rpm-custom/products']);
 }finally{globalThis.fetch=oldFetch;for(const k of Object.keys(process.env))if(!(k in prev))delete process.env[k];Object.assign(process.env,prev)}
});
