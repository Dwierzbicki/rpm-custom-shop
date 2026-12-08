import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {feedImportIssue,feedAge,feedSizeIssue,FMIC_MAX_FEED_BYTES}=await load('app/lib/fmic-sync-policy.ts');
const {assessFmicMargin}=await load('app/lib/fmic-commercial.ts');
test('valid full feed and normal catalogue churn allowed; partial feed or stock collapse rejected',()=>{
 const before={total:133742,available:133469};
 assert.equal(feedImportIssue(before,{total:134000,available:132000}),null);
 assert.ok(feedImportIssue(before,{total:1000,available:900}));
 assert.ok(feedImportIssue(before,{total:133742,available:100}));
 assert.ok(feedImportIssue(before,{total:0,available:0}));
 assert.ok(feedImportIssue(before,{total:10,available:11}));
 assert.equal(feedImportIssue({total:0,available:0},{total:10,available:9}),null);
});
test('freshness requires a verified successful import',()=>{
 const now=Date.parse('2026-12-07T10:00:00Z');
 assert.equal(feedAge(null,now),'unknown');assert.equal(feedAge('invalid',now),'unknown');
 assert.equal(feedAge('2026-12-06T10:00:00Z',now),'fresh');assert.equal(feedAge('2026-12-04T10:00:00Z',now),'stale');
});
test('actual net margin, VAT, break-even and target price remain independent of catalogue discount',()=>{
 assert.deepEqual(assessFmicMargin(1230,23,700,100,20),{saleNet:1000,contributionNet:200,marginPercent:20,breakEvenGross:984,targetGross:1230});
 assert.equal(assessFmicMargin(100,23,100,0,15).contributionNet<0,true);
 assert.equal(assessFmicMargin(100,23,0,0,15),null);assert.equal(assessFmicMargin(100,23,50,0,100),null);
});

test('remote XML streaming bounds and complete-length checks reject truncation before commit',()=>{assert.equal(feedSizeIssue(100,100,true),null);assert.equal(feedSizeIssue(100,null,true),null);assert.ok(feedSizeIssue(100,200,true));assert.ok(feedSizeIssue(101,100));assert.ok(feedSizeIssue(0,FMIC_MAX_FEED_BYTES+1));assert.ok(feedSizeIssue(FMIC_MAX_FEED_BYTES+1,null));assert.ok(feedSizeIssue(0,null,true));assert.ok(feedSizeIssue(0,NaN));assert.ok(feedSizeIssue(0,0));});
