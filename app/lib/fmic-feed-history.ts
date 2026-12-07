import {getDbPool} from './db';
export function configuredFeedUrl(){
 const raw=process.env.FMIC_FEED_URL;if(!raw)throw Error('Brak konfiguracji feedu');
 const url=new URL(raw);if(url.origin!=='https://fmic.eu'||url.username||url.password)throw Error('Niedozwolony adres feedu');
 return url;
}
export async function setupFeedHistory(){
 await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_feed_history (
 id integer PRIMARY KEY CHECK(id=1), imported_at timestamptz NOT NULL, sha256 text NOT NULL,
 previous_sha256 text, bytes bigint NOT NULL, imported integer NOT NULL,
 etag text, last_modified text
 );
 CREATE TABLE IF NOT EXISTS rpm_fmic_sync_state (
 id integer PRIMARY KEY CHECK(id=1), last_attempt_at timestamptz NOT NULL,
 finished_at timestamptz, status text NOT NULL, message text, imported integer
 );
 CREATE TABLE IF NOT EXISTS rpm_fmic_sync_config (id integer PRIMARY KEY CHECK(id=1),enabled boolean NOT NULL DEFAULT false,updated_at timestamptz NOT NULL DEFAULT NOW());
 INSERT INTO rpm_fmic_sync_config(id,enabled) VALUES(1,false) ON CONFLICT DO NOTHING`);
}
export function feedHeaders(headers:Headers){
 return {etag:headers.get('etag')?.slice(0,512)||null,lastModified:headers.get('last-modified')?.slice(0,128)||null};
}
export function compareFeedHeaders(saved:{etag:string|null;last_modified:string|null}|undefined,current:{etag:string|null;lastModified:string|null}){
 if(!saved)return 'no-baseline';
 if(saved.etag&&current.etag)return saved.etag===current.etag?'same-marker':'changed-marker';
 if(saved.last_modified&&current.lastModified)return saved.last_modified===current.lastModified?'same-marker':'changed-marker';
 return 'unknown';
}
