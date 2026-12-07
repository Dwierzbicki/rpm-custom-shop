import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const exports={};
new Function('exports','require',ts.transpileModule(source('app/lib/native-auth-security.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,()=>crypto);
const a=exports;
test('native account password policy and normalized mailbox',()=>{
 assert.equal(a.normalizeEmail(' Example@Example.test '),'example@example.test');
 for(const e of ['', 'a@b','a\n@b.test',null])assert.equal(a.normalizeEmail(e),null);
 for(const p of ['short','123456789012345','a'.repeat(15),'x'.repeat(257)])assert.ok(a.passwordIssue(p,'test@example.test'));
 assert.equal(a.passwordIssue('A long garage phrase 2026','test@example.test'),null);
});
test('scrypt salted hashes, wrong password and nonexistent user use real verification',async()=>{
 const p='A long garage phrase 2026',one=await a.hashPassword(p),two=await a.hashPassword(p);
 assert.notEqual(one,two);assert.match(one,/^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{128}$/);
 assert.equal(await a.verifyPassword(p,one),true);assert.equal(await a.verifyPassword('wrong password',one),false);assert.equal(await a.verifyPassword(p,null),false);
});
test('opaque token shape and digest, no raw token persistence',()=>{
 const t=a.newToken();assert.equal(a.validToken(t),true);assert.equal(a.validToken(t+'.'),false);assert.match(a.tokenHash(t),/^[a-f0-9]{64}$/);assert.notEqual(t,a.newToken());
});
test('legacy Google endpoints disabled, no provider-based account access',()=>{
 for(const p of ['app/api/auth/google/route.ts','app/api/auth/google/callback/route.ts'])assert.match(source(p),/status:410/);
 assert.doesNotMatch(source('app/api/auth/me/route.ts'),/customerFromCookie/);
 assert.match(source('app/lib/native-customer-db.ts'),/DELETE FROM rpm_native_sessions WHERE customer_id/);
 assert.match(source('app/lib/native-customer-db.ts'),/FOR UPDATE/);
});
