import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import ts from 'typescript';
const load=p=>{const exports={};new Function('exports',ts.transpileModule(readFileSync(new URL('../../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports);return exports};
const {listingCategoryMembership,categoryExpansion,visibleCatalog,reviewedSharedPaths,alternateSourcePaths}=load('app/lib/fmic-category-membership.ts');
test('real PostgreSQL category membership preserves unique SKUs across all levels',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query('CREATE TEMP TABLE rpm_fmic_catalog (sku text PRIMARY KEY, target_category text[],mapping_status text,data jsonb,available boolean)');
  const fixture=[...reviewedSharedPaths.flatMap((pair,i)=>[{sku:'oil'+i,path:pair.source,status:'exact'},{sku:'fuel'+i,path:pair.target,status:'normalized'}]),
    {sku:'other',path:['Układ chłodzenia','Chłodnice wody'],status:'exact'},
    {sku:'manual',path:reviewedSharedPaths[0].source,status:'manual'},
    {sku:'hidden',path:reviewedSharedPaths[0].source,status:'unmapped'},
    {sku:'steel',path:['Układ dolotowy','Kolanka i rury nierdzewne','Rury nierdzewne'],status:'exact'}];
  for(const item of fixture)await db.query("INSERT INTO rpm_fmic_catalog VALUES($1,$2,$3,'{}',true)",[item.sku,item.path,item.status]);
  const list=async path=>(await db.query('SELECT sku FROM rpm_fmic_catalog WHERE '+visibleCatalog+' AND '+listingCategoryMembership('$1',path)+' ORDER BY sku',[path])).rows.map(r=>r.sku);
  for(const [i,pair] of reviewedSharedPaths.entries()){
   assert.deepEqual(await list(pair.target),['fuel'+i,'oil'+i]);
   assert.deepEqual(await list(pair.source),i===0?['manual','oil0']:['oil'+i]);
   assert.deepEqual(alternateSourcePaths(pair.target),[[...pair.source]]);
  }
  assert.equal((await list(['Układ paliwowy'])).length,6);
  assert.equal((await list(['Układ paliwowy','Przewody paliwowe'])).length,4);
  assert.equal((await list(['Układ chłodzenia'])).length,5);
  assert.equal((await list([])).length,9);
  assert.deepEqual(await list(['Układ wydechowy','Kolanka i rury nierdzewne','Rury nierdzewne']),['steel']);
  const rows=(await db.query('SELECT sku,memberships.path FROM rpm_fmic_catalog '+categoryExpansion+' WHERE '+visibleCatalog)).rows;
  assert.equal(rows.filter(r=>r.sku==='oil0').length,2);
  assert.equal(rows.filter(r=>r.sku==='manual').length,1);
  assert.equal(new Set(rows.map(r=>r.sku)).size,9);
 }finally{await db.query('ROLLBACK');db.release();await pool.end()}
});
