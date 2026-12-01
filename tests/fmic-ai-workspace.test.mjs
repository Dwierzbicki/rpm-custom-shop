import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('AI workspace has separate worklist and results, with one active product inspector',()=>{
 const ui=read('app/admin/suppliers/AiResearchDrafts.tsx');
 assert.match(ui,/view==='queue'\?/);
 assert.match(ui,/const detail=visible\.find\(d=>d\.sku===detailSku\)\?\?visible\.find\(d=>d\.phase==='review'\)\?\?visible\[0\]/);
 assert.match(ui,/visible\.map\(d=><button/);
 assert.match(ui,/detailTab==='spec'/);
 assert.match(ui,/detailTab==='copy'/);
 assert.match(ui,/AiResearchReport report=\{d\.report\}/);
 assert.match(ui,/onOpen\(d\.sku,d\.phase==='review'/);
 assert.match(ui,/void act\('save',d\.sku\)/);
 assert.match(ui,/runResearchBatch\(items/);
 assert.match(ui,/aria-label="Status na żywo"/);
});
test('workspace keeps independent scroll areas and responsive narrow layout',()=>{
 const css=read('app/styles/ai-research-workspace.css');
 assert.match(css,/\.rpm-ai-table\{[^}]*max-height:[^}]*overflow:auto/);
 assert.match(css,/\.rpm-ai-detail-content\{[^}]*max-height:[^}]*overflow:auto/);
 assert.match(css,/@media\(max-width:900px\)\{\.rpm-ai-split\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/input\[type=checkbox\]\{[^}]*width:17px/);
});
test('legacy batch is mounted only when its archive is expanded',()=>{
 const ui=read('app/admin/suppliers/FmicEnrichment.tsx');
 assert.match(ui,/legacyOpen&&<AiDescriptionPilot/);
 assert.match(ui,/mode==='ai'\?<details className="rpm-admin-fold rpm-ai-catalog-overview"/);
});

test('result cards cannot shrink or clip overlapping metadata in scroll list',()=>{
 const css=read('app/styles/ai-research-workspace.css');
 assert.match(css,/\.rpm-ai-result-list\{display:grid;grid-auto-rows:max-content/);
 assert.match(css,/button\.rpm-ai-result-item\{[^}]*height:auto;min-height:0;max-height:none/);
 assert.match(css,/button\.rpm-ai-result-item\{[^}]*grid-template-rows:auto auto auto/);
 const ui=read('app/admin/suppliers/AiResearchDrafts.tsx');
 assert.match(ui,/Brak zapisanego powodu odrzucenia/);
 assert.match(ui,/AiResearchReport report="" sources=\{d\.sources\}/);
});
