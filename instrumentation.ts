export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NODE_ENV==='production'&&process.env.DATABASE_URL&&process.env.NEXT_PHASE!=='phase-production-build'){
  if(process.env.RENDER==='true'&&process.env.RPM_PRICE_WATCH!=='0'){
   const {startPriceWatch}=await import('./app/lib/fmic-watch');
   const {savePrices}=await import('./app/lib/fmic-watch-history');
   startPriceWatch(savePrices);
  }
  try{const {importManifoldDrafts}=await import('./app/lib/catalog-db');await importManifoldDrafts()}catch(e){console.error('[catalog] manifold draft import failed',e)}
  try{const {persistManifoldWastegateOptions}=await import('./app/lib/catalog-db');await persistManifoldWastegateOptions()}catch(e){console.error('[catalog] manifold WG options update failed',e)}
  try{const {persistManifoldTermShield}=await import('./app/lib/catalog-db');await persistManifoldTermShield()}catch(e){console.error('[catalog] TermShield options update failed',e)}
  try{const {persistManifoldEgtSeven}=await import('./app/lib/catalog-db');await persistManifoldEgtSeven()}catch(e){console.error('[catalog] 7-point EGT option update failed',e)}
  try{const {importPrismManualDraft}=await import('./app/lib/catalog-db');await importPrismManualDraft();const {importPrismGallery}=await import('./app/lib/prism-gallery-import');void importPrismGallery().catch(e=>console.error('[catalog] PRISM gallery import failed',e instanceof Error?e.message:'unknown error'))}catch(e){console.error('[catalog] PRISM manual draft import failed',e)}
 }
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NODE_ENV==='production'&&process.env.DATABASE_URL&&process.env.FMIC_WORKER_MODE!=='external'){
 const {startAuditWorker}=await import('./app/lib/fmic-audit-worker');
 startAuditWorker();
 if(process.env.FMIC_ENRICHMENT_ALLOWED==="1"){const {startDescriptionWorker}=await import("./app/lib/fmic-description-worker");startDescriptionWorker()}
 }
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NODE_ENV==='production'&&process.env.DATABASE_URL&&process.env.NEXT_PHASE!=='phase-production-build'){
  if(process.env.FMIC_AUTO_SYNC_ENABLED!=='0'&&process.env.FMIC_FEED_URL){const {startFmicSyncWorker}=await import('./app/lib/fmic-sync-worker');startFmicSyncWorker()}
  const {startProductionResearchWorker}=await import('./app/lib/fmic-ai-production-queue');startProductionResearchWorker();
  try{const {setupWebResearch}=await import('./app/lib/web-product-research');await setupWebResearch()}catch(e){console.error('[research] evidence initialization failed',e)}
  if(process.env.RPM_RESEARCH_ENABLED==='1'){const {startWebResearchWorker}=await import('./app/lib/web-product-research-worker');startWebResearchWorker()}
 }

}
