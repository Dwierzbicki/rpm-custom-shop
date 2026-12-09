import {createHash} from 'node:crypto';
import {getDbPool} from './db';
import {ensureNativeAccounts,nativeCustomer} from './native-customer-db';
import {SESSION_COOKIE,validToken,tokenHash} from './native-auth-security';
import type {PoolClient} from 'pg';
import type {GarageSetup} from './garage-setup';
import type {GarageDynoRun,GarageDynoSummary} from './garage-dyno';
export function customerSessionToken(request:Request){return request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+'='))?.slice(SESSION_COOKIE.length+1)}
export async function accountFromRequest(request:Request){
 const token=customerSessionToken(request);
 return process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'&&token?await nativeCustomer(token):null;
}
// Caller owns a transaction. Serialize customer writes with account block/reset/logout.
export async function lockCustomerMutation(db:PoolClient,id:string,token:string|undefined){
 if(!validToken(token))return false;
 const owner=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[id]);if(!owner.rowCount)return false;
 const session=await db.query('SELECT 1 FROM rpm_native_sessions WHERE customer_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()',[id,tokenHash(token)]);return !!session.rowCount;
}
let setup:Promise<unknown>|undefined;
export async function ensureDashboard(){
 await ensureNativeAccounts();
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_orders (id BIGSERIAL PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_orders_account_idx ON rpm_orders ((customer->>'accountId'),id DESC);
 CREATE TABLE IF NOT EXISTS rpm_customer_garage (customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE, item_key text NOT NULL, item jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT NOW(), PRIMARY KEY(customer_id,item_key));
 CREATE TABLE IF NOT EXISTS rpm_customer_vehicles (id uuid PRIMARY KEY,customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE,make varchar(60) NOT NULL,model varchar(80) NOT NULL,engine varchar(80) NOT NULL DEFAULT '',year integer CHECK(year BETWEEN 1886 AND 2200),current_power integer CHECK(current_power BETWEEN 1 AND 5000),target_power integer CHECK(target_power BETWEEN 1 AND 5000),created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_customer_vehicles_owner ON rpm_customer_vehicles(customer_id,created_at DESC,id);
 ALTER TABLE rpm_customer_vehicles ADD COLUMN IF NOT EXISTS next_setup_version integer NOT NULL DEFAULT 1;
 CREATE TABLE IF NOT EXISTS rpm_customer_setups(id uuid PRIMARY KEY,vehicle_id uuid NOT NULL REFERENCES rpm_customer_vehicles(id) ON DELETE CASCADE,version integer NOT NULL CHECK(version>0),title varchar(80) NOT NULL,fields jsonb NOT NULL,boost_bar numeric CHECK(boost_bar BETWEEN 0 AND 10),compression_ratio numeric CHECK(compression_ratio BETWEEN 4 AND 20),parts jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW(),UNIQUE(vehicle_id,version));
 CREATE TABLE IF NOT EXISTS rpm_customer_dyno_runs(id uuid PRIMARY KEY,setup_id uuid NOT NULL REFERENCES rpm_customer_setups(id) ON DELETE CASCADE,data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_customer_dyno_runs_setup ON rpm_customer_dyno_runs(setup_id,created_at DESC,id);
 CREATE TABLE IF NOT EXISTS rpm_partner_jobs(id bigserial PRIMARY KEY,customer_id bigint REFERENCES rpm_native_customers(id) ON DELETE RESTRICT,setup_id uuid REFERENCES rpm_customer_setups(id) ON DELETE SET NULL,status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','ready','sent','scheduled','completed','cancelled')),data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW()); ALTER TABLE rpm_partner_jobs ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES rpm_native_customers(id) ON DELETE RESTRICT; UPDATE rpm_partner_jobs j SET customer_id=v.customer_id FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE j.setup_id=s.id AND j.customer_id IS NULL; CREATE INDEX IF NOT EXISTS rpm_partner_jobs_customer ON rpm_partner_jobs(customer_id,id DESC); CREATE INDEX IF NOT EXISTS rpm_partner_jobs_status ON rpm_partner_jobs(status,id DESC); CREATE TABLE IF NOT EXISTS rpm_partner_results(job_id bigint PRIMARY KEY REFERENCES rpm_partner_jobs(id) ON DELETE CASCADE,run_id uuid REFERENCES rpm_customer_dyno_runs(id) ON DELETE SET NULL,data jsonb NOT NULL,chart bytea CHECK(chart IS NULL OR octet_length(chart)<=2097152),created_at timestamptz NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS rpm_partner_job_events(id bigserial PRIMARY KEY,job_id bigint NOT NULL REFERENCES rpm_partner_jobs(id) ON DELETE CASCADE,action text NOT NULL,previous text,next text,reason text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT NOW()); CREATE INDEX IF NOT EXISTS rpm_partner_job_events_job ON rpm_partner_job_events(job_id,id DESC);
 ALTER TABLE rpm_partner_results ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
 CREATE TABLE IF NOT EXISTS rpm_partner_result_history(job_id bigint NOT NULL REFERENCES rpm_partner_jobs(id) ON DELETE CASCADE,revision integer NOT NULL,data jsonb NOT NULL,chart bytea CHECK(chart IS NULL OR octet_length(chart)<=2097152),created_at timestamptz NOT NULL,corrected_at timestamptz NOT NULL DEFAULT NOW(),reason varchar(500) NOT NULL,PRIMARY KEY(job_id,revision));
 CREATE TABLE IF NOT EXISTS rpm_dyno_reviews(job_id bigint PRIMARY KEY REFERENCES rpm_partner_results(job_id) ON DELETE CASCADE,setup_id uuid REFERENCES rpm_customer_setups(id) ON DELETE CASCADE,state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected')),technical jsonb NOT NULL,permission_at timestamptz NOT NULL DEFAULT NOW(),reviewed_at timestamptz,reason varchar(500) NOT NULL DEFAULT ''); CREATE INDEX IF NOT EXISTS rpm_dyno_reviews_state ON rpm_dyno_reviews(state,permission_at DESC); ALTER TABLE rpm_dyno_reviews ADD COLUMN IF NOT EXISTS source_revision integer NOT NULL DEFAULT 1; 
 ALTER TABLE rpm_dyno_reviews ADD COLUMN IF NOT EXISTS permission_basis varchar(20) NOT NULL DEFAULT '';
 ALTER TABLE rpm_dyno_reviews ADD COLUMN IF NOT EXISTS permission_ref varchar(160) NOT NULL DEFAULT '';
 ALTER TABLE rpm_dyno_reviews ADD COLUMN IF NOT EXISTS permission_version varchar(40) NOT NULL DEFAULT '';
 ALTER TABLE rpm_dyno_reviews ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz;
 CREATE TABLE IF NOT EXISTS rpm_dyno_review_events(id bigserial PRIMARY KEY,job_id bigint NOT NULL REFERENCES rpm_partner_jobs(id) ON DELETE CASCADE,action text NOT NULL,source_revision integer NOT NULL,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_dyno_review_events_job ON rpm_dyno_review_events(job_id,id DESC);
 CREATE TABLE IF NOT EXISTS rpm_customer_dyno_preferences(customer_id bigint PRIMARY KEY REFERENCES rpm_native_customers(id) ON DELETE CASCADE,paused_at timestamptz NOT NULL DEFAULT NOW());
 CREATE TABLE IF NOT EXISTS rpm_customer_profile (customer_id bigint PRIMARY KEY REFERENCES rpm_native_customers(id) ON DELETE CASCADE, details jsonb NOT NULL DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS rpm_customer_privacy_requests (id bigserial PRIMARY KEY,customer_id bigint NOT NULL,kind text NOT NULL CHECK(kind IN ('access','closure')),created_at timestamptz NOT NULL DEFAULT NOW(),resolved_at timestamptz, resolution text);
 CREATE UNIQUE INDEX IF NOT EXISTS rpm_customer_privacy_open ON rpm_customer_privacy_requests(customer_id,kind) WHERE resolved_at IS NULL;
 CREATE TABLE IF NOT EXISTS rpm_customer_notifications (id bigserial PRIMARY KEY,customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE,order_id bigint NOT NULL REFERENCES rpm_orders(id) ON DELETE CASCADE,revision integer NOT NULL CHECK(revision>=0),kind text NOT NULL CHECK(kind IN ('new','confirmed','paid','processing','shipped','completed','cancelled','refunded')),created_at timestamptz NOT NULL DEFAULT NOW(),read_at timestamptz,UNIQUE(order_id,revision));
 CREATE INDEX IF NOT EXISTS rpm_customer_notifications_list ON rpm_customer_notifications(customer_id,id DESC);
 CREATE INDEX IF NOT EXISTS rpm_customer_notifications_unread ON rpm_customer_notifications(customer_id,id DESC) WHERE read_at IS NULL;
 CREATE INDEX IF NOT EXISTS rpm_partner_jobs_setup_idx ON rpm_partner_jobs(setup_id) WHERE setup_id IS NOT NULL;
 CREATE INDEX IF NOT EXISTS rpm_partner_results_run_idx ON rpm_partner_results(run_id) WHERE run_id IS NOT NULL;
 CREATE INDEX IF NOT EXISTS rpm_dyno_reviews_setup_idx ON rpm_dyno_reviews(setup_id) WHERE setup_id IS NOT NULL;
 CREATE INDEX IF NOT EXISTS rpm_customer_privacy_history_idx ON rpm_customer_privacy_requests(customer_id,id DESC);
 CREATE INDEX IF NOT EXISTS rpm_customer_privacy_open_date_idx ON rpm_customer_privacy_requests(created_at,id) WHERE resolved_at IS NULL`);
 try{await setup}catch(e){setup=undefined;throw e}
}
export type GarageItem={productId:number;sku:string;name:string;qty:number;unitPrice:number;options:Record<string,string>;supplier?:boolean};
export function garageKey(item:GarageItem){return createHash('sha256').update(JSON.stringify([item.supplier?'supplier':'manual',item.sku,Object.entries(item.options).sort(([a],[b])=>a.localeCompare(b))])).digest('hex')}
export async function saveGarage(id:string,item:GarageItem,token:string|undefined){
 await ensureDashboard();const db=await getDbPool().connect();
 try{await db.query('BEGIN');if(!await lockCustomerMutation(db,id,token)){await db.query('ROLLBACK');return false}
 const key=garageKey(item);
 const result=await db.query(`INSERT INTO rpm_customer_garage(customer_id,item_key,item) SELECT $1,$2,$3::jsonb WHERE (SELECT count(*) FROM rpm_customer_garage WHERE customer_id=$1)<100 OR EXISTS(SELECT 1 FROM rpm_customer_garage WHERE customer_id=$1 AND item_key=$2) ON CONFLICT(customer_id,item_key) DO UPDATE SET item=EXCLUDED.item RETURNING item_key`,[id,key,JSON.stringify(item)]);
 await db.query('COMMIT');return !!result.rowCount;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
async function listVehicles(id:string){
 const r=await getDbPool().query('SELECT id::text,make,model,engine,year,current_power AS "currentPower",target_power AS "targetPower" FROM rpm_customer_vehicles WHERE customer_id=$1 ORDER BY created_at DESC,id',[id]);
 return r.rows;
}
export async function listCustomerSetups(customerId:string,vehicleId?:string):Promise<GarageSetup[]>{
 await ensureDashboard();
 const r=await getDbPool().query(`SELECT s.id::text,s.vehicle_id::text AS "vehicleId",s.version,s.title,s.fields,s.boost_bar::float8 AS "boostBar",s.compression_ratio::float8 AS "compressionRatio",s.parts,s.created_at AS "createdAt" FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1 `+(vehicleId?'AND v.id=$2 ':'')+'ORDER BY s.vehicle_id,s.version DESC',vehicleId?[customerId,vehicleId]:[customerId]);
 return r.rows;
}
// Explicit public projection: database JSON may gain internal fields independently of the API.
function publicDynoFields(data:GarageDynoRun){
 const {title,basis,powerPs,torqueNm,powerRpm,torqueRpm,boostBar,fuel,dyno,correction,inconsistentPoints,provenance}=data;
 return {title,basis,powerPs,torqueNm,powerRpm,torqueRpm,boostBar,fuel,dyno,correction,inconsistentPoints,...(provenance==='partner-reported'?{provenance}:{})};
}
function publicDynoMeasurement(data:GarageDynoRun){
 const measurement=data.measurement;
 if(!measurement||!['csv','manual-transcription'].includes(measurement.source)||!Array.isArray(measurement.points))return null;
 return {source:measurement.source,points:measurement.points.map(({rpm,powerPs,torqueNm})=>({rpm,powerPs,torqueNm}))};
}
// Only requested setup has measurement points in normal customer API; admin detail uses summaries.
export async function listCustomerDynoRuns(customerId:string,setupId?:string):Promise<GarageDynoRun[]>{
 await ensureDashboard();
 const r=await getDbPool().query(`SELECT r.id::text,r.setup_id::text AS "setupId",r.created_at AS "createdAt",r.data FROM rpm_customer_dyno_runs r JOIN rpm_customer_setups s ON s.id=r.setup_id JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1 `+(setupId?'AND r.setup_id=$2 ':'')+'ORDER BY r.created_at DESC,r.id',setupId?[customerId,setupId]:[customerId]);
 return r.rows.map(({id,setupId,createdAt,data})=>({...publicDynoFields(data),measurement:publicDynoMeasurement(data),id,setupId,createdAt}));
}
export async function listCustomerDynoSummaries(customerId:string):Promise<GarageDynoSummary[]>{
 await ensureDashboard();
 const r=await getDbPool().query(`SELECT r.id::text,r.setup_id::text AS "setupId",r.created_at AS "createdAt",r.data-'measurement' AS data,CASE WHEN jsonb_typeof(r.data->'measurement')='object' THEN 'csv' ELSE 'declared' END AS source FROM rpm_customer_dyno_runs r JOIN rpm_customer_setups s ON s.id=r.setup_id JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1 ORDER BY r.created_at DESC,r.id`,[customerId]);
 return r.rows.map(({id,setupId,createdAt,data,source})=>({...publicDynoFields(data),id,setupId,createdAt,source}));
}
export async function loadDashboard(id:string,page=1){
 await ensureDashboard();const db=getDbPool();
 const [orders,stats,garage,profile,sessions,privacy,vehicles,setups,dynoRuns]=await Promise.all([
 db.query(`SELECT id::text,status,total::float8 AS total,created_at,items,customer->'payment'->>'status' AS payment,customer->'lifecycle'->>'carrier' AS carrier,customer->'lifecycle'->>'tracking' AS tracking,customer->'lifecycle'->>'leadTime' AS lead_time FROM rpm_orders WHERE customer->>'accountId'=$1 ORDER BY id DESC LIMIT 20 OFFSET $2`,[id,(page-1)*20]),
 db.query(`SELECT count(*)::int AS orders,count(*) FILTER(WHERE status NOT IN ('cancelled','completed'))::int AS open,count(*) FILTER(WHERE status='completed')::int AS completed,COALESCE(sum(total) FILTER(WHERE status<>'cancelled' AND customer->'payment'->>'status'='paid'),0)::float8 AS spent,COALESCE(sum(CASE WHEN status<>'cancelled' AND customer->'payment'->>'status'='paid' THEN (SELECT COALESCE(sum(CASE WHEN jsonb_typeof(i->'qty')='number' THEN (i->>'qty')::numeric ELSE 0 END),0) FROM jsonb_array_elements(items) i) ELSE 0 END),0)::float8 AS purchased FROM rpm_orders WHERE customer->>'accountId'=$1`,[id]),
 db.query('SELECT item_key AS key,item,created_at FROM rpm_customer_garage WHERE customer_id=$1 ORDER BY created_at DESC',[id]),
 db.query('SELECT details FROM rpm_customer_profile WHERE customer_id=$1',[id]),
 db.query('SELECT count(*)::int AS count FROM rpm_native_sessions WHERE customer_id=$1 AND expires_at>NOW()',[id]),
 db.query('SELECT id::text,kind,created_at,resolved_at FROM rpm_customer_privacy_requests WHERE customer_id=$1 ORDER BY id DESC LIMIT 20',[id]),listVehicles(id),listCustomerSetups(id),listCustomerDynoSummaries(id)
 ]);
 return {orders:orders.rows,stats:stats.rows[0],garage:garage.rows,vehicles,setups,dynoRuns,profile:profile.rows[0]?.details??{},sessions:sessions.rows[0].count,privacy:privacy.rows,page};
}
export function normalizeProfile(input:unknown){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const data=input as Record<string,unknown>,result:Record<string,string>={};
 for(const [key,max] of Object.entries({name:80,phone:30,address:240,postalCode:20,city:120,company:160,nip:10})){
 const v=data[key]??'';if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v))return null;result[key]=v.trim();
 }
 if(result.nip&&!/^\d{10}$/.test(result.nip))return null;
 return result;
}

export async function exportAccount(id:string){
 await ensureDashboard();const db=getDbPool();
 const [account,profile,garage,orders,requests,notifications,vehicles,setups,dynoRuns,partnerJobs,dynoPreference,partnerHistory,motolabGrants,motolabOrderDrafts]=await Promise.all([
 db.query('SELECT id::text,email,display_name,verified_at,password_changed_at,last_login_at,terms_version,terms_accepted_at FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL',[id]),
 db.query('SELECT details FROM rpm_customer_profile WHERE customer_id=$1',[id]),
 db.query(`SELECT jsonb_build_object('productId',item->'productId','sku',item->'sku','name',item->'name','qty',item->'qty','unitPrice',item->'unitPrice','options',COALESCE(item->'options','{}'::jsonb),'supplier',COALESCE(item->'supplier','false'::jsonb)) AS item,created_at FROM rpm_customer_garage WHERE customer_id=$1 ORDER BY created_at`,[id]),
 db.query(`SELECT id::text,status,total::float8 AS total,created_at,(SELECT COALESCE(jsonb_agg(jsonb_build_object('sku',i->'sku','name',i->'name','qty',i->'qty','unitPrice',i->'unitPrice','options',COALESCE(i->'options','{}'::jsonb)) ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(items) WITH ORDINALITY AS line(i,n)) AS items,jsonb_build_object('language',customer->'language','type',customer->'type','name',customer->'name','email',customer->'email','phone',customer->'phone','company',customer->'company','nip',customer->'nip','city',customer->'city','postalCode',customer->'postalCode','address',customer->'address','notes',customer->'notes','shipping',jsonb_build_object('method',customer->'shipping'->'method','cost',customer->'shipping'->'cost'),'payment',jsonb_build_object('method',customer->'payment'->'method','status',customer->'payment'->'status')) AS customer,customer->'lifecycle'->>'carrier' AS carrier,customer->'lifecycle'->>'tracking' AS tracking FROM rpm_orders WHERE customer->>'accountId'=$1 ORDER BY id`,[id]),
 db.query('SELECT id::text,kind,created_at,resolved_at FROM rpm_customer_privacy_requests WHERE customer_id=$1 ORDER BY id',[id]),
 db.query("SELECT n.order_id::text,n.kind,n.created_at,n.read_at FROM rpm_customer_notifications n JOIN rpm_orders o ON o.id=n.order_id AND o.customer->>'accountId'=n.customer_id::text WHERE n.customer_id=$1 ORDER BY n.id",[id]),listVehicles(id),listCustomerSetups(id),listCustomerDynoRuns(id),db.query(`SELECT j.id::text,j.status,j.created_at,jsonb_build_object('partner',j.data->'partner','service',j.data->'service','vehicle',j.data->'vehicle','engine',j.data->'engine','setupVersion',j.data->'setupVersion','technical',j.data->'technical','scope',j.data->'scope','targetPower',j.data->'targetPower','appointment',j.data->'appointment') AS job,CASE WHEN r.job_id IS NULL THEN NULL ELSE jsonb_build_object('revision',r.revision,'powerPs',r.data->'powerPs','torqueNm',r.data->'torqueNm','basis',r.data->'basis','powerRpm',r.data->'powerRpm','torqueRpm',r.data->'torqueRpm','boostBar',r.data->'boostBar','fuel',r.data->'fuel','dyno',r.data->'dyno','correction',r.data->'correction','measurement',r.data->'measurement','hasChart',r.chart IS NOT NULL) END AS result FROM rpm_partner_jobs j LEFT JOIN rpm_partner_results r ON r.job_id=j.id WHERE j.customer_id=$1 ORDER BY j.id`,[id]),db.query('SELECT paused_at FROM rpm_customer_dyno_preferences WHERE customer_id=$1',[id]),db.query(`SELECT h.job_id::text AS "jobId",h.revision,h.created_at AS "createdAt",h.corrected_at AS "correctedAt",h.chart IS NOT NULL AS "hasChart",jsonb_build_object('title',h.data->'title','powerPs',h.data->'powerPs','torqueNm',h.data->'torqueNm','basis',h.data->'basis','powerRpm',h.data->'powerRpm','torqueRpm',h.data->'torqueRpm','boostBar',h.data->'boostBar','fuel',h.data->'fuel','dyno',h.data->'dyno','correction',h.data->'correction','measurement',h.data->'measurement','inconsistentPoints',h.data->'inconsistentPoints') AS result FROM rpm_partner_result_history h JOIN rpm_partner_jobs j ON j.id=h.job_id WHERE j.customer_id=$1 ORDER BY h.job_id,h.revision`,[id]),db.query('SELECT id::text AS version,action,days,expires_at AS "expiresAt",created_at AS "changedAt" FROM rpm_motolab_grants WHERE customer_id=$1 ORDER BY id',[id]),db.query('SELECT id::text,period,currency,commercial_revision::text,base_minor,total_minor,discount_percent,discount_code,created_at FROM rpm_motolab_order_drafts WHERE customer_id=$1 ORDER BY id',[id])
 ]);
 if(!account.rowCount)return null;
 return {format:'my-rpm-export-v1',exportedAt:new Date().toISOString(),account:account.rows[0],profile:normalizeProfile(profile.rows[0]?.details??{})??{},garage:garage.rows,vehicles,setups,dynoRuns,partnerJobs:partnerJobs.rows,partnerResultHistory:partnerHistory.rows,motolabGrants:motolabGrants.rows,motolabOrderDrafts:motolabOrderDrafts.rows,dynoUsagePausedAt:dynoPreference.rows[0]?.paused_at??null,orders:orders.rows,privacyRequests:requests.rows,notifications:notifications.rows};
}
export async function submitPrivacyRequest(id:string,kind:'access'|'closure',token:string|undefined){
 await ensureDashboard();const db=await getDbPool().connect();try{await db.query('BEGIN');if(!await lockCustomerMutation(db,id,token)){await db.query('ROLLBACK');return null}
 await db.query("INSERT INTO rpm_customer_privacy_requests(customer_id,kind) VALUES($1,$2) ON CONFLICT(customer_id,kind) WHERE resolved_at IS NULL DO NOTHING",[id,kind]);
 const r=await db.query('SELECT id::text,created_at FROM rpm_customer_privacy_requests WHERE customer_id=$1 AND kind=$2 AND resolved_at IS NULL',[id,kind]);await db.query('COMMIT');return r.rows[0]??null;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}

// Customer-facing read models intentionally exclude admin analytics and internal workflow history.
export const customerAccountViews=['orders','garage','profile','security','settings','checkout','notifications'] as const;
export type CustomerAccountView=typeof customerAccountViews[number];
export async function loadCustomerView(id:string,view:CustomerAccountView,page=1){
 await ensureDashboard();const db=getDbPool();
 switch(view){
 case 'orders':{
  const result=await db.query(`SELECT id::text,status,total::float8 AS total,created_at,
   CASE WHEN customer->'payment'->>'status'='paid' THEN total::float8 WHEN customer->'payment'->>'status' IN ('pending','refunded') THEN 0::float8 ELSE NULL END AS paid_total,
   CASE WHEN customer->'payment'->>'status'='refunded' THEN total::float8 ELSE 0::float8 END AS refunded_total,
   customer->'payment'->>'status' AS payment,
   customer->'lifecycle'->>'carrier' AS carrier,customer->'lifecycle'->>'tracking' AS tracking,customer->'lifecycle'->>'leadTime' AS lead_time,
   (SELECT COALESCE(jsonb_agg(jsonb_build_object('sku',i->'sku','name',i->'name','qty',i->'qty','unitPrice',i->'unitPrice','options',COALESCE(i->'options','{}'::jsonb)) ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(items) WITH ORDINALITY AS line(i,n)) AS items
   FROM rpm_orders WHERE customer->>'accountId'=$1 ORDER BY id DESC LIMIT 21 OFFSET $2`,[id,(page-1)*20]);
  return {orders:result.rows.slice(0,20),hasMore:result.rows.length>20,page};
 }
 case 'garage':{
  const r=await db.query("SELECT item_key AS key,jsonb_build_object('productId',item->'productId','sku',item->'sku','name',item->'name','qty',item->'qty','unitPrice',item->'unitPrice','options',COALESCE(item->'options','{}'::jsonb),'supplier',COALESCE(item->'supplier','false'::jsonb)) AS item FROM rpm_customer_garage WHERE customer_id=$1 ORDER BY created_at DESC",[id]);return {garage:r.rows,vehicles:await listVehicles(id)};
 }
 case 'profile':case 'checkout':{
  const r=await db.query('SELECT details FROM rpm_customer_profile WHERE customer_id=$1',[id]);return {profile:normalizeProfile(r.rows[0]?.details??{})??{}};
 }
 case 'security':case 'notifications':return {};
 case 'settings':{
  const r=await db.query('SELECT id::text,kind,created_at,resolved_at FROM rpm_customer_privacy_requests WHERE customer_id=$1 ORDER BY id DESC LIMIT 20',[id]);const pref=await db.query('SELECT paused_at FROM rpm_customer_dyno_preferences WHERE customer_id=$1',[id]);return {privacy:r.rows,dynoUsagePaused:!!pref.rowCount};
 }
 }
}

export async function pauseCustomerDynoUsage(id:string,token:string|undefined){
 await ensureDashboard();const db=await getDbPool().connect();try{await db.query('BEGIN');if(!await lockCustomerMutation(db,id,token)){await db.query('ROLLBACK');return false}await db.query('INSERT INTO rpm_customer_dyno_preferences(customer_id) VALUES($1) ON CONFLICT(customer_id) DO NOTHING',[id]);const r=await db.query(`UPDATE rpm_dyno_reviews d SET state='rejected',withdrawn_at=NOW(),reviewed_at=NOW(),reason='Klient wstrzymał wykorzystanie danych.' FROM rpm_partner_jobs j WHERE j.id=d.job_id AND j.customer_id=$1 AND d.withdrawn_at IS NULL RETURNING d.job_id,d.source_revision`,[id]);for(const x of r.rows)await db.query("INSERT INTO rpm_dyno_review_events(job_id,action,source_revision) VALUES($1,'customer_pause',$2)",[x.job_id,x.source_revision]);await db.query('COMMIT');return true}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}}
