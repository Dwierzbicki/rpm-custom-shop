import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){
 const code=ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,p=>{if(!(p in deps))throw Error('Unexpected dependency '+p);return deps[p]});return m.exports;
}
const tree=load('app/fmic-categories.ts');
const routing=load('app/category-routing.ts',{'./fmic-categories':tree});
const {productPath,productRouteSku,isCanonicalProductRoute,productRedirectPath}=load('app/lib/product-path.ts',{'../category-routing':routing});
test('manual and supplier canonical URL share the same path generator',()=>{
 assert.equal(productPath('Kute korbowody PRISM BMW M50 / M52 / M54 135 mm','RPM-00031'),'/produkt/kute-korbowody-prism-bmw-m50-m52-m54-135-mm/RPM-00031');
 assert.equal(productPath('Część turbo','ABC/123'),'/produkt/czesc-turbo?sku=ABC%2F123');
});
test('featured product tile renders a real canonical link and gross price',()=>{
 const jsx=(type,props)=>({type,props});
 const Card=load('app/components/storefront/ProductCard.tsx',{'react/jsx-runtime':{jsx,jsxs:jsx},'./ProductImage':{},'lucide-react':{ChevronRight:()=>null},'../../data':{money:p=>p+' zł'},'../../lib/product-path':{productPath}}).default;
 const element=Card({product:{id:31,sku:'RPM-00031',name:'Kute korbowody PRISM',category:'Korbowody',brand:'PRISM',price:2100,images:[]},translate:x=>x});
 assert.equal(element.type,'a');assert.equal(element.props.href,'/produkt/kute-korbowody-prism/RPM-00031');assert.ok(!element.props.onClick);assert.match(JSON.stringify(element),/brutto/);assert.doesNotMatch(JSON.stringify(element),/DEMO/);
});

test('reserved SKU characters survive URL query roundtrip and remain distinct',()=>{
 for(const sku of ['004548/70-G','A%2FB','A/B','A+B','A B','A#B','A?B','A\\B','.', '..','Ł-123']){
  const url=new URL(productPath('Część turbo',sku),'https://rpmcustom.pl');
  assert.equal(url.pathname,'/produkt/czesc-turbo');
  assert.equal(url.searchParams.get('sku'),sku);
  assert.equal(productRouteSku(undefined,url.searchParams.get('sku')),sku);
  assert.equal(isCanonicalProductRoute('Część turbo',sku,'czesc-turbo',undefined),true);
 }
 assert.equal(productPath('Część turbo','ABC-123.1'),'/produkt/czesc-turbo/ABC-123.1');
});
test('legacy encoded and split path resolve to exact SKU without double decoding',()=>{
 assert.equal(productRouteSku(['004548/70-G'],undefined),'004548/70-G');
 assert.equal(productRouteSku(['004548','70-G'],undefined),'004548/70-G');
 assert.equal(productRouteSku(['A%2FB'],undefined),'A%2FB');
 assert.equal(isCanonicalProductRoute('Część turbo','004548/70-G','czesc-turbo',['004548','70-G']),false);
 assert.equal(isCanonicalProductRoute('Część turbo','ABC-123','czesc-turbo',undefined),false);
 for(const args of [[undefined,undefined],[undefined,['A','B']],[['A'],'B'],[undefined,''],[undefined,'A'.repeat(121)]])assert.equal(productRouteSku(...args),null);
});

