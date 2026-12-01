import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('shared admin typography is scoped to the admin shell and login',()=>{
 const css=read('app/styles/admin-workspace.css').split('/* Unified RPM back-office UI.')[1];
 assert.ok(css);
 assert.match(css,/\.rpm-admin-shell,\.rpm-login-page\{\s*--bo-font:/);
 assert.match(css,/font-family:var\(--bo-font\)/);
 assert.match(css,/--bo-radius:14px;--bo-control-radius:10px/);
 assert.doesNotMatch(css,/(?:^|\n)\s*(?:body|:root|html)\s*\{/);
 assert.match(read('app/admin/layout.tsx'),/import '\.\.\/styles\/admin-workspace\.css'/);
});
test('Office uses shared tokens while mobile controls stay at 16px',()=>{
 const office=read('app/admin/office/office.module.css');
 assert.match(office,/font-family:var\(--bo-font,system-ui,sans-serif\)/);
 assert.match(office,/--office-radius:var\(--bo-radius,14px\)/);
 assert.match(office,/@media\(max-width:700px\)\{[^]*font-size:16px/);
});
