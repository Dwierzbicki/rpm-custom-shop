import {fmicWorkerPoolSize} from './fmic-worker-mode';
import {Pool} from 'pg';

/**
 * One lazily initialized PostgreSQL pool per Node.js process.
 * All catalog, account, order and supplier modules share the same pool.
 * The global reference survives module reloads in development.
 */
const runtime=globalThis as typeof globalThis & {rpmDbPool?:Pool};

export function getDbPool():Pool {
 const connectionString=process.env.DATABASE_URL;
 if(!connectionString)throw new Error('DATABASE_URL missing');
 if(!runtime.rpmDbPool){
  runtime.rpmDbPool=new Pool({
   connectionString,
   max:fmicWorkerPoolSize(),
   connectionTimeoutMillis:5000,
   idleTimeoutMillis:30000,
   keepAlive:true,
   ssl:process.env.DATABASE_SSL==='require'?{rejectUnauthorized:true}:undefined,
  });
  // Idle connection failures must not become unhandled EventEmitter errors.
  runtime.rpmDbPool.on('error',error=>console.error('[db] idle connection error',{code:(error as NodeJS.ErrnoException).code??'unknown'}));
 }
 return runtime.rpmDbPool;
}
