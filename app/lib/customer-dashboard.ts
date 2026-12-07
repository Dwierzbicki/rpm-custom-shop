import {createHash} from 'node:crypto';
import {getDbPool} from './db';
import {ensureNativeAccounts,nativeCustomer} from './native-customer-db';
import {SESSION_COOKIE} from './native-auth-security';
export function customerSessionToken(request:Request){return request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+'='))?.slice(SESSION_COOKIE.length+1)}
export async function accountFromRequest(request:Request){
 const token=customerSessionToken(request);
 return process.env.CUSTOMER_ACCOUNTS_ENABLED==='1'&&token?await nativeCustomer(token):null;
}
let setup:Promise<unknown>|undefined;
export async function ensureDashboard(){
 await ensureNativeAccounts();
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_orders (id BIGSERIAL PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_orders_account_idx ON rpm_orders ((customer->>'accountId'),id DESC);
 CREATE TABLE IF NOT EXISTS rpm_customer_garage (customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE, item_key text NOT NULL, item jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT NOW(), PRIMARY KEY(customer_id,item_key));
 CREATE TABLE IF NOT EXISTS rpm_customer_profile (customer_id bigint PRIMARY KEY REFERENCES rpm_native_customers(id) ON DELETE CASCADE, details jsonb NOT NULL DEFAULT '{}')`);
 try{await setup}catch(e){setup=undefined;throw e}
}
export type GarageItem={productId:number;sku:string;name:string;qty:number;unitPrice:number;options:Record<string,string>;supplier?:boolean};
export function garageKey(item:GarageItem){return createHash('sha256').update(JSON.stringify([item.supplier?'supplier':'manual',item.sku,Object.entries(item.options).sort(([a],[b])=>a.localeCompare(b))])).digest('hex')}
export async function saveGarage(id:string,item:GarageItem){
 await ensureDashboard();const db=await getDbPool().connect();
 try{await db.query('BEGIN');const row=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[id]);if(!row.rowCount){await db.query('ROLLBACK');return false}
 const key=garageKey(item);
 const result=await db.query(`INSERT INTO rpm_customer_garage(customer_id,item_key,item) SELECT $1,$2,$3::jsonb WHERE (SELECT count(*) FROM rpm_customer_garage WHERE customer_id=$1)<100 OR EXISTS(SELECT 1 FROM rpm_customer_garage WHERE customer_id=$1 AND item_key=$2) ON CONFLICT(customer_id,item_key) DO UPDATE SET item=EXCLUDED.item RETURNING item_key`,[id,key,JSON.stringify(item)]);
 await db.query('COMMIT');return !!result.rowCount;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function loadDashboard(id:string,page=1){
 await ensureDashboard();const db=getDbPool();
 const [orders,stats,garage,profile,sessions]=await Promise.all([
 db.query(`SELECT id::text,status,total::float8 AS total,created_at,items,customer->'payment'->>'status' AS payment,customer->'lifecycle'->>'carrier' AS carrier,customer->'lifecycle'->>'tracking' AS tracking,customer->'lifecycle'->>'leadTime' AS lead_time FROM rpm_orders WHERE customer->>'accountId'=$1 ORDER BY id DESC LIMIT 20 OFFSET $2`,[id,(page-1)*20]),
 db.query(`SELECT count(*)::int AS orders,count(*) FILTER(WHERE status NOT IN ('cancelled','completed'))::int AS open,count(*) FILTER(WHERE status='completed')::int AS completed,COALESCE(sum(total) FILTER(WHERE status<>'cancelled' AND customer->'payment'->>'status'='paid'),0)::float8 AS spent,COALESCE(sum(CASE WHEN status<>'cancelled' AND customer->'payment'->>'status'='paid' THEN (SELECT COALESCE(sum(CASE WHEN jsonb_typeof(i->'qty')='number' THEN (i->>'qty')::numeric ELSE 0 END),0) FROM jsonb_array_elements(items) i) ELSE 0 END),0)::float8 AS purchased FROM rpm_orders WHERE customer->>'accountId'=$1`,[id]),
 db.query('SELECT item_key AS key,item,created_at FROM rpm_customer_garage WHERE customer_id=$1 ORDER BY created_at DESC',[id]),
 db.query('SELECT details FROM rpm_customer_profile WHERE customer_id=$1',[id]),
 db.query('SELECT count(*)::int AS count FROM rpm_native_sessions WHERE customer_id=$1 AND expires_at>NOW()',[id])
 ]);
 return {orders:orders.rows,stats:stats.rows[0],garage:garage.rows,profile:profile.rows[0]?.details??{},sessions:sessions.rows[0].count,page};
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
