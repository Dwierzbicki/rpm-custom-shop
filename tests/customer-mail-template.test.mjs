import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const template=load('app/lib/customer-mail-template.ts');
const token='a'.repeat(43),url='https://rpmcustom.pl/login#setup='+token;
test('all four production email variants use identical secure link and meaningful plain text',()=>{
 for(const kind of ['register','reset'])for(const lang of ['pl','en']){
  const m=template.customerMailTemplate(kind,lang,token);
  assert.ok(m.html.includes('lang="'+lang+'"'));assert.ok(m.html.includes('href="'+url+'"'));assert.ok(m.text.includes(url));assert.ok(m.html.includes('30'));assert.ok(m.text.includes('30'));
  assert.ok(m.html.includes('https://rpmcustom.pl/optimized/logo.webp'));assert.doesNotMatch(m.html,/<script|<form|<input/i);
 }
 assert.notEqual(template.customerMailTemplate('register','pl',token).subject,template.customerMailTemplate('reset','pl',token).subject);
 assert.throws(()=>template.customerMailTemplate('register','pl','"><script>'));
});
test('preview never includes an activation token or working setup link',()=>{
 for(const lang of ['pl','en'])for(const kind of ['register','reset']){
  const m=template.customerMailTemplate(kind,lang,null);
  assert.ok(m.html.includes('#preview-only'));assert.ok(!m.html.includes('#setup='));assert.ok(!m.text.includes('#setup='));
 }
});
test('live email builder and registration endpoint use branded template and language',()=>{
 const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(source('app/lib/customer-mail.ts'),/customerMailTemplate\(kind,language,token,LINK_MINUTES\)/);
 assert.match(source('app/api/auth/native/route.ts'),/sendCustomerLink\(email,token,b.purpose/);
 assert.match(source('app/admin/emails/CustomerMailPreviews.tsx'),/sandbox=""/);
});

test('all six transactional notice variants contain no activation token or expiry copy',()=>{for(const kind of ['welcome','password_changed','login_notice'])for(const lang of ['pl','en']){const m=template.customerMailTemplate(kind,lang,null);assert.ok(m.html.includes('https://rpmcustom.pl/account'));assert.ok(!m.html.includes('#setup='));assert.ok(!m.text.includes('#setup='));assert.doesNotMatch(m.text,/Ważność linku|Link validity/);assert.throws(()=>template.customerMailTemplate(kind,lang,token))}});
