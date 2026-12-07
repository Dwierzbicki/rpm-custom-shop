import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const source=readFileSync(new URL('../app/lib/customer-auth.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function load(env){const exports={};new Function('exports','require','process',compiled)(exports,name=>{assert.equal(name,'node:crypto');return crypto},{env});return exports}
const strong='x'.repeat(48);
const payload=JSON.stringify({id:'1',exp:Date.now()+60000});
const signedWith=secret=>Buffer.from(payload).toString('base64url')+'.'+createHmac('sha256',secret).update(payload).digest('hex');
test('customer cookie rejects forged tokens if the secret is missing or too short',()=>{
 for(const secret of ['', 'short']){const a=load({CUSTOMER_SESSION_SECRET:secret});assert.equal(a.customerFromCookie(signedWith(secret)),null);assert.throws(()=>a.encodeSigned(payload))}
});
test('customer session rejects appended token segments, wrong signatures and expired cookies',()=>{
 const a=load({CUSTOMER_SESSION_SECRET:strong});
 const good=a.encodeSigned(payload);
 assert.deepEqual(a.customerFromCookie(good),{id:'1'});
 assert.equal(a.customerFromCookie(good+'.extra'),null);
 assert.equal(a.customerFromCookie(signedWith('y'.repeat(48))),null);
 assert.equal(a.customerFromCookie(a.encodeSigned(JSON.stringify({id:'1',exp:Date.now()-1}))),null);
 assert.equal(a.customerFromCookie('x'.repeat(8193)),null);
});
