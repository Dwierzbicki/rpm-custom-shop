import {getDbPool} from './db';
let setup:Promise<unknown>|undefined;
export async function ensureManifoldInquiries(){
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_manifold_inquiries(
 id BIGSERIAL PRIMARY KEY, request_key UUID UNIQUE NOT NULL, request_hash TEXT NOT NULL,
 customer JSONB NOT NULL, configuration JSONB NOT NULL, price NUMERIC(14,2) NOT NULL CHECK(price>0),
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`).catch(e=>{setup=undefined;throw e});
 await setup;
}
