import {feedAge,FMIC_SYNC_INTERVAL_HOURS} from '../../../../../lib/fmic-sync-policy';
import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {configuredFeedUrl,setupFeedHistory,feedHeaders,compareFeedHeaders} from '../../../../../lib/fmic-feed-history';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:Request){
 try{
  await setupFeedHistory();
  const db=getDbPool();
  const [history,sync]=await Promise.all([db.query('SELECT * FROM rpm_fmic_feed_history WHERE id=1'),db.query('SELECT * FROM rpm_fmic_sync_state WHERE id=1')]);
  const row=history.rows[0],job=sync.rows[0];
  return NextResponse.json({configured:!!process.env.FMIC_FEED_URL,automatic:process.env.FMIC_AUTO_SYNC_ENABLED==='1',intervalHours:FMIC_SYNC_INTERVAL_HOURS,freshness:feedAge(row?new Date(row.imported_at).toISOString():null),sync:job?{lastAttemptAt:job.last_attempt_at,finishedAt:job.finished_at,status:job.status,message:job.message,imported:job.imported}:null,last:row?{importedAt:row.imported_at,bytes:Number(row.bytes),imported:row.imported,lastModified:row.last_modified,contentComparison:row.previous_sha256?row.sha256===row.previous_sha256?'same':'changed':'no-baseline'}:null},{headers});
 }catch{return NextResponse.json({error:'Błąd odczytu historii XML'},{status:500,headers})}
}
export async function POST(request:Request){
 try{const origin=request.headers.get('origin'),host=request.headers.get('host');if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 await setupFeedHistory();const row=(await getDbPool().query('SELECT etag,last_modified FROM rpm_fmic_feed_history WHERE id=1')).rows[0];
 const response=await fetch(configuredFeedUrl(),{method:'HEAD',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)return NextResponse.json({error:'Źródło XML: HTTP '+response.status+'. Nie ponawiamy automatycznie.'},{status:422,headers});
 const meta=feedHeaders(response.headers);return NextResponse.json({checkedAt:new Date().toISOString(),lastModified:meta.lastModified,hasEtag:!!meta.etag,comparison:compareFeedHeaders(row,meta)},{headers});
 }catch{return NextResponse.json({error:'Nie udało się sprawdzić metadanych źródła XML. Nie ponawiamy automatycznie.'},{status:422,headers})}
}
