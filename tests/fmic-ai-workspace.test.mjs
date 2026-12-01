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


test('editor reads research by SKU even when rejected and keeps evidence outside public description',()=>{
 const api=read('app/api/admin/suppliers/fmic/enrichment/route.ts');
 const ui=read('app/admin/suppliers/FmicEnrichment.tsx');
 assert.match(api,/SELECT a\.phase,a\.report,a\.sources,a\.description/);
 assert.match(api,/item\.research=evidence\?\?null/);
 assert.match(api,/AS identity_matches/);
 assert.match(ui,/if\(!draft\?\.description\.trim\(\)\)\{if\(current\.research\)/);
 assert.match(ui,/AiResearchReport report=\{product\.research\.report/);
 assert.match(ui,/product\.research\.phase==='review'&&product\.research\.identity_matches===true/);
 assert.match(ui,/Raport i źródła nie są częścią publicznego opisu/);
});
test('selection is independent of budget but generation and extension are guarded',()=>{
 const ui=read('app/admin/suppliers/AiResearchDrafts.tsx');
 const api=read('app/api/admin/suppliers/fmic/ai-research-drafts/route.ts');
 assert.match(ui,/const chosen=selectResearchBatch\(selected,state\?\.candidates\.map\(p=>p\.sku\)\?\?\[\],researchBatchSize\)/);
 assert.match(ui,/chosen\.length>remaining/);
 assert.match(ui,/chosen\.length>=researchBatchSize/);
 assert.match(api,/attempt_limit IN \(10,15\)/);
 assert.match(api,/WHERE id=1 AND attempt_limit=10 RETURNING attempt_limit/);
 assert.match(api,/if\(count>=limit\)/);
 const extension=api.slice(api.indexOf("if(action==='extend-limit')"),api.indexOf("if(action==='recover')"));
 assert.doesNotMatch(extension,/fetch\(/);
});
test('saved descriptions and publication are distinct from research review status',()=>{
 const ui=read('app/admin/suppliers/AiResearchDrafts.tsx');
 const api=read('app/api/admin/suppliers/fmic/ai-research-drafts/route.ts');
 assert.match(api,/LEFT JOIN rpm_fmic_product_descriptions d ON d\.sku=a\.sku/);
 assert.match(api,/AS has_saved_description/);
 assert.match(ui,/d\.published\?'Opublikowany':d\.has_saved_description\?'Zapisany szkic'/);
 assert.match(ui,/d\.phase==='review'&&!d\.has_saved_description/);
});
