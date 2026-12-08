import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import ts from 'typescript';

test('catalog transaction batches setup, keeps read-only settings local and releases on failure',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1});
 try{
  const baseline=(await pool.query("SELECT current_setting('statement_timeout') AS statement_timeout,current_setting('lock_timeout') AS lock_timeout,current_setting('transaction_read_only') AS read_only")).rows[0];
  const exports={};
  const source=readFileSync(new URL('../../app/lib/catalog-query-budget.ts',import.meta.url),'utf8');
  new Function('exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{
   if(name==='./db')return {getDbPool:()=>pool};
   if(name==='./operational-metrics')return {observeOperation:(_name,fn)=>fn()};
   throw Error('Unexpected dependency '+name);
  });
  const sql="SELECT current_setting('statement_timeout') AS statement_timeout,current_setting('lock_timeout') AS lock_timeout,current_setting('transaction_read_only') AS read_only";
  const result=await exports.catalogQuery(sql+", $1::int AS fixture",[42]);
  assert.deepEqual(result.rows[0],{statement_timeout:'10s',lock_timeout:'2s',read_only:'on',fixture:42});
  assert.deepEqual((await pool.query(sql)).rows[0],baseline);
  await assert.rejects(exports.catalogQuery('SELECT 1/0'),e=>e.code==='22012');
  await assert.rejects(exports.catalogQuery('CREATE TABLE rpm_catalog_budget_readonly_fixture(id int)'),e=>e.code==='25006');
  assert.deepEqual((await pool.query(sql)).rows[0],baseline);
  assert.equal((await exports.catalogQuery('SELECT $1::int AS fixture',[43])).rows[0].fixture,43);
  assert.equal(exports.catalogBudgetState().active,0);
 }finally{await pool.end()}
});
