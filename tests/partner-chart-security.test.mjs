import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
import ts from 'typescript';
const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../app/lib/partner-result-chart.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(exports,name=>{if(name==='sharp')return sharp;if(name==='./partner-results')return {MAX_PARTNER_CHART_BYTES:2*1024*1024};throw Error(name)});
const sanitize=exports.sanitizePartnerChart;
test('real image decoder rejects spoofed PNG, SVG, oversized input and decompression dimensions',async()=>{
 for(const bad of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(2*1024*1024+1)])await assert.rejects(sanitize(bad.toString('base64')));
 const large=await sharp({create:{width:4100,height:4100,channels:3,background:'#fff'}}).png().toBuffer();
 await assert.rejects(sanitize(large.toString('base64')));
});
test('chart sanitization produces bounded JPEG and strips source metadata',async()=>{
 const original=await sharp({create:{width:2200,height:100,channels:3,background:'#fff'}}).withMetadata({orientation:1}).jpeg().toBuffer();
 assert.ok((await sharp(original).metadata()).exif);
 const out=await sanitize(original.toString('base64')),meta=await sharp(out).metadata();
 assert.equal(meta.format,'jpeg');assert.equal(meta.width,2000);assert.ok(meta.height<=2000);assert.equal(meta.exif,undefined);assert.equal(meta.icc,undefined);assert.equal(meta.xmp,undefined);assert.ok(out.length<=2*1024*1024);
});
