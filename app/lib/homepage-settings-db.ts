import {getDbPool} from './db';
import {HOMEPAGE_HISTORY_PAGE_SIZE,type HomepageHistoryEntry,type HomepageHistoryPage} from './homepage-history';
import {DEFAULT_HOMEPAGE,parseHomepage,homepageMediaRefs,type HomepageSettings} from './homepage-settings';
const ensure=()=>getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
export async function getHomepageSettings():Promise<HomepageSettings>{
 try{
  const result=await getDbPool().query<{data:unknown}>("SELECT data FROM rpm_shop_settings WHERE key='homepage-v1'");
  if(!result.rows.length)return DEFAULT_HOMEPAGE;
  const parsed=parseHomepage(result.rows[0].data);
  if(!parsed)throw Error('Invalid stored homepage settings');
  return parsed;
 }catch(error){if((error as {code?:string})?.code==='42P01')return DEFAULT_HOMEPAGE;throw error}
}
export async function getPublicHomepageSettings():Promise<HomepageSettings>{
 try{const settings=await getHomepageSettings();const refs=homepageMediaRefs(settings.media);return {...settings,media:{...settings.media,library:settings.media.library.filter(url=>refs.includes(url))}}}catch{return DEFAULT_HOMEPAGE}
}
export async function saveHomepageSettings(input:HomepageSettings):Promise<HomepageSettings|null>{
 const validated=parseHomepage(input);if(!validated)throw Error('Invalid homepage settings');
 const next=parseHomepage({...validated,revision:validated.revision+1});if(!next)throw Error('Homepage revision exhausted');
 await ensure();
 // A stale tab must not overwrite a newer publication. Both branches are atomic.
 const result=validated.revision===0
  ?await getDbPool().query("INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES('homepage-v1',$1::jsonb,NOW()) ON CONFLICT(key) DO NOTHING RETURNING key",[JSON.stringify(next)])
  :await getDbPool().query(`WITH previous AS MATERIALIZED (
    SELECT key,data,updated_at FROM rpm_shop_settings WHERE key='homepage-v1' AND data->>'revision'=$2 FOR UPDATE
   ), changed AS (
    UPDATE rpm_shop_settings s SET data=$1::jsonb,updated_at=NOW() FROM previous p
    WHERE s.key=p.key AND s.data->>'revision'=$2 RETURNING s.key
   ), archived AS (
    INSERT INTO rpm_shop_settings(key,data,updated_at)
    SELECT 'homepage-history-v1:'||$2,p.data,p.updated_at FROM previous p CROSS JOIN changed
    RETURNING key
   ) SELECT key FROM archived`,[JSON.stringify(next),String(validated.revision)]);
 return result.rowCount===1?next:null;
}

/** Only archived snapshots and the current published row. No writes on history reads.
 * A previous publication is archived in the same SQL statement as its replacement.
 * The current row acts as the newest immutable snapshot until it is replaced.
 */
export async function getHomepageHistory(before?:number):Promise<HomepageHistoryPage>{
 const limit=HOMEPAGE_HISTORY_PAGE_SIZE;
 try{
  const result=await getDbPool().query<{key:string;data:unknown;updated_at:Date}>(`SELECT key,data,updated_at FROM rpm_shop_settings
   WHERE (key='homepage-v1' OR key ~ '^homepage-history-v1:[0-9]+$')
   AND CASE WHEN key='homepage-v1' OR key ~ '^homepage-history-v1:[0-9]+$'
    THEN (data->>'revision')::bigint < $1::bigint ELSE FALSE END
   ORDER BY (data->>'revision')::bigint DESC LIMIT $2`,[String(before??Number.MAX_SAFE_INTEGER),limit+1]);
  const entries:HomepageHistoryEntry[]=result.rows.slice(0,limit).map(row=>{
   const homepage=parseHomepage(row.data);
   if(!homepage||homepage.revision<1||(row.key!=='homepage-v1'&&row.key!=='homepage-history-v1:'+homepage.revision))throw Error('Invalid homepage history');
   return {homepage,publishedAt:row.updated_at.toISOString(),current:row.key==='homepage-v1'};
  });
  return {entries,nextBefore:result.rows.length>limit?entries.at(-1)!.homepage.revision:null};
 }catch(error){if((error as {code?:string})?.code==='42P01')return {entries:[],nextBefore:null};throw error}
}
