import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const exports={},queries=[];
const db={query:async(sql,args)=>{queries.push({sql,args});return {rows:[]}}};
new Function('exports','require','process',ts.transpileModule(source('app/lib/customer-security-events.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>name==='node:crypto'?crypto:{getDbPool:()=>db},{env:{CUSTOMER_AUDIT_SECRET:'x'.repeat(48)}});
test('security logs use keyed fingerprints, fixed reasons and no raw credentials',async()=>{
 const email='person@example.test',ip='192.0.2.1',req=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':ip},method:'POST',body:'secret-password'});
 await exports.recordSecurityEvent(req,'login','invalid_credentials',email);
 const insert=queries.find(q=>q.sql.includes('INSERT INTO'));
 assert.deepEqual(insert.args.slice(0,3),['login','invalid_credentials','failed']);
 assert.equal(insert.args[3].length,24);assert.equal(insert.args[4].length,24);
 assert.ok(!JSON.stringify(queries).includes(email));assert.ok(!JSON.stringify(queries).includes(ip));assert.ok(!JSON.stringify(queries).includes('secret-password'));
 assert.notEqual(exports.eventFingerprint(email,'x'.repeat(48),'mailbox'),exports.eventFingerprint(email,'y'.repeat(48),'mailbox'));
 assert.equal(exports.eventFingerprint(email,'short','mailbox'),'');
});
test('audit classifications and invalid event types',()=>{
 assert.equal(exports.eventOutcome('accepted'),'success');assert.equal(exports.eventOutcome('rate_limit'),'blocked');assert.equal(exports.eventOutcome('mail_failed'),'failed');assert.equal(exports.eventAction('token123'),'unknown');
});
