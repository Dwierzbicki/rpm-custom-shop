import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import ts from 'typescript';
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('real PostgreSQL MotoLab commercial settings persist prices and codes with stale-write protection',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const model=load('app/lib/motolab-commercial.ts',{'./motolab-membership':load('app/lib/motolab-membership.ts')});
  const db=load('app/lib/motolab-commercial-db.ts',{'./db':{getDbPool:()=>client},'./motolab-commercial':model});
  const initial=await db.getMotoLabCommercial();assert.deepEqual(initial,model.DEFAULT_MOTOLAB_COMMERCIAL);
  const c={...initial,price30:4999,codes:[{code:'rpm10',percent:10,scope:30,enabled:true,validThrough:null}]};
  const saved=await db.saveMotoLabCommercial(c);assert.equal(saved.revision,1);assert.equal(saved.codes[0].code,'RPM10');
  assert.deepEqual(await db.getMotoLabCommercial(),saved);
  assert.equal(await db.saveMotoLabCommercial(c),null);
  const next=await db.saveMotoLabCommercial({...saved,price365:34999});assert.equal(next.revision,2);
  assert.equal(await db.saveMotoLabCommercial(saved),null);
  assert.deepEqual(await db.getMotoLabCommercial(),next);
  assert.equal((await client.query('SELECT count(*)::int AS n FROM rpm_shop_settings')).rows[0].n,1);
 }finally{await client.query('ROLLBACK');client.release();await pool.end()}
});
