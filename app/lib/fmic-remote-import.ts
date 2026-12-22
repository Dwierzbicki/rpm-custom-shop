import {scheduledFeedDateValid,ScheduledFeedDateError,feedImportIssue,feedSizeIssue} from './fmic-sync-policy';
import {invalidateFmicSearchCache} from './fmic-search-performance';
import {createHash} from 'node:crypto';
import {configuredFeedUrl,setupFeedHistory,feedHeaders} from './fmic-feed-history';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {getDbPool} from './db';
import {seedAuditQueue} from './fmic-audit-worker';
import {setupFmicCatalog,stageFmicBatch,type FmicRow} from './fmic-catalog-db';

export type ImportProgress={phase:'download'|'processing'|'commit';count:number;percent:number|null;bytes:number};
export async function importFmicRemote(report:(p:ImportProgress)=>void=()=>{},mode:'manual'|'scheduled'='manual'){
 const url=configuredFeedUrl();
 await setupFeedHistory();
 await setupFmicCatalog();
 const client=await getDbPool().connect();
 let child:ReturnType<typeof spawn>|undefined;
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  await client.query('BEGIN');
  const lock=await client.query('SELECT pg_try_advisory_xact_lock(27391,1) AS acquired');
  if(!lock.rows[0].acquired)throw new Error('Another FMIC import is running');
  const before=(await client.query<{total:number;available:number}>(`SELECT count(*)::int AS total,count(*) FILTER (WHERE available)::int AS available FROM rpm_fmic_catalog WHERE COALESCE(data->>'feed_missing','false')<>'true'`)).rows[0];
  const settings=await client.query('SELECT discount FROM rpm_fmic_settings WHERE id=1');
  child=spawn(process.env.PYTHON_BIN||'python3',[join(process.cwd(),'scripts/fmic-feed-inspect.py'),'-','--jsonl','--allow-invalid-identity','--discount',String(settings.rows[0].discount)],{stdio:['pipe','pipe','pipe']});
  const proc=child;
  const done=new Promise<number|null>((resolve,reject)=>{proc.once('error',reject);proc.once('close',resolve)});
  done.catch(()=>{});
  timer=setTimeout(()=>proc.kill(),12*60*1000);
  let diagnostics='';
  proc.stderr!.on('data',chunk=>{diagnostics=(diagnostics+String(chunk)).slice(-4096)});
  proc.stdin!.on('error',()=>proc.kill());
  const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10*60*1000)});
  if(!response.ok||!response.body)throw new Error('FMIC feed HTTP '+response.status);
  if(mode==='scheduled'){
   const previous=await client.query('SELECT last_modified FROM rpm_fmic_feed_history WHERE id=1');
   if(response.status!==200||!scheduledFeedDateValid(response.headers.get('last-modified'),previous.rows[0]?.last_modified??null)){
    await response.body.cancel().catch(()=>{});
    throw new ScheduledFeedDateError();
   }
  }
  const declared=response.headers.get('content-length');
  const encoded=response.headers.get('content-encoding');
  const total=declared!==null&&(!encoded||encoded==='identity')?Number(declared):null;
  const sizeIssue=feedSizeIssue(0,total);if(sizeIssue){await response.body.cancel();throw new Error(sizeIssue)}
  const reader=response.body.getReader();
  const digest=createHash('sha256');
  let bytes=0,count=0,last=0;
  const progress=(phase:ImportProgress['phase'],force=false)=>{if(force||Date.now()-last>=500){last=Date.now();report({phase,count,bytes,percent:total!==null?Math.min(99,Math.floor(bytes/total*100)):null})}};
  progress('download',true);
  async function* chunks(){
   try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;const issue=feedSizeIssue(bytes,total);if(issue)throw new Error(issue);digest.update(value);progress('processing');yield Buffer.from(value)}}
   finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  }
  const input=pipeline(chunks(),proc.stdin!);
  input.catch(()=>proc.kill());
  let batch:FmicRow[]=[];
  for await(const line of createInterface({input:proc.stdout!,crlfDelay:Infinity})){
   batch.push(JSON.parse(line));
   if(batch.length===1000){count+=await stageFmicBatch(batch,client);batch=[];progress('processing',true)}
  }
  if(batch.length)count+=await stageFmicBatch(batch,client);
  await input;
  const sizeCheck=feedSizeIssue(bytes,total,true);if(sizeCheck)throw new Error(sizeCheck);
  const code=await done;
  if(code!==0||!count){console.error('FMIC parser report',diagnostics);throw new Error('Feed validation failed; import rolled back')}
  const summary=JSON.parse(diagnostics);
  const skipped=Number(summary.counts?.invalid??0);
  if(summary.counts?.valid!==count||!Number.isInteger(skipped)||skipped<0)throw new Error('Feed report mismatch');
  console.info('FMIC import validation',JSON.stringify(summary));
  const after={total:count,available:Number(summary.counts?.['in stock']??0)};
  const issue=feedImportIssue(before,after);
  if(issue){console.warn('[FMIC] suspicious snapshot rejected',{before,after,issue});throw new Error(issue)}
  // All staged rows have this transaction's NOW(). Rows absent from a validated full
  // snapshot are retained for references/history but no longer offered as available.
  const missing=await client.query(`UPDATE rpm_fmic_catalog SET available=false,data=jsonb_set(data,'{feed_missing}','true'::jsonb,true)
   WHERE updated_at<transaction_timestamp() AND COALESCE(data->>'feed_missing','false')<>'true'`);
  const sha256=digest.digest('hex'),meta=feedHeaders(response.headers);
  await client.query(`INSERT INTO rpm_fmic_feed_history(id,imported_at,sha256,bytes,imported,etag,last_modified) VALUES(1,NOW(),$1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET previous_sha256=rpm_fmic_feed_history.sha256,sha256=EXCLUDED.sha256,imported_at=EXCLUDED.imported_at,bytes=EXCLUDED.bytes,imported=EXCLUDED.imported,etag=EXCLUDED.etag,last_modified=EXCLUDED.last_modified`,[sha256,bytes,count,meta.etag,meta.lastModified]);
  progress('commit',true);
  await client.query('COMMIT');
  invalidateFmicSearchCache();
  await seedAuditQueue().catch(e=>console.error('FMIC audit queue update failed',e));
  return {imported:count,skipped,missing:missing.rowCount??0,published:0};
 }catch(e){child?.kill();await client.query('ROLLBACK').catch(()=>{});throw e}
 finally{if(timer)clearTimeout(timer);client.release()}
}