test('canonical normalization retains options, tracking and repeated parameters without overriding SKU',()=>{
 const query={sku:'wrong',flansza:'T4 Twin',egt:'egt-count-6',utm_source:'facebook',tag:['x','y'],empty:'',ignored:undefined};
 for(const sku of ['RPM-00032','004548/70-G','A%2FB','A?B']){
  const url=new URL(productRedirectPath('Kolektor BMW',sku,query),'https://rpmcustom.pl');
  assert.equal(url.origin,'https://rpmcustom.pl');
  assert.equal(url.pathname,sku==='RPM-00032'?'/produkt/kolektor-bmw/RPM-00032':'/produkt/kolektor-bmw');
  assert.equal(url.searchParams.get('sku'),sku==='RPM-00032'?null:sku);
  assert.equal(url.searchParams.get('flansza'),'T4 Twin');
  assert.equal(url.searchParams.get('egt'),'egt-count-6');
  assert.equal(url.searchParams.get('utm_source'),'facebook');
  assert.deepEqual(url.searchParams.getAll('tag'),['x','y']);
  assert.equal(url.searchParams.get('empty'),'');
  assert.equal(url.searchParams.has('ignored'),false);
 }
});
test('canonical normalization never treats query data as an external redirect',()=>{
 const value='https://evil.invalid/#foo?sku=other';
 const url=new URL(productRedirectPath('Kolektor BMW','RPM-00032',{next:value}), 'https://rpmcustom.pl');
 assert.equal(url.origin,'https://rpmcustom.pl');
 assert.equal(url.searchParams.get('next'),value);
 assert.equal(url.hash,'');
});
test('normalizing an unparameterized alias yields the clean canonical URL',()=>{
 for(const sku of ['RPM-00032','ABC/123'])assert.equal(productRedirectPath('Kolektor BMW',sku,{}),productPath('Kolektor BMW',sku));
});

test('product route redirects legacy identities without losing options and indexes only canonical eligible pages',async()=>{
 const policy=load('app/lib/seo-policy.ts');
 const product={name:'Kolektor BMW',sku:'RPM-00032'};
 const approved={SITE_LOCK_ENABLED:'0',SEO_INDEXING_ENABLED:'1'};
 const route=load('app/produkt/[slug]/[[...sku]]/page.tsx',{
  'next/navigation':{redirect:path=>{throw Error('REDIRECT '+path)},notFound:()=>{throw Error('NOT_FOUND')}},
  '../../../lib/read-product':{readProduct:async sku=>sku===product.sku?{product}:null},
  '../../../lib/product-path':{productPath,productRouteSku,isCanonicalProductRoute,productRedirectPath},
  '../../../lib/social-metadata':{productSocialMetadata:(p,canonical)=>({alternates:{canonical}})},
  '../../../lib/seo-content':{ownProductEligible:()=>true,supplierMetadataInput:p=>p},
  '../../../lib/seo-policy':{...policy,seoRobots:eligible=>policy.seoRobots(eligible,approved)},
  '../../../lib/manifold-configurator':{},
  '../../ProductPageClient':{},
  'react/jsx-runtime':{}
 });
 const props=(slug,sku,query={})=>({params:Promise.resolve({slug,sku}),searchParams:Promise.resolve(query)});
 const alias=props('stary-kolektor',['RPM-00032'],{flansza:'T4'});
 await assert.rejects(route.default(alias),/REDIRECT \/produkt\/kolektor-bmw\/RPM-00032\?flansza=T4/);
 const m=await route.generateMetadata(alias);
 assert.equal(m.robots.index,false);
 assert.equal(m.alternates.canonical,'/produkt/kolektor-bmw/RPM-00032');
 assert.equal((await route.generateMetadata(props('kolektor-bmw',['RPM-00032'],{utm_source:'test'}))).robots.index,true);
 assert.equal((await route.generateMetadata(props('kolektor-bmw',['RPM-00032'],{flansza:'T4'}))).robots.index,false);
 assert.equal((await route.generateMetadata(props('kolektor-bmw',undefined,{sku:'RPM-00032'}))).robots.index,false);
 for(const invalid of [props('kolektor-bmw',['UNKNOWN']),props('kolektor-bmw',undefined,{sku:['A','B']}),props('kolektor-bmw',['RPM-00032'],{sku:'RPM-00032'})]){
  await assert.rejects(route.default(invalid),/NOT_FOUND/);
  assert.equal((await route.generateMetadata(invalid)).robots.index,false);
 }
});
