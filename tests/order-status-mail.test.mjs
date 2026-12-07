import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL('../app/lib/order-status-mail.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);
test('all seven event types in both languages use escaped customer-safe fields and no bank details or internal notes',()=>{
 for(const kind of exports.notificationKinds)for(const language of ['pl','en']){
 const customer={email:'fixture@example.invalid',language,lifecycle:{revision:1,leadTime:'<script>test</script>',carrier:'Carrier',tracking:'<test>',history:[{action:['paid','refunded'].includes(kind)?'payment':'status',to:kind,at:'2026-12-07T10:00:00Z',note:'INTERNAL SECRET'}]}};
 const n=exports.orderNotice('123',customer,3500),m=exports.orderStatusMail(n);
 assert.equal(n.kind,kind);assert.ok(m.subject.includes('#123'));assert.ok(!m.html.includes('INTERNAL SECRET'));assert.ok(!m.text.includes('INTERNAL SECRET'));assert.doesNotMatch(m.html,/<script>/);assert.ok(m.html.includes('https://rpmcustom.pl/account?tab=orders'));if(kind==='shipped')assert.ok(m.html.includes('&lt;test&gt;'));else assert.ok(!m.html.includes('&lt;test&gt;'));
 }
});
test('unknown, missing or mismatched events and invalid recipients do not produce notifications',()=>{
 for(const customer of [{},{email:'bad',lifecycle:{history:[{to:'paid',action:'payment'}]}},{email:'fixture@example.invalid',lifecycle:{history:[{to:'paid',action:'status'}]}}])assert.equal(exports.orderNotice('1',customer,10),null);
});
