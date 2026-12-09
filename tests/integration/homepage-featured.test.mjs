import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import ts from 'typescript';

function load(path,deps={}){
 const code=ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m={exports:{}};
 new Function('exports','module','require',code)(m.exports,m,p=>{if(!(p in deps))throw Error('Unexpected dependency '+p);return deps[p]});
 return m.exports;
}
const routing=load('app/category-routing.ts',{'./fmic-categories':load('app/fmic-categories.ts')});
test('featured catalogue selects forged rods instead of manifolds, including descendants of the exhaust manifold category',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL});
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query('CREATE TEMP TABLE rpm_fmic_catalog (sku text PRIMARY KEY,name text,target_category text[],mapping_status text,data jsonb,available boolean,proposed_gross numeric)');
  await db.query('CREATE TEMP TABLE rpm_fmic_enrichment (sku text,source_url text,data jsonb)');
  await db.query('CREATE TEMP TABLE rpm_fmic_image_audit (url text,status text)');
  const a=routing.manualCategoryAliases;
  const fixture=[
   ['turbo',a.Turbo],['intercooler',a.Intercoolery],['exhaust',['Układ wydechowy','Wastegate']],
   ['intake',['Układ dolotowy','Filtry powietrza']],['rods',a.Korbowody],['fuel',a.Paliwo],
   ['manifold',a.Kolektory],['stainless',[...a.Kolektory,'Kolektory wydechowe nierdzewne']],['cast',[...a.Kolektory,'Kolektory wydechowe żeliwne']]
  ];
  for(const [sku,path] of fixture){
   assert.ok(routing.validCategoryPath(path),JSON.stringify(path));
   await db.query("INSERT INTO rpm_fmic_catalog VALUES($1,$1,$2,'exact',$3,true,100)",[sku,path,JSON.stringify({brand:'Fixture',images:['https://example.test/'+sku+'.webp']})]);
  }
  const {GET}=load('app/api/catalog/featured/route.ts',{
   'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},
   '../../../lib/db':{getDbPool:()=>db},
   '../../../lib/fmic-catalog-access':{isFmicCatalogEnabled:()=>true},
   '../../../lib/fmic-category-membership':load('app/lib/fmic-category-membership.ts'),
   '../../../lib/fmic-image-ranking':load('app/lib/fmic-image-ranking.ts'),
   '../../../lib/fmic-search-performance':{cachedSearch:(key,ttl,fn)=>{assert.equal(key,'homepage-featured-pools-v2');assert.equal(ttl,300000);return fn()}},
   '../../../lib/homepage-settings-db':{getPublicHomepageSettings:async()=>({featured:{mode:'auto',skus:[]}})},
   '../../../lib/homepage-merchandise-db':{curatedHomepageProducts:async()=>{throw Error('manual mode unexpected')}},
   '../../../category-routing':routing
  });
  const result=await GET();
  assert.equal(result.status,200);
  assert.equal(result.headers.get('Cache-Control'),'no-store');
  const {items}=await result.json();
  assert.deepEqual(items.map(p=>p.sku),['turbo','intercooler','exhaust','intake','rods','fuel']);
  assert.equal(items[4].category,'Kute korbowody');
  assert.equal(new Set(items.map(p=>p.sku)).size,6);
 }finally{await db.query('ROLLBACK');db.release();await pool.end()}
});
