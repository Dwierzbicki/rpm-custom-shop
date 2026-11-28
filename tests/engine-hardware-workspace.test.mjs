import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('category kit is selected by default; no individual part ordering or searching',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx'),page=read('app/engine-hardware/page.tsx');
 assert.ok(ui.includes('useState<string[]>(()=>[...kitCategoryIds])'));
 assert.ok(ui.includes('checked={checked} onChange={()=>toggle(g.id)}'));
 assert.ok(ui.includes('kitCategoryIds.filter'));
 assert.ok(ui.includes('Zaznacz wszystkie'));assert.ok(ui.includes('Odznacz wszystkie'));
 assert.ok(!ui.includes('addManualToCart'));assert.ok(!ui.includes('Dodaj do koszyka'));assert.ok(!ui.includes('type="search"'));assert.ok(!page.includes('getCatalog'));
});
test('read-only details separate from selection and show size, quantity, evidence',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx');
 assert.ok(ui.includes('<details className="eh-config-details">'));
 assert.ok(ui.includes('eh-config-qty'));assert.ok(ui.includes('eh-row-size'));assert.ok(ui.includes('usage.quantity'));assert.ok(ui.includes('diagram.source'));assert.ok(ui.includes('eh-preview-note'));
});
test('selection drives inquiry and PDF, empty selection cannot request',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx');
 assert.ok(ui.includes('kitInquiryHref(selected,language)'));assert.ok(ui.includes('hardwareReportHref(engine,\'\',language,selected)'));
 assert.ok(ui.includes('selected.length>0&&<a'));assert.ok(ui.includes('Zapytanie nie jest zamówieniem'));
 assert.ok(ui.includes('Kategorie sprzedażowe tego wariantu wymagają osobnego zatwierdzenia'));
});
