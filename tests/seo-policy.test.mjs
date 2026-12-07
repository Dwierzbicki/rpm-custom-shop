import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const policy=load('app/lib/seo-policy.ts');
const tree=load('app/fmic-categories.ts'),routing=load('app/category-routing.ts',{'./fmic-categories':tree}),path=load('app/lib/product-path.ts',{'../category-routing':routing});
const content=load('app/lib/seo-content.ts',{'./product-path':path,'../category-routing':routing});
const approved={SITE_LOCK_ENABLED:'0',SEO_INDEXING_ENABLED:'1'};
const product={id:32,sku:'RPM-00032',name:'Kolektor BMW',brand:'RPM Custom',description:'Ręcznie spawany kolektor do silnika BMW, wykonany według konfiguracji klienta.',images:['https://example.test/actual.jpg'],price:3500,visible:true,stockStatus:'order',target_category:['Układ wydechowy','Kolektory wydechowe']};
for(const site of [undefined,'0','1','invalid'])for(const indexing of [undefined,'0','1','invalid'])test('release gate '+site+'/'+indexing,()=>{
 const env={SITE_LOCK_ENABLED:site,SEO_INDEXING_ENABLED:indexing},expected=site==='0'&&indexing==='1';
 assert.equal(policy.seoEnabled(env),expected);assert.equal(policy.seoRobots(true,env).index,expected);
 assert.equal(policy.seoRobots(false,env).index,false);assert.equal(Boolean(policy.publicRobots(env).sitemap),expected);
});
for(const [query,querySku,expected] of [[{},false,true],[{utm_source:'x',gclid:'x'},false,true],[{sku:'A/B'},true,true],[{sku:'A/B'},false,false],[{egt:'8'},false,false],[{page:'2'},false,false],[{q:'BMW'},false,false],[{producer:'x'},false,false],[{min:'100'},false,false],[{sort:'priceAsc'},false,false]])test('canonical query '+JSON.stringify(query)+' '+querySku,()=>assert.equal(policy.productParamsIndexable(query,querySku),expected));
for(const [label,patch] of [['hidden',{visible:false}],['unavailable',{stockStatus:'unavailable'}],['zero price',{price:0}],['missing image',{images:[]}],['placeholder',{images:['/placeholder.png']}],['short description',{description:'Krótki opis'}],['duplicate title',{description:product.name}],['supplier',{id:undefined}],['invalid url',{images:['javascript:alert(1)']}],['http image',{images:['http://example.test/img.jpg']} ]])test('exclude '+label,()=>{assert.equal(content.ownProductEligible({...product,...patch}),false);assert.equal(content.productJsonLd({...product,...patch}),null)});
test('initial sitemap contains only canonical own quality pages, deduplicated',()=>{
 const urls=content.initialSitemap([product,product,{...product,sku:'hidden',visible:false},{...product,sku:'supplier',id:undefined}]).map(x=>x.url);
 assert.deepEqual(urls,['https://rpmcustom.pl/','https://rpmcustom.pl/konfigurator-kolektora','https://rpmcustom.pl/produkt/kolektor-bmw/RPM-00032']);
});
test('reserved SKU is correctly encoded as canonical query',()=>assert.equal(content.initialSitemap([{...product,sku:'A/B & C'}]).at(-1).url,'https://rpmcustom.pl/produkt/kolektor-bmw?sku=A%2FB+%26+C'));
test('real product data without invented offers, ratings or price',()=>{
 const schema=content.productJsonLd(product);assert.equal(schema['@graph'][0].sku,product.sku);assert.equal(schema['@graph'][0].brand.name,product.brand);
 assert.ok(!('offers' in schema['@graph'][0]));assert.ok(!('aggregateRating' in schema['@graph'][0]));assert.equal(schema['@graph'][1].itemListElement.at(-1).item,content.origin+path.productPath(product.name,product.sku));
});
test('JSON-LD cannot close the script element',()=>{const value={text:'</script><script>alert(1)</script>&\u2028'};const safe=content.safeJsonLd(value);assert.ok(!safe.includes('<'));assert.deepEqual(JSON.parse(safe),value)});
test('category has correct canonical and stays noindex pending server rendering audit',()=>{const m=content.categoryMetadata(['Układ wydechowy','Kolektory wydechowe']);assert.equal(m.alternates.canonical,'/sklep/uklad-wydechowy/kolektory-wydechowe');assert.equal(m.robots.index,false)});
test('locked sitemap does not read catalog; live sitemap propagates database errors',async()=>{
 let reads=0;const route=load('app/sitemap.ts',{'./lib/seo-policy':{seoEnabled:()=>false},'./lib/seo-content':content,'./lib/catalog-db':{getCatalog:async()=>{reads++;throw Error('DB')}}});
 assert.deepEqual(await route.default(),[]);assert.equal(reads,0);
 const live=load('app/sitemap.ts',{'./lib/seo-policy':{seoEnabled:()=>true},'./lib/seo-content':content,'./lib/catalog-db':{getCatalog:async()=>{throw Error('DB')}}});
 await assert.rejects(live.default(),/DB/);
});
test('approved robots exposes sitemap but locked mode does not; admin blocked',()=>{const r=policy.publicRobots(approved);assert.equal(r.sitemap,content.origin+'/sitemap.xml');assert.ok(r.rules.disallow.includes('/api/admin/'));assert.equal(policy.publicRobots({SITE_LOCK_ENABLED:'1',SEO_INDEXING_ENABLED:'1'}).sitemap,undefined)});
