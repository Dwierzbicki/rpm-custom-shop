import {createHash} from 'node:crypto';
import {getDbPool} from './db';
let setup:Promise<unknown>|undefined;
// Shared persistent fixed-window limiter. Store hashes, not raw IP addresses.
export async function allowPublicRequest(request:Request,scope:string,limit:number,seconds:number):Promise<boolean>{
 const forwarded=request.headers.get('x-forwarded-for')?.split(',').map(x=>x.trim()).filter(Boolean).at(-1);
 const ip=(request.headers.get('cf-connecting-ip')||forwarded||'unknown').slice(0,128);
 const key=createHash('sha256').update(scope+':'+ip).digest('hex');
 const bucket=Math.floor(Date.now()/1000/seconds)*seconds;
 const db=getDbPool();
 setup??=db.query('CREATE TABLE IF NOT EXISTS rpm_public_rate_limits (key text NOT NULL, bucket bigint NOT NULL, hits integer NOT NULL, PRIMARY KEY(key,bucket))');
 try{await setup}catch(e){setup=undefined;throw e}
 const r=await db.query<{hits:number}>('INSERT INTO rpm_public_rate_limits(key,bucket,hits) VALUES($1,$2,1) ON CONFLICT(key,bucket) DO UPDATE SET hits=LEAST(rpm_public_rate_limits.hits::bigint+1,2147483647)::int RETURNING hits',[key,bucket]);
 // Occasional bounded cleanup, no identifiers are logged.
 if(Math.random()<0.02)await db.query('DELETE FROM rpm_public_rate_limits WHERE bucket<$1',[Math.floor(Date.now()/1000)-86400]).catch(()=>{});
 return Number(r.rows[0]?.hits)<=limit;
}
