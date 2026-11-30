import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('archived CAM remains in repository but is not promoted in MotoLab',()=>{assert.ok(!read('app/lib/motolab-tools.ts').includes("href:'/cam-studio'"));assert.ok(!read('app/components/storefront/HomeSections.tsx').includes('href="/cam-studio"'));assert.ok(read('app/cam-studio/page.jsx').includes('SIMULATION_ONLY'));});
