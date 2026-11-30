import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('CAM uses shared storefront header, MotoLab navigation and RPM palette',()=>{const ui=read('app/cam-studio/page.jsx'),css=read('app/cam-studio/cam.css');assert.ok(ui.includes('<StandaloneStorefrontHeader/>'));assert.ok(ui.includes('<MotoLabNavigation active="cam"/>'));for(const token of ['--rpm-color-background','--rpm-color-panel','--rpm-color-panel-border','--rpm-color-text','--rpm-color-accent','--rpm-desktop-detail'])assert.ok(css.includes('var('+token+')'));});
