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
  const featured=load('app/lib/homepage-featured-db.ts',{
   './db':{getDbPool:()=>db},
   './fmic-catalog-access':{isFmicCatalogEnabled:()=>true},
   './fmic-category-membership':load('app/lib/fmic-category-membership.ts'),
   './fmic-image-ranking':load('app/lib/fmic-image-ranking.ts'),
   './fmic-search-performance':{cachedSearch:(key,ttl,fn)=>{assert.equal(key,'homepage-featured-pools-v2');assert.equal(ttl,300000);return fn()}},
   './homepage-merchandise-db':{curatedHomepageProducts:async()=>{throw Error('manual mode unexpected')}},
   '../category-routing':routing
  });
  const {GET}=load('app/api/catalog/featured/route.ts',{
   'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},
   '../../../lib/homepage-settings-db':{getPublicHomepageSettings:async()=>({featured:{mode:'auto',skus:[]}})},
   '../../../lib/homepage-featured-db':featured
  });
  const result=await GET();
  assert.equal(result.status,200);
  assert.equal(result.headers.get('Cache-Control'),'no-store');
  const {items}=await result.json();
  assert.deepEqual(items.map(p=>p.sku),['turbo','intercooler','exhaust','intake','rods','fuel']);
  assert.equal(items[4].category,'Kute korbowody');
  assert.equal(new Set(items.map(p=>p.sku)).size,6);
  const {GET:preview}=load('app/api/admin/settings/homepage/preview-products/route.ts',{'next/server':{NextResponse:{json:(data,init)=>Response.json(data,init)}},'../../../../../lib/homepage-featured-db':featured});
  const previewResult=await preview(new Request('https://rpmcustom.pl/api/admin/settings/homepage/preview-products?mode=auto'));assert.equal(previewResult.status,200);assert.deepEqual((await previewResult.json()).items,items);
 }finally{await db.query('ROLLBACK');db.release();await pool.end()}
});

test('curated recommendations resolve live RPM and FMIC in selected order and omit unavailable or hidden offers',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL}),db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query('CREATE TEMP TABLE rpm_fmic_catalog (sku text PRIMARY KEY,name text,target_category text[],mapping_status text,data jsonb,available boolean,proposed_gross numeric)');
  await db.query('CREATE TEMP TABLE rpm_fmic_image_audit (url text,status text)');
  const a=routing.manualCategoryAliases;
  for(const [sku,available,status,price] of [['SUP-1',true,'exact',121],['SUP-2',false,'exact',100],['SUP-3',true,'unresolved',100],['SUP-4',true,'exact',0],['RPM-CLASH',true,'exact',100]]){
   await db.query('INSERT INTO rpm_fmic_catalog VALUES($1,$2,$3,$4,$5,$6,$7)',[sku,'Turbo '+sku,a.Turbo,status,JSON.stringify({brand:'Supplier',images:['https://example.test/'+sku]}),available,price]);
  }
  const manual=[
   {sku:'RPM-1',id:31,name:'Turbo RPM fixture',brand:'RPM Custom',category:'Turbo',price:390,visible:true,stockStatus:'order',configurable:true,images:[]},
   {sku:'RPM-HIDDEN',id:32,name:'Hidden',brand:'RPM Custom',category:'Turbo',price:390,visible:false,stockStatus:'available'},
   {sku:'RPM-CLASH',id:33,name:'Unavailable',brand:'RPM Custom',category:'Turbo',price:390,visible:true,stockStatus:'unavailable'}
  ];
  let supplierEnabled=true;
  const header=load('app/lib/header-search.ts');
  const {curatedHomepageProducts,searchHomepageProducts}=load('app/lib/homepage-merchandise-db.ts',{
   './catalog-db':{getCatalog:async()=>manual},
   './catalog-query-budget':{catalogQuery:(q,args)=>db.query(q,args)},
   './fmic-catalog-access':{isFmicCatalogEnabled:()=>supplierEnabled},
   './fmic-category-membership':load('app/lib/fmic-category-membership.ts'),
   './fmic-image-ranking':load('app/lib/fmic-image-ranking.ts'),
   './fmic-search-performance':load('app/lib/fmic-search-performance.ts',{'./header-search':header}),
   './header-search':header,
   '../category-routing':routing
  });
  const selected=['SUP-1','RPM-1','SUP-2','RPM-HIDDEN','SUP-3','SUP-4','RPM-CLASH'];
  const first=await curatedHomepageProducts(selected);
  assert.deepEqual(first.map(p=>p.sku),['SUP-1','RPM-1']);
  assert.deepEqual(first.map(p=>p.source),['FMIC','RPM']);assert.equal(first[1].configurable,true);
  assert.equal(first[0].proposed_gross,'121');
  await db.query("UPDATE rpm_fmic_catalog SET proposed_gross=129 WHERE sku='SUP-1'");
  assert.equal((await curatedHomepageProducts(selected))[0].proposed_gross,'129');
  assert.deepEqual(new Set((await searchHomepageProducts('Turbo')).map(p=>p.sku)),new Set(['SUP-1','RPM-1']));
  supplierEnabled=false;
  assert.deepEqual((await curatedHomepageProducts(selected)).map(p=>p.sku),['RPM-1']);
  assert.deepEqual((await searchHomepageProducts('Turbo')).map(p=>p.sku),['RPM-1']);
 }finally{await db.query('ROLLBACK');db.release();await pool.end()}
});
