import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {catalogBudgetState} from '../../../lib/catalog-query-budget';
import {operationalSnapshot} from '../../../lib/operational-metrics';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(){
 const start=performance.now();let database={ok:false,ms:0,bytes:null as number|null};
 let pool={total:0,idle:0,waiting:0};
 try{
  const db=getDbPool();pool={total:db.totalCount,idle:db.idleCount,waiting:db.waitingCount};
  const client=await db.connect();let broken=false;
  try{
   await client.query('BEGIN READ ONLY');await client.query("SET LOCAL statement_timeout='2s'");
   const r=await client.query<{bytes:string}>('SELECT pg_database_size(current_database()) AS bytes');
   await client.query('COMMIT');database={ok:true,ms:Math.round(performance.now()-start),bytes:Number(r.rows[0].bytes)};
  }catch{try{await client.query('ROLLBACK')}catch{broken=true}}
  finally{client.release(broken)}
 }catch{}
 if(!database.ok)database.ms=Math.round(performance.now()-start);
 return NextResponse.json({checkedAt:new Date().toISOString(),database,pool,catalog:catalogBudgetState(),process:{rssBytes:process.memoryUsage().rss,limitBytes:process.constrainedMemory?.()??0,uptimeSeconds:Math.round(process.uptime())},telemetry:operationalSnapshot()},{status:database.ok?200:503,headers});
}
