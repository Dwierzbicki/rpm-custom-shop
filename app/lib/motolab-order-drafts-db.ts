import {getDbPool} from './db';
import {ensureNativeAccounts} from './native-customer-db';
import {lockCustomerMutation} from './customer-dashboard';
import {DEFAULT_MOTOLAB_COMMERCIAL,parseMotoLabCommercial} from './motolab-commercial';
import {calculateMotoLabQuote} from './motolab-checkout';
import {orderRequestHash} from './order-idempotency';
import {MOTOLAB_DRAFT_LIMIT,MOTOLAB_DRAFT_PAGE_SIZE,parseMotoLabDraftInput,type MotoLabDraftInput,type MotoLabOrderDraft} from './motolab-order-drafts';
const columns='id::text,period,currency,commercial_revision::text AS revision,base_minor AS "baseMinor",total_minor AS "totalMinor",discount_percent AS "discountPercent",created_at AS "createdAt"';
type Row=Omit<MotoLabOrderDraft,'createdAt'|'status'>&{createdAt:Date;request_hash?:string};
const project=(r:Row):MotoLabOrderDraft=>({id:r.id,period:r.period,currency:r.currency,revision:r.revision,baseMinor:r.baseMinor,totalMinor:r.totalMinor,discountPercent:r.discountPercent,createdAt:r.createdAt.toISOString(),status:'test_only'});
type Result={kind:'created'|'replayed';draft:MotoLabOrderDraft}|{kind:'session'|'conflict'|'price'|'code'|'limit'};
export async function listMotoLabDrafts(customerId:string,before?:string){
 await ensureNativeAccounts();
 const r=await getDbPool().query<Row>(`SELECT ${columns} FROM rpm_motolab_order_drafts WHERE customer_id=$1 AND ($2::bigint IS NULL OR id<$2::bigint) ORDER BY id DESC LIMIT $3`,[customerId,before??null,MOTOLAB_DRAFT_PAGE_SIZE+1]);
 const drafts=r.rows.slice(0,MOTOLAB_DRAFT_PAGE_SIZE).map(project);
 return {drafts,nextBefore:r.rows.length>MOTOLAB_DRAFT_PAGE_SIZE?drafts.at(-1)!.id:null};
}
export async function createMotoLabDraft(customerId:string,token:string|undefined,input:MotoLabDraftInput):Promise<Result>{
 const v=parseMotoLabDraftInput(input);if(!v)throw Error('Invalid MotoLab draft');
 await ensureNativeAccounts();
 const pool=getDbPool();
 await pool.query('CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  if(!await lockCustomerMutation(db,customerId,token)){await db.query('ROLLBACK');return {kind:'session'}}
  const fingerprint=orderRequestHash({period:v.period,code:v.code,expectedRevision:v.expectedRevision,expectedTotalMinor:v.expectedTotalMinor});
  const old=await db.query<Row>(`SELECT ${columns},request_hash FROM rpm_motolab_order_drafts WHERE customer_id=$1 AND request_key=$2`,[customerId,v.requestKey]);
  if(old.rows[0]){
   await db.query('COMMIT');
   return old.rows[0].request_hash===fingerprint?{kind:'replayed',draft:project(old.rows[0])}:{kind:'conflict'};
  }
  const count=await db.query<{n:number}>('SELECT count(*)::int AS n FROM rpm_motolab_order_drafts WHERE customer_id=$1',[customerId]);
  if(count.rows[0].n>=MOTOLAB_DRAFT_LIMIT){await db.query('ROLLBACK');return {kind:'limit'}}
  // Serialize against price updates where a stored configuration exists. Read once and snapshot.
  const stored=await db.query<{data:unknown}>("SELECT data FROM rpm_shop_settings WHERE key='motolab-commercial-v1' FOR SHARE");
  const settings=stored.rows.length?parseMotoLabCommercial(stored.rows[0].data):DEFAULT_MOTOLAB_COMMERCIAL;
  if(!settings)throw Error('Invalid MotoLab settings');
  const clock=await db.query<{now:Date}>('SELECT clock_timestamp() AS now');
  const q=calculateMotoLabQuote(settings,v,clock.rows[0].now);
  if(v.code&&!q.codeAccepted){await db.query('ROLLBACK');return {kind:'code'}}
  if(v.expectedRevision!==q.revision||v.expectedTotalMinor!==q.totalMinor){await db.query('ROLLBACK');return {kind:'price'}}
  const created=await db.query<Row>(`INSERT INTO rpm_motolab_order_drafts(customer_id,request_key,request_hash,period,commercial_revision,base_minor,total_minor,discount_percent,discount_code)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${columns}`,[customerId,v.requestKey,fingerprint,v.period,q.revision,q.baseMinor,q.totalMinor,q.discountPercent,q.codeAccepted?v.code:null]);
  await db.query('COMMIT');return {kind:'created',draft:project(created.rows[0])};
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
