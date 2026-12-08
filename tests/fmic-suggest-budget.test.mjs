import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('FMIC suggestions use bounded read queries and exact metadata aliases with parameterized terms',async()=>{
 const calls=[];let busy=false;
 const mod=load('app/api/admin/fmic-preview/suggest/route.ts',{
  'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},
  '../../../../lib/fmic-image-ranking':{imageOrderSql:'img.pos'},
  '../../../../lib/catalog-query-budget':{catalogQuery:async(sql,args)=>{calls.push({sql,args});if(busy)throw Object.assign(Error('busy'),{code:'RPM_CATALOG_BUSY'});return {rows:sql.includes('GROUPING SETS')?[{name:null,count:1},{name:'Engine',count:1}]:[{sku:'A',name:'Fixture',available:true}]}},catalogTemporaryFailure:e=>e.code==='RPM_CATALOG_BUSY'},
  '../../../../lib/brand-search':{brandSearchNames:q=>q==='Garrett Motion'?['garrett','garrett motion']:[]},
  '../../../../lib/catalog-db':{getCatalog:async()=>[]},'../../../../category-routing':{manualCategoryPath:()=>[]},'../../../../lib/header-search':{matchesSearch:()=>false},
  '../../../../lib/fmic-category-membership':{visibleCatalog:'TRUE',categoryExpansion:''},
  '../../../../lib/fmic-search-performance':{cachedSearch:(_k,_ttl,fn)=>fn(),searchPatterns:q=>q.toLowerCase().split(' ').map(t=>'%'+t+'%'),searchConditions:(patterns,start)=>patterns.map((_,i)=>'name LIKE $'+(start+i)).join(' AND ')}
 });
 const req=q=>new Request('https://rpmcustom.pl/api/catalog/fmic/suggest?q='+encodeURIComponent(q));
 assert.equal((await mod.GET(req('a'))).status,200);assert.equal(calls.length,0);
 const r=await mod.GET(req('Garrett Motion'));assert.equal(r.status,200);assert.equal((await r.json()).total,1);assert.equal(calls.length,2);
 assert.deepEqual(calls[0].args,['Garrett Motion','%garrett%','%motion%',['garrett','garrett motion']]);assert.match(calls[0].sql,/ANY\(\$4::text\[\]\)/);assert.match(calls[1].sql,/ANY\(\$3::text\[\]\)/);assert.match(calls[0].sql,/e\.data->>'name'=exact\.name/);
 calls.length=0;await mod.GET(req('6266'));assert.equal(calls.length,2);assert.doesNotMatch(calls[0].sql,/rpm_fmic_enrichment/);
 busy=true;const overloaded=await mod.GET(req('6266'));assert.equal(overloaded.status,503);assert.equal(overloaded.headers.get('Retry-After'),'3');
});
