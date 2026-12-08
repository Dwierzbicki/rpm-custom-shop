import {boundedAuthBody,trustedOrigin} from '../../../../../lib/native-auth-security';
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
  const [history,sync,config]=await Promise.all([db.query('SELECT * FROM rpm_fmic_feed_history WHERE id=1'),db.query('SELECT * FROM rpm_fmic_sync_state WHERE id=1'),db.query('SELECT enabled FROM rpm_fmic_sync_config WHERE id=1')]);
  const row=history.rows[0],job=sync.rows[0];
  return NextResponse.json({configured:!!process.env.FMIC_FEED_URL,automatic:config.rows[0]?.enabled===true&&process.env.FMIC_AUTO_SYNC_ENABLED!=='0'&&!!process.env.FMIC_FEED_URL,automaticAllowed:process.env.FMIC_AUTO_SYNC_ENABLED!=='0'&&!!process.env.FMIC_FEED_URL,intervalHours:FMIC_SYNC_INTERVAL_HOURS,freshness:feedAge(row?new Date(row.imported_at).toISOString():null),sync:job?{lastAttemptAt:job.last_attempt_at,finishedAt:job.finished_at,status:job.status,message:job.message,imported:job.imported}:null,last:row?{importedAt:row.imported_at,bytes:Number(row.bytes),imported:row.imported,lastModified:row.last_modified,contentComparison:row.previous_sha256?row.sha256===row.previous_sha256?'same':'changed':'no-baseline'}:null},{headers});
 }catch{return NextResponse.json({error:'Błąd odczytu historii XML'},{status:500,headers})}
}
export async function POST(request:Request){
 try{if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 await setupFeedHistory();const row=(await getDbPool().query('SELECT etag,last_modified FROM rpm_fmic_feed_history WHERE id=1')).rows[0];
 const response=await fetch(configuredFeedUrl(),{method:'HEAD',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)return NextResponse.json({error:'Źródło XML: HTTP '+response.status+'. Nie ponawiamy automatycznie.'},{status:422,headers});
 const meta=feedHeaders(response.headers);return NextResponse.json({checkedAt:new Date().toISOString(),lastModified:meta.lastModified,hasEtag:!!meta.etag,comparison:compareFeedHeaders(row,meta)},{headers});
 }catch{return NextResponse.json({error:'Nie udało się sprawdzić metadanych źródła XML. Nie ponawiamy automatycznie.'},{status:422,headers})}
}

export async function PATCH(request:Request){
 try{
  if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
  const body=await boundedAuthBody(request,200);if(body===null)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413,headers});
  let enabled;try{enabled=JSON.parse(body)?.enabled}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}if(typeof enabled!=='boolean')return NextResponse.json({error:'Niepoprawna konfiguracja'},{status:400,headers});
  if(enabled){if(process.env.FMIC_AUTO_SYNC_ENABLED==='0')return NextResponse.json({error:'Synchronizacja zablokowana konfiguracją serwera'},{status:409,headers});configuredFeedUrl()}
  await setupFeedHistory();
  const result=await getDbPool().query(`UPDATE rpm_fmic_sync_config SET enabled=$1,updated_at=NOW() WHERE id=1
   AND (NOT $1::boolean OR EXISTS(SELECT 1 FROM rpm_fmic_feed_history WHERE id=1 AND imported_at>=NOW()-interval '48 hours'))
   RETURNING enabled`,[enabled]);
  if(!result.rowCount)return NextResponse.json({error:'Najpierw wykonaj i zweryfikuj pełny import XML (maks. 48 h temu).'}, {status:409,headers});
  return NextResponse.json({enabled:result.rows[0].enabled},{headers});
 }catch{return NextResponse.json({error:'Nie udało się zapisać ustawienia automatycznej synchronizacji'},{status:503,headers})}
}
