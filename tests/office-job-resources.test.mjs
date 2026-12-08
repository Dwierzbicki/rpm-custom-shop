import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import sharp from 'sharp';
import {readFileSync} from 'node:fs';
const compile=path=>ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const lib={};vm.runInNewContext(compile('../app/lib/office-job-resources.ts'),{exports:lib});
test('material and cost validation preserves decimal quantities and integer grosz',()=>{
 const material=lib.cleanResource('material',{title:'Kolanko 42,4 × 3,2',quantity:'2,5',unit:'m',status:'Do kupienia'});
 assert.equal(material.quantity,'2.5');assert.equal(material.unit,'m');
 assert.equal(lib.cleanResource('cost',{title:'Laser',amount:'199,99',category:'Usługa zewnętrzna'}).cents,19999);
 assert.throws(()=>lib.cleanResource('material',{title:'Rura',quantity:'0',status:'Dostępne'}));
 assert.throws(()=>lib.cleanResource('material',{title:'Rura',quantity:'1',status:'Inny'}));
 assert.throws(()=>lib.costCents('-1'));assert.throws(()=>lib.costCents('1.001'));
 assert.throws(()=>lib.resourceId('1 OR 1=1'));
});
const auth={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/lib/native-auth-security.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(auth,()=>crypto);
function setup({photoCount=0,bytes=0,jobExists=true,conflict=false}={}){
 const calls=[],exports={};
 const query=async(sql,params)=>{calls.push({sql,params});if(sql.startsWith('SELECT id FROM rpm_office_entries'))return {rowCount:jobExists?1:0,rows:[]};if(sql.includes('count(*) FILTER'))return {rows:[{count:photoCount,bytes}]};if(sql.startsWith('SELECT count(*)'))return {rows:[{count:0}]};if(sql.startsWith('INSERT INTO rpm_office_job_resources'))return {rowCount:1,rows:[{id:20}]};if(sql.startsWith('UPDATE rpm_office_job_resources')||sql.startsWith('DELETE FROM rpm_office_job_resources'))return {rowCount:conflict?0:1,rows:conflict?[]:[{id:20}]};return {rowCount:0,rows:[]}};
 vm.runInNewContext(compile('../app/api/admin/office/job-resources/route.ts'),{exports,URL,Buffer,Uint8Array,Response,require(name){if(name==='../../../../lib/native-auth-security')return auth;if(name==='next/server')return {NextResponse:{json:(data,{status,headers})=>({data,status,headers})}};if(name==='sharp')return sharp;if(name==='../../../../lib/db')return {getDbPool:()=>({connect:async()=>({query,release(){}}),query})};if(name==='../../../../lib/office-job-resources')return lib;throw Error(name)}});
 return {post:exports.POST,get:exports.GET,calls};
}
const req=(data,origin='https://rpmcustom.pl',type='application/json')=>new Request('https://rpmcustom.pl/api/admin/office/job-resources?job=35',{method:'POST',headers:{origin,host:'rpmcustom.pl','content-type':type},body:type==='application/json'?JSON.stringify(data):data});
test('materials are linked to a locked real job and cannot modify another job',async()=>{
 const a=setup(),r=await a.post(req({action:'add',kind:'material',data:{title:'Flansza',quantity:'2',status:'Do kupienia'}}));
 assert.equal(r.status,200);assert.ok(a.calls.some(x=>x.sql.includes("kind='job' FOR UPDATE")));
 const insert=a.calls.find(x=>x.sql.startsWith('INSERT INTO rpm_office_job_resources'));assert.equal(insert.params[0],35);assert.equal(insert.params[1],'material');
 const b=setup({conflict:true});assert.equal((await b.post(req({action:'material-status',id:20,status:'Dostępne',previous:'Zamówione'}))).status,409);
 assert.ok(b.calls.some(x=>x.sql.includes('id=$2 AND job_id=$3')));
});
test('cross-origin, invalid data and nonexistent jobs are rejected',async()=>{
 const a=setup();assert.equal((await a.post(req({action:'delete',id:20},'https://example.com'))).status,403);assert.equal(a.calls.length,0);
 const b=setup({jobExists:false});assert.equal((await b.post(req({action:'delete',id:20}))).status,404);assert.ok(!b.calls.some(x=>x.sql.startsWith('DELETE')));
});
test('photo upload re-encodes JPEG and enforces per-job and global storage limits',async()=>{
 const jpeg=await sharp({create:{width:1800,height:1000,channels:3,background:'#d02030'}}).jpeg().toBuffer();
 const a=setup();assert.equal((await a.post(req(jpeg,'https://rpmcustom.pl','image/jpeg'))).status,200);
 const insert=a.calls.find(x=>x.sql.startsWith('INSERT INTO rpm_office_job_resources'));const meta=await sharp(insert.params[1]).metadata();assert.equal(meta.width,1600);assert.equal(meta.format,'jpeg');assert.ok(insert.params[1].length<=lib.photoBytes);
 const b=setup({photoCount:lib.photoLimit});assert.equal((await b.post(req(jpeg,'https://rpmcustom.pl','image/jpeg'))).status,409);assert.ok(!b.calls.some(x=>x.sql.startsWith('INSERT')));
 const c=setup({bytes:lib.photoBudget});assert.equal((await c.post(req(jpeg,'https://rpmcustom.pl','image/jpeg'))).status,409);
});
test('resource list never returns image bytes and private photo query is scoped to the job',async()=>{
 const a=setup();const r=await a.get(new Request('https://rpmcustom.pl/api/admin/office/job-resources?job=35'));assert.equal(r.status,200);assert.equal(r.headers['Cache-Control'],'private, no-store');assert.ok(a.calls.at(-1).sql.includes('SELECT r.id,r.kind,r.data,r.created_at'));
 const b=setup();assert.equal((await b.get(new Request('https://rpmcustom.pl/api/admin/office/job-resources?job=35&photo=20'))).status,404);assert.ok(b.calls.at(-1).sql.includes('r.id=$1 AND r.job_id=$2'));
});
