// Standalone production AI queue. No HTTP listener or Next.js build required.
const fs=require('node:fs');
if(process.env.RPM_AI_WORKER_MODE!=='external'||!process.env.DATABASE_URL||!process.env.RPM_CATALOG_AI_KEY){
 console.error('AI worker requires RPM_AI_WORKER_MODE=external, DATABASE_URL and RPM_CATALOG_AI_KEY');
 process.exit(1);
}
const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {getDbPool}=require('../app/lib/db.ts');
const {productionResearchTick,setupProductionResearch}=require('../app/lib/fmic-ai-production-queue.ts');
let stopping=false,deadline;
function shutdown(){
 if(stopping)return;
 stopping=true;
 console.info('[AI worker] draining current task; no new paid calls');
 // Render must allow a sufficiently long shutdown window. A hard termination
 // is still handled by the persisted uncertain-attempt recovery.
 deadline=setTimeout(()=>process.exit(1),270000);
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
(async()=>{
 const db=getDbPool();
 const check=(await db.query("SELECT to_regclass('rpm_fmic_ai_research_drafts') IS NOT NULL AND to_regclass('rpm_fmic_ai_writer_attempts') IS NOT NULL AND to_regclass('rpm_fmic_catalog') IS NOT NULL AND to_regclass('rpm_fmic_product_descriptions') IS NOT NULL AND to_regclass('rpm_fmic_enrichment') IS NOT NULL AS ready")).rows[0];
 if(!check?.ready)throw Error('Open AI Research in the shop once to initialize the schema');
 await setupProductionResearch();
 console.info('[AI worker] standalone queue ready');
 while(!stopping){
  try{await productionResearchTick(()=>stopping)}catch{console.error('[AI worker] tick unavailable')}
  if(!stopping)await new Promise(r=>setTimeout(r,5000));
 }
 await db.end();
 clearTimeout(deadline);
 console.info('[AI worker] stopped cleanly');
})().catch(()=>{console.error('[AI worker] startup or shutdown failed; check configuration and database connectivity');process.exit(1)});
