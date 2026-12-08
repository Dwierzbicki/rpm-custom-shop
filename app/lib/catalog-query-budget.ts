import type {QueryResult,QueryResultRow} from 'pg';
import {getDbPool} from './db';
import {observeOperation} from './operational-metrics';
export class CatalogBusy extends Error{readonly code='RPM_CATALOG_BUSY';constructor(){super('Katalog jest chwilowo obciążony.');this.name='CatalogBusy'}}
type Waiter={resolve:()=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>};
/** Bound actual cache misses (not cache hits). Leave pool capacity for orders and administration. */
export function createQueryBudget(maxActive=4,maxWaiting=12,waitMs=3000){
 let active=0;
 const queue:Waiter[]=[];
 function acquire():Promise<void>{
  if(active<maxActive){active++;return Promise.resolve()}
  if(queue.length>=maxWaiting)return Promise.reject(new CatalogBusy());
  return new Promise((resolve,reject)=>{
   const waiter:Waiter={resolve,reject,timer:setTimeout(()=>{
    const index=queue.indexOf(waiter);if(index>=0){queue.splice(index,1);reject(new CatalogBusy())}
   },waitMs)};
   queue.push(waiter);
  });
 }
 function release(){const next=queue.shift();if(next){clearTimeout(next.timer);next.resolve()}else active--}
 async function run<T>(job:()=>Promise<T>):Promise<T>{await acquire();try{return await job()}finally{release()}}
 return {run,state:()=>({active,waiting:queue.length,maxActive,maxWaiting})};
}
const runtime=globalThis as typeof globalThis & {rpmCatalogQueryBudget?:ReturnType<typeof createQueryBudget>};
const budget=runtime.rpmCatalogQueryBudget??=createQueryBudget();
export const catalogBudgetState=budget.state;
/** Isolated transaction keeps timeout/read-only settings away from imports and other writes. */
export async function catalogQuery<T extends QueryResultRow=any>(sql:string,args:unknown[]=[]):Promise<QueryResult<T>>{
 return observeOperation('catalog_sql',()=>budget.run(async()=>{
  const client=await getDbPool().connect();let broken=false;
  try{
   // Static, unparameterized setup uses one PostgreSQL simple-query round trip.
   // Keep the actual catalog SQL separate and parameterized.
   await client.query("BEGIN READ ONLY; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='2s'");
   const result=await client.query<T>(sql,args);
   await client.query('COMMIT');return result;
  }catch(error){try{await client.query('ROLLBACK')}catch{broken=true}throw error}
  finally{client.release(broken)}
 }));
}
export function catalogTemporaryFailure(error:unknown){
 const code=(error as {code?:string}|null)?.code;
 return error instanceof CatalogBusy||code==='RPM_CATALOG_BUSY'||code==='57014'||code==='55P03'||code==='53300'||code==='57P03'||code==='ECONNRESET'||code==='ETIMEDOUT'||error instanceof Error&&/timeout|connection terminated/i.test(error.message);
}
