// Read-only release report for the static Power Builder candidate set.
const {readFileSync}=require('node:fs');
function assess(candidates,rows){
 const bySku=new Map(rows.map(row=>[row.sku,row]));
 const report={checked:0,available:0,published:0,missing:[],unavailable:[],identityReview:[],priceReview:[],descriptionReview:[]};
 const normalized=value=>String(value??'').trim().replace(/\s+/g,' ').toLowerCase();
 const names=new Map();
 for(const candidate of Object.values(candidates)){
  if(!candidate.sku)throw Error('Missing SKU');
  if(!names.has(candidate.sku))names.set(candidate.sku,new Set());
  names.get(candidate.sku).add(normalized(candidate.expectedName));
 }
 for(const [sku,expected] of names){
  report.checked++;
  const row=bySku.get(sku);
  if(!row||row.missing){report.missing.push(sku);continue}
  if(row.available===true)report.available++;else report.unavailable.push(sku);
  if(expected.size!==1||!normalized(row.name)||!expected.has(normalized(row.name)))report.identityReview.push(sku);
  if(!Number.isFinite(Number(row.proposed_gross))||Number(row.proposed_gross)<=0)report.priceReview.push(sku);
  if(row.published===true)report.published++;else report.descriptionReview.push(sku);
 }
 return report;
}
module.exports={assess};
async function run(){
 const ts=require('typescript');
 require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
 const {allCandidates}=require('../app/lib/motolab-build-plan.ts');
 const {getDbPool}=require('../app/lib/db.ts');
 const {feedAge}=require('../app/lib/fmic-sync-policy.ts');
 const pool=getDbPool();
 const skus=[...new Set(Object.values(allCandidates).map(c=>c.sku))];
 try{
  const {rows}=await pool.query(`SELECT x.sku,c.name,c.available,c.proposed_gross,d.published,
   (c.sku IS NULL OR coalesce(c.data->>'feed_missing','false')='true') AS missing,
   (SELECT imported_at FROM rpm_fmic_feed_history WHERE id=1) AS imported_at
   FROM unnest($1::text[]) x(sku) LEFT JOIN rpm_fmic_catalog c ON c.sku=x.sku
   LEFT JOIN rpm_fmic_product_descriptions d ON d.sku=x.sku ORDER BY x.sku`,[skus]);
  const freshness=feedAge(rows[0]?.imported_at?.toISOString()??null);
  const report=assess(allCandidates,rows);
  console.log(JSON.stringify({freshness,...report},null,2));
  if(freshness!=='fresh'||!report.checked||Object.values(report).some(v=>Array.isArray(v)&&v.length))process.exitCode=2;
 }finally{await pool.end()}
}
if(require.main===module)run().catch(()=>{console.error('Could not verify Power Builder catalogue.');process.exitCode=1});
