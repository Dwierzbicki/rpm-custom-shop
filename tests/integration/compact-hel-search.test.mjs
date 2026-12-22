import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import fs from 'node:fs';
import ts from 'typescript';
import * as header from '../../app/lib/header-search.ts';

const source=fs.readFileSync(new URL('../../app/lib/fmic-search-performance.ts',import.meta.url),'utf8');
const lib={};
new Function('exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(lib,id=>{
 assert.equal(id,'./header-search');return header;
});
test('compact HEL reference adds an exact lookup and retains text and wildcard semantics',async()=>{
 const client=new pg.Client({connectionString:process.env.DATABASE_URL});
 await client.connect();
 try{
  const match=async (q,sku,name='BMW E36')=>{
   const args=lib.searchPatterns(q);
   const result=await client.query("SELECT "+lib.searchConditions(args,3)+" AS found FROM (SELECT $1::text AS sku,$2::text AS name,'{}'::jsonb AS data) sample",[sku,name,...args]);
   return result.rows[0].found;
  };
  for(const sku of ['BMW-4-122-RTR','VW-6-472-Y','FER-11-020-INJ-B','BMWM-4-009-B','HON-4-134-R-TR','HON-4-134-RTR','VW-4-035-CTR-1','ISU-4-005-X-N']){
   assert.ok(await match(sku.replaceAll('-','').toLowerCase(),sku));
   assert.ok(await match(sku,sku));
  }
  assert.ok(await match('E36 BMW4122R','BMW-4-122-R'));
  assert.ok(!await match('E46 BMW4122R','BMW-4-122-R'));
  assert.ok(!await match('BMW4122R','BMW-4-122-RTR'));
  assert.ok(await match('BMW4122R','BMW4122R'));
  assert.ok(!await match('BMW4%22R','BMW-4-122-R'));
  assert.ok(!await match('BMW4_22R','BMW-4-122-R'));
  assert.ok(!lib.searchConditions(lib.searchPatterns('BMW E36'),1).includes('regexp_replace'));
 }finally{await client.end()}
});
