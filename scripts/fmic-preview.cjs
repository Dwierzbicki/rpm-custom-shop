// Standalone diagnostic. No schema setup, staging, publishing or feed history writes.
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {pipeline}=require('node:stream/promises');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
function compareCatalog(rows){
 const remaining=new Map(rows.map(row=>[row.sku,row]));
 const seen=new Set();
 const before={total:rows.length,available:rows.filter(r=>r.available).length};
 const after={total:0,available:0};
 const changes={added:0,increased:0,decreased:0,becameAvailable:0,becameUnavailable:0};
 return {
  accept(row){
   if(!row.sku||seen.has(row.sku)||!['in stock','out of stock'].includes(row.availability)||
    !/^\d+\.\d{2}$/.test(row.proposed_gross)||Number(row.proposed_gross)<=0||Number(row.proposed_gross)>=1e10)throw Error('Invalid or duplicate SKU/price');
   seen.add(row.sku);
   const stock=row.availability==='in stock',old=remaining.get(row.sku);
   after.total++;if(stock)after.available++;
   if(!old){changes.added++;return}
   remaining.delete(row.sku);
   if(Number(row.proposed_gross)>Number(old.proposed_gross))changes.increased++;
   if(Number(row.proposed_gross)<Number(old.proposed_gross))changes.decreased++;
   if(stock!==old.available)changes[stock?'becameAvailable':'becameUnavailable']++;
  },
  summary(){
   const missingAvailable=Array.from(remaining.values()).filter(r=>r.available).length;
   return {before,after,changes,missing:remaining.size,missingAvailable};
  }
 };
}
module.exports={compareCatalog};
async function preview(){
 const ts=require('typescript');
 require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
 const {getDbPool}=require('../app/lib/db.ts');
 const {configuredFeedUrl}=require('../app/lib/fmic-feed-history.ts');
 const {feedImportIssue,feedSizeIssue,feedAge}=require('../app/lib/fmic-sync-policy.ts');
 const url=configuredFeedUrl();
 const db=getDbPool();
 const client=await db.connect();
 let rows,discount,freshness;
 try{
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query("SET LOCAL statement_timeout='30s'");
  const config=await client.query('SELECT discount,(SELECT imported_at FROM rpm_fmic_feed_history WHERE id=1) AS imported_at FROM rpm_fmic_settings WHERE id=1');
  discount=config.rows[0].discount;
  freshness=feedAge(config.rows[0].imported_at?.toISOString()??null);
  rows=(await client.query("SELECT sku,proposed_gross,available FROM rpm_fmic_catalog WHERE COALESCE(data->>'feed_missing','false')<>'true'")).rows;
 }finally{client.release(true);await db.end()}
 const comparison=compareCatalog(rows);
 const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(600000)});
 if(response.status!==200||!response.body)throw Error('Feed unavailable');
 const length=response.headers.get('content-length'),encoding=response.headers.get('content-encoding');
 const expected=length!==null&&(!encoding||encoding==='identity')?Number(length):null;
 if(feedSizeIssue(0,expected)){await response.body.cancel();throw Error('Invalid size')}
 const proc=spawn(process.env.PYTHON_BIN||'python3',[join(__dirname,'fmic-feed-inspect.py'),'-','--jsonl','--allow-invalid-identity','--discount',String(discount)],{env:{PATH:process.env.PATH,PYTHONIOENCODING:'utf-8'},timeout:720000});
 const done=new Promise((resolve,reject)=>{proc.once('error',reject);proc.once('close',resolve)});
 done.catch(()=>{});
 proc.stderr.resume();
 let bytes=0;
 async function* chunks(){
  for await(const chunk of response.body){
   bytes+=chunk.byteLength;
   if(feedSizeIssue(bytes,expected))throw Error('Size limit');
   yield chunk;
  }
 }
 const input=pipeline(chunks(),proc.stdin);
 input.catch(()=>proc.kill());
 try{
  for await(const line of createInterface({input:proc.stdout,crlfDelay:Infinity}))comparison.accept(JSON.parse(line));
  await input;
  if(await done!==0||feedSizeIssue(bytes,expected,true))throw Error('Incomplete feed');
  const result=comparison.summary();
  const issue=feedImportIssue(result.before,result.after);
  console.log(JSON.stringify({mode:'preview',freshness,...result,issue},null,2));
  if(issue)process.exitCode=2;
 }finally{proc.kill()}
}
if(require.main===module)preview().catch(()=>{console.error('FMIC preview failed. Verify configuration, database access and XML completeness.');process.exitCode=1});
