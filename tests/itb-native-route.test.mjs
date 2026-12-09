import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import config from '../next.config.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('native ITB route is not shadowed by legacy service rewrites',async()=>{
 const rewrites=await config.rewrites();assert.equal(rewrites.beforeFiles.some(r=>r.source.startsWith('/itb-designer')),false);assert.equal(rewrites.beforeFiles.some(r=>r.source==='/autopomoc'),true);
 const page=read('app/itb-designer/page.tsx');assert.match(page,/resolveMotoLabAccess/);assert.match(page,/SESSION_COOKIE/);assert.match(page,/if\(!access.allowed\)/);assert.match(page,/force-dynamic/);assert.match(page,/index:false/);
});
test('ITB keeps account-specific local storage and scoped styling',()=>{
 assert.match(read('app/itb-designer/workspace.tsx'),/STORAGE_KEY\s*\+\s*":"\s*\+\s*customerId/);assert.match(read('app/itb-designer/project-library.tsx'),/KEY\s*\+\s*":"\s*\+\s*customerId/);assert.match(read('tailwind.config.cjs'),/important:'.rpm-itb-workspace'/);assert.match(read('tailwind.config.cjs'),/preflight:false/);
});
