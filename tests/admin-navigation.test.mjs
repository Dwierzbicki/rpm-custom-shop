import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const exports={};vm.runInNewContext(ts.transpileModule(read('app/lib/admin-navigation.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {ADMIN_GROUPS,ADMIN_LINKS,activeAdminLink,activeAdminGroup,adminPageLabel,workspaceTabs,detailTabs}=exports;
test('seven business modules preserve all former routes',()=>{
 const expected=['/admin','/admin/office','/admin/orders','/admin/quote-requests','/admin/products','/admin/products/manifolds','/admin/engine-hardware','/admin/suppliers/fmic','/admin/variants','/admin/product-descriptions','/admin/suppliers','/admin/settings/fmic-commercial','/admin/b2b-monitor','/admin/settings/power-guides','/admin/community','/admin/settings','/admin/emails','/admin/link-audit','/admin/image-audit'];
 assert.equal(ADMIN_GROUPS.length,7);assert.equal(new Set(ADMIN_LINKS.map(l=>l.href)).size,ADMIN_LINKS.length);
 for(const href of expected){assert.ok(ADMIN_LINKS.some(l=>l.href===href));assert.equal(activeAdminLink(href)?.href,href);assert.ok(activeAdminGroup(href))}
 assert.equal(activeAdminLink('/admin/overview').href,'/admin');assert.equal(activeAdminLink('/admin/settings/company').href,'/admin/settings/company');assert.equal(activeAdminLink('/admin/settings/power-guides/detail').href,'/admin/settings/power-guides');assert.equal(activeAdminLink('/admin/suppliers/fmic/detail').href,'/admin/suppliers/fmic');assert.equal(activeAdminLink('/admin/variants-extra'),undefined);assert.equal(adminPageLabel('/admin/settings/appearance'),'Wygląd');
 assert.equal(activeAdminGroup('/admin/office').id,'office');assert.equal(workspaceTabs(activeAdminGroup('/admin/office')).length,0);assert.equal(activeAdminGroup('/admin/emails').id,'sales');assert.equal(activeAdminGroup('/admin/community').id,'settings');assert.equal(activeAdminGroup('/admin/settings/fmic-commercial').id,'suppliers');
});
test('quality center and content tabs group old screens; no extra sidebar links',()=>{
 assert.equal(workspaceTabs(activeAdminGroup('/admin/image-audit')).length,6);assert.equal(activeAdminGroup('/admin/engine-hardware').id,'catalog');assert.ok(workspaceTabs(activeAdminGroup('/admin/engine-hardware')).some(t=>t.href==='/admin/engine-hardware'));assert.deepEqual(Array.from(detailTabs('/admin/image-audit'),t=>t.href),['/admin/product-descriptions','/admin/technical-research','/admin/image-audit','/admin/link-audit']);assert.equal(detailTabs('/admin/community').length,3);assert.equal(activeAdminGroup('/admin/settings/homepage').id,'settings');assert.ok(detailTabs('/admin/settings/homepage').some(t=>t.href==='/admin/settings/homepage'));assert.equal(workspaceTabs(activeAdminGroup('/admin/emails')).length,6);assert.equal(activeAdminGroup('/admin/partner-jobs/print').id,'sales');assert.ok(workspaceTabs(activeAdminGroup('/admin/emails')).some(t=>t.href==='/admin/customer-security'));assert.equal(activeAdminGroup('/admin/customer-security').id,'sales');assert.equal(activeAdminGroup('/admin/customers').id,'sales');assert.ok(workspaceTabs(activeAdminGroup('/admin/customers')).some(t=>t.href==='/admin/customers'));
 const s=read('app/admin/layout.tsx');assert.ok(s.includes('ADMIN_GROUPS.map(g=>'));assert.ok(s.includes('aria-current'));assert.ok(s.includes("e.key==='Escape'"));assert.equal((s.match(/href="\/" /g)||[]).length,1);
});
test('email preview is tied to selected order, pricing hub is informational, legacy simulation cannot write after failed read',()=>{
 assert.ok(read('app/admin/orders/page.tsx').includes('/admin/emails?orderId='));
 assert.ok(read('app/admin/emails/page.tsx').includes("get('orderId')"));
 const p=read('app/admin/suppliers/pricing/page.tsx');assert.ok(p.includes('Symulacje — nie publikują cen'));assert.ok(!p.includes('fetch('));
 assert.ok(read('app/admin/settings/fmic-commercial/page.tsx').includes('if(!ready||'));
});

test('MotoLab Access has a dedicated workspace tab',()=>{
 assert.equal(activeAdminGroup('/admin/motolab-access').id,'motolab');
 assert.equal(adminPageLabel('/admin/motolab-access'),'MotoLab Access');
 assert.ok(workspaceTabs(activeAdminGroup('/admin/motolab-access')).some(t=>t.href==='/admin/motolab-access'));
});
