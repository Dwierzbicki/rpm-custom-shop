import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const lib=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source('app/lib/fmic-catalog-audit.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
test('catalog audit includes empty leaves and unknown paths without double counting parent membership',()=>{
 const row=(path,direct,listed)=>({path,direct,listed,available:listed,missingSource:0,missingImages:0});
 const audit=lib.buildCategoryAudit([['Fuel'],['Fuel','PTFE'],['Fuel','Flex']],[row(['Fuel','PTFE'],6,32),row(['Unknown'],1,1)]);
 assert.equal(audit.categories.length,3);assert.equal(audit.categories[0].leaf,false);assert.equal(audit.categories[0].listed,0);
 assert.equal(audit.categories[1].listed,32);assert.equal(audit.categories[2].leaf,true);assert.equal(audit.categories[2].listed,0);assert.equal(audit.unknown.length,1);
});
test('compare exact SKU sets; equal counts do not imply matching membership',()=>{
 assert.deepEqual(lib.compareCategorySkus(['A','B','B'],['A','C','C']),{expected:2,actual:2,missing:['B'],extra:['C']});
 assert.deepEqual(lib.compareCategorySkus(['A','B'],['B','A']),{expected:2,actual:2,missing:[],extra:[]});
});
test('shared loader uses real brand, no fake percentages, status and reduced motion',()=>{
 const component=source('app/components/shared/RpmLoader.tsx'),css=source('app/styles/rpm-loader.css');
 assert.match(component,/\/optimized\/logo\.webp/);assert.match(component,/role=\{visible\?\x27status\x27:undefined\}/);assert.match(component,/RPM_LOADER_DELAY_MS=700/);assert.match(component,/clearTimeout\(timer\)/);assert.match(component,/aria-busy="true"/);assert.match(css,/prefers-reduced-motion:reduce/);
 for(const p of ['app/Storefront.tsx','app/components/storefront/FmicPreview.tsx','app/components/storefront/FmicProductPreview.tsx','app/admin/loading.tsx'])assert.match(source(p),/<RpmLoader/);
});

test('account and auth forms never render the shared loading screen',()=>{for(const p of ['app/account/page.tsx','app/components/shared/CustomerAuthPage.tsx'])assert.doesNotMatch(source(p),/<RpmLoader/)});
