import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=read('app/lib/fmic-ai-production-queue.ts');
function load(){
 const mod={exports:{}};
 const require=id=>{
  if(id==='./fmic-ai-research-drafts')return {writerModel:'gpt-5.4-mini'};
  if(id==='./db')return {getDbPool(){throw Error('DB must not be accessed for invalid input')}};
  return {};
 };
 new Function('require','exports','module',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(require,mod.exports,mod);
 return mod.exports;
}
test('production queue accepts only explicitly supported bounded batch sizes and boolean copy option',async()=>{
 const q=load();
 assert.deepEqual(q.productionBatchSizes,[10,20,50,100]);
 for(const count of [0,1,9,101,100000,-1,NaN,'20'])await assert.rejects(q.enqueueProduction(count,'',true),/Nieprawidłowa partia/);
 await assert.rejects(q.enqueueProduction(10,'x'.repeat(121),true),/Nieprawidłowa partia/);
 await assert.rejects(q.enqueueProduction(10,'','true'),/Nieprawidłowa partia/);
 await assert.rejects(q.controlProduction('retry','1'),/Nieprawidłowe polecenie/);
 await assert.rejects(q.controlProduction('resume','bad'),/Nieprawidłowe polecenie/);
});
test('persistent queue reserves SKU before API call, and commits research before optional writing',()=>{
 assert.match(source,/pg_try_advisory_lock\(27391,19\)/);
 assert.match(source,/pg_advisory_xact_lock\(27391,13\)/);
 assert.match(source,/ON CONFLICT DO NOTHING/);
 assert.match(source,/state='running',started_at=NOW\(\)/);
 assert.ok(source.indexOf("state='running',started_at=NOW()")<source.indexOf("await fetch('https://api.openai.com/v1/responses'"));
 assert.ok(source.indexOf('archive=$12::jsonb')<source.indexOf('writerRequest(product,result.intelligence)'));
 assert.match(source,/run\.write_copy&&phase==='specs'&&!researchReviewIssues/);
 assert.match(source,/const startWriter=permitted&&unchanged&&!shouldStop\(\)&&writerBudget/);
 assert.doesNotMatch(source,/INSERT INTO rpm_fmic_product_descriptions/);
});
test('restart and API failures pause instead of repeating uncertain paid calls',()=>{
 assert.match(source,/Niepotwierdzony wynik po restarcie workera — brak ponowienia/);
 assert.match(source,/state=CASE WHEN state='running' THEN 'paused' ELSE state END/);
 assert.match(source,/NOT EXISTS\(SELECT 1 FROM rpm_fmic_ai_research_drafts a WHERE a.sku=c.sku\)/);
 assert.match(source,/state='cancelled',finished_at=NOW\(\) WHERE run_id=\$1 AND state='queued'/);
});
test('production spending requires explicit authorization and starts independently of the browser',()=>{
 const route=read('app/api/admin/suppliers/fmic/ai-research-drafts/route.ts');
 const ui=read('app/admin/suppliers/AiProductionQueue.tsx');
 const boot=read('instrumentation.ts');
 assert.match(route,/confirm!=='AUTHORIZE_PRODUCTION_RESEARCH'/);
 assert.match(route,/enqueueProduction\(count,category,writeCopy\)/);
 assert.match(ui,/window.confirm\('Uruchomić płatną partię/);
 assert.match(ui,/Nie jest twardym limitem rozliczeń API/);
 assert.match(boot,/startProductionResearchWorker\(\)/);
});


test('production toolbar aligns field heights and does not inherit oversized checkbox styles',()=>{
 const ui=read('app/admin/suppliers/AiProductionQueue.tsx');
 const css=read('app/styles/ai-research-workspace.css');
 assert.match(ui,/className="rpm-ai-production-controls"/);
 assert.match(ui,/className="rpm-ai-production-toggle"><input type="checkbox"/);
 assert.match(css,/\.rpm-ai-production-controls\{display:grid;[^}]*align-items:end/);
 assert.match(css,/\.rpm-ai-production-toggle>input\[type=checkbox\]\{[^}]*width:17px;height:17px;min-width:17px;min-height:17px;max-width:17px;max-height:17px/);
 assert.match(css,/\.rpm-ai-production-field>select\{[^}]*height:var\(--bo-control-height,44px\)/);
 assert.match(css,/\.rpm-ai-production-controls>\.rpm-ai-production-start\{height:var\(--bo-control-height,44px\)/);
});


test('external mode disables embedded worker, and standalone shutdown stops new tasks',async()=>{
 const q=load();
 await q.productionResearchTick(()=>true);
 assert.match(source,/process\.env\.RPM_AI_WORKER_MODE==='external'/);
 assert.match(source,/if\(shouldStop\(\)\)\{await c\.query\('COMMIT'\);return\}/);
 assert.match(source,/!shouldStop\(\)&&run\.write_copy/);
 const worker=read('scripts/ai-research-worker.cjs');
 assert.match(worker,/process\.env\.RPM_AI_WORKER_MODE!=='external'/);
 assert.match(worker,/process\.once\('SIGTERM',shutdown\)/);
 assert.match(worker,/productionResearchTick\(\(\)=>stopping\)/);
 assert.match(worker,/await db\.end\(\)/);
 assert.doesNotMatch(worker,/startProductionResearchWorker\(/);
 assert.equal(JSON.parse(read('package.json')).scripts['ai:worker'],'node scripts/ai-research-worker.cjs');
});


test('daily estimated budget gates new reservations and writer calls',()=>{
 const q=load();
 assert.ok(Math.abs(q.estimatedResearchUsd('gpt-5.4-mini',1000000,1000000,2)-5.27)<1e-8);
 assert.ok(Math.abs(q.estimatedResearchUsd('gpt-5.4',1000000,1000000,3)-17.53)<1e-8);
 assert.ok(source.indexOf('if(daily+reserve>productionDailyBudget())')<source.indexOf('INSERT INTO rpm_fmic_ai_research_drafts(sku,product,phase'));
 assert.match(source,/writerDaily\+0\.02<=productionDailyBudget\(\)/);
 assert.match(source,/writer_estimated_usd=0\.02/);
 assert.match(source,/research_model=\$3,estimated_usd=\$4/);
 assert.match(source,/AT TIME ZONE 'UTC'/);
 assert.match(read('app/admin/suppliers/AiProductionQueue.tsx'),/nie obejmuje ręcznych prób/);
});
