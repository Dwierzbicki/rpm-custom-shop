import {getDbPool} from './db';
import {setupFeedHistory} from './fmic-feed-history';
import {importFmicRemote} from './fmic-remote-import';
import {syncVariantsAfterImport} from './variant-db';
import {FMIC_SYNC_INTERVAL_HOURS,ScheduledFeedDateError} from './fmic-sync-policy';
const runtime=globalThis as typeof globalThis & {rpmFmicSyncTimer?:ReturnType<typeof setInterval>;rpmFmicSyncBusy?:boolean};
export async function runScheduledFmicSync(){
 if(process.env.FMIC_AUTO_SYNC_ENABLED==='0'||!process.env.FMIC_FEED_URL||runtime.rpmFmicSyncBusy)return;
 runtime.rpmFmicSyncBusy=true;
 try{
  await setupFeedHistory();
  const db=getDbPool();
  // One persistent attempt per 24h, even across restarts or multiple instances.
  // A recent successful manual import also postpones the automatic attempt.
  const claim=await db.query(`INSERT INTO rpm_fmic_sync_state(id,last_attempt_at,status)
   SELECT 1,NOW(),'running' WHERE EXISTS(SELECT 1 FROM rpm_fmic_sync_config WHERE id=1 AND enabled) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_feed_history WHERE id=1 AND imported_at>NOW()-($1::int*interval '1 hour'))
   ON CONFLICT(id) DO UPDATE SET last_attempt_at=EXCLUDED.last_attempt_at,finished_at=NULL,status='running',message=NULL,imported=NULL
   WHERE rpm_fmic_sync_state.last_attempt_at<=NOW()-($1::int*interval '1 hour') RETURNING last_attempt_at`,[FMIC_SYNC_INTERVAL_HOURS]);
  if(!claim.rowCount)return;
  const attempt=claim.rows[0].last_attempt_at;
  let committed=false;
  try{
   console.info('[FMIC sync] scheduled import started');
   const result=await importFmicRemote(undefined,'scheduled');committed=true;
   const variants=await syncVariantsAfterImport();
   const complete=variants.colors.ok&&variants.hel.ok;
   await db.query("UPDATE rpm_fmic_sync_state SET finished_at=NOW(),status=$2,message=$3,imported=$4 WHERE id=1 AND last_attempt_at=$1",[attempt,complete?'success':'warning',complete?'Import i warianty odświeżone.':'Import zapisany; wymagane odświeżenie rodzin wariantów.',result.imported]);
   console.info('[FMIC sync] completed',{imported:result.imported,missing:result.missing,variants:complete});
  }catch(error){
   // No feed URL, credentials or response payload are written into the status table.
   await db.query("UPDATE rpm_fmic_sync_state SET finished_at=NOW(),status=$2,message=$3,imported=NULL WHERE id=1 AND last_attempt_at=$1",[attempt,committed?'warning':'failed',committed?'Import zapisany; nie udało się potwierdzić dalszej synchronizacji.':error instanceof ScheduledFeedDateError?error.message:'Import nieudany. Sprawdź logi i datę ostatniego udanego importu.']);
   console.error('[FMIC sync] failed',error instanceof Error?error.name:'unknown');
  }
 }finally{runtime.rpmFmicSyncBusy=false}
}
export function startFmicSyncWorker(){
 if(process.env.FMIC_AUTO_SYNC_ENABLED==='0'||!process.env.FMIC_FEED_URL||runtime.rpmFmicSyncTimer)return;
 const tick=()=>void runScheduledFmicSync().catch(e=>console.error('[FMIC sync] scheduler failed',e instanceof Error?e.name:'unknown'));
 // Allow application warmup; no import during production build.
 const first=setTimeout(tick,90000);first.unref();
 runtime.rpmFmicSyncTimer=setInterval(tick,15*60*1000);runtime.rpmFmicSyncTimer.unref();
}
