import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('category kit is selected by default; no individual part ordering or searching',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx'),page=read('app/engine-hardware/page.tsx');
 assert.ok(ui.includes('useState<string[]>(()=>[...kitCategoryIds])'));
 assert.ok(ui.includes('checked={checked} disabled={adding} onChange={()=>toggle(g.id)}'));
 assert.ok(ui.includes('kitCategoryIds.filter'));
 assert.ok(ui.includes('Zaznacz wszystkie'));assert.ok(ui.includes('Wyczyść'));
 assert.ok(!ui.includes('addManualToCart'));assert.ok(!ui.includes('Zapytaj o wycenę'));assert.ok(!ui.includes('type="search"'));assert.ok(page.includes('resolveKitOffers(await getCatalog())'));
});
test('browsing a single category is independent of category selection',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx');
 assert.ok(ui.includes('setActiveGroup(g.id)'));
 assert.ok(ui.includes('const activeRows=active?.sections.flatMap'));
 assert.ok(ui.includes('activeRows.map'));
 assert.ok(ui.includes('aria-current={g.id===active?.id'));
 assert.ok(ui.includes('aria-label={tr(\'Uwzględnij: '));
 assert.ok(!ui.includes('g.sections.map(({connection,diagram,rows})'));
});
test('read-only table prioritizes dimensions, names and quantities; technical information is collapsed',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx');
 assert.ok(ui.includes('<table className="eh-catalog-table">'));
 assert.ok(ui.includes('eh-config-qty'));assert.ok(ui.includes('eh-row-size'));assert.ok(ui.includes('usage.quantity'));assert.ok(ui.includes('diagram.source'));assert.ok(ui.includes('eh-preview-note'));
 assert.ok(ui.includes('<details className="eh-row-details">'));
 assert.ok(ui.includes('<details className="eh-config-details">'));
 assert.ok(ui.includes('Do weryfikacji'));assert.ok(ui.includes('Ilości katalogowe'));
});
test('selection drives approved kit cart and PDF, empty selection cannot purchase',()=>{
 const ui=read('app/engine-hardware/HardwareCatalog.tsx');
 assert.ok(ui.includes('addHardwareKitToCart(selected,selectedOffers)'));assert.ok(ui.includes('disabled={!canAdd}'));assert.ok(ui.includes('Dodaj do koszyka'));assert.ok(ui.includes('hardwareReportHref(engine,\'\',language,selected)'));
 assert.ok(ui.includes('selected.length>0&&<a'));assert.ok(ui.includes('selectedOffers.length===selected.length'));
 assert.ok(ui.includes('Kategorie sprzedażowe tego wariantu wymagają osobnego zatwierdzenia'));
});

test('quantity and unit are inline and centered together',()=>{const ui=read('app/engine-hardware/HardwareCatalog.tsx'),css=read('app/engine-hardware/hardware.css');assert.ok(ui.includes('className="eh-qty-inline"'));assert.ok(css.includes('td:last-child{text-align:center;vertical-align:middle}'));assert.ok(css.includes('.eh-qty-inline{display:inline-flex'));});
