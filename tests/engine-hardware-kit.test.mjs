import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import vm from 'node:vm';import {readFileSync} from 'node:fs';
function load(name,deps={},globals={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../app/engine-hardware/'+name+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,...globals,require(n){assert.ok(n in deps);return deps[n]}});return exports}
const catalog=load('catalog'),breakdown=load('m54-breakdown'),kit=load('kit-selection',{'./m54-breakdown':breakdown});
test('only the five complete categories can be selected',()=>{assert.equal(kit.kitCategoryIds.join(','),'block,crank,head,timing,oil');assert.equal(kit.parseKitCategories('head,block').join(','),'block,head');for(const input of ['', 'head,head','head,123','07119904539'])assert.equal(kit.parseKitCategories(input),null);assert.equal(kit.parseKitCategories(undefined).length,5);const sections=kit.kitSections(catalog.diagrams,catalog.parts);assert.equal(sections.flatMap(g=>g.sections.flatMap(s=>s.rows)).length,85)});

const data={isRetiredDemoProductId:id=>Number.isInteger(id)&&id>=1&&id<=30};
const offers=load('kit-offers',{'../data':data,'../lib/product-configuration':{configuredCartLine:(p,{qty})=>({key:p.id+'-{}',productId:p.id,qty,unitPrice:p.price})},'./kit-selection':kit});
const product=(id,categoryId,patch={})=>({id,sku:'RPM-'+id,name:'M54B30 kit '+categoryId,brand:'RPM Custom',engine:'BMW M54B30',visible:true,stockStatus:'available',price:100,configurable:false,optionGroups:[],attributes:{[offers.KIT_CATEGORY_ATTRIBUTE]:categoryId,[offers.KIT_APPROVED_ATTRIBUTE]:'TAK'},...patch});
test('category offers require explicit approval, exact engine, positive price, availability and unique mapping',()=>{
 const p=product(100,'head');assert.equal(offers.resolveKitOffers([p]).length,1);
 for(const patch of [{engine:'M54B25'},{price:0},{visible:false},{stockStatus:'unavailable'},{brand:'other'},{configurable:true},{optionGroups:[{}]},{attributes:{[offers.KIT_CATEGORY_ATTRIBUTE]:'head'}}])assert.equal(offers.resolveKitOffers([product(100,'head',patch)]).length,0);
 assert.equal(offers.resolveKitOffers([p,product(101,'head')]).length,0);
});
test('selected category kit is one cart line each and never partially added on price change',()=>{
 const products=[product(100,'head'),product(101,'oil')],expected=offers.resolveKitOffers(products),existing=[];
 const lines=offers.planKitCart(['head','oil'],expected,products,existing);assert.equal(lines.length,2);assert.ok(lines.every(l=>l.qty===1));assert.equal(existing.length,0);
 assert.equal(offers.planKitCart(['head'],expected,products,lines).find(l=>l.productId===100).qty,2);
 assert.throws(()=>offers.planKitCart(['head','oil'],expected,[products[0],{...products[1],price:200}],existing),/OFFER_CHANGED/);
 assert.throws(()=>offers.planKitCart(['head','oil'],expected,[products[0]],existing),/OFFER_CHANGED/);
 assert.throws(()=>offers.planKitCart(['head','head'],expected,products,existing),/INVALID_SELECTION/);
 assert.equal(existing.length,0);
});

test('cart storage stays untouched when one kit category changes, a limit is reached or API fails',async()=>{
 const products=[product(100,'head'),product(101,'oil')],expected=offers.resolveKitOffers(products);
 for(const scenario of ['price','missing','hidden','limit','offline','bad-json','success']){
  const initial=scenario==='limit'?[{key:'101-{}',productId:101,qty:50,unitPrice:100}]:[{key:'other',productId:222,qty:1,unitPrice:10}];
  let stored=JSON.stringify(initial),writes=0,events=0;
  const live=scenario==='price'?[products[0],{...products[1],price:101}]:scenario==='missing'?[products[0]]:scenario==='hidden'?[products[0],{...products[1],visible:false}]:products;
  const cart=load('kit-cart',{'../lib/fmic-cart':{CART_EVENT:'rpm-cart-change'},'./kit-offers':offers},{
   fetch:async(url,options)=>{assert.equal(url,'/api/catalog');assert.equal(options.cache,'no-store');if(scenario==='offline')throw Error('offline');return {ok:true,json:async()=>scenario==='bad-json'?{}:{products:live}}},
   localStorage:{getItem:key=>{assert.equal(key,'rpm-cart');return stored},setItem:(key,value)=>{assert.equal(key,'rpm-cart');writes++;stored=value}},
   window:{dispatchEvent:event=>{assert.equal(event.type,'rpm-cart-change');events++}},Event
  });
  const result=cart.addHardwareKitToCart(['head','oil'],expected);
  if(scenario==='success'){
   await result;assert.equal(writes,1);assert.equal(events,1);
   assert.deepEqual(JSON.parse(stored).map(x=>x.productId),[222,100,101]);
  }else{
   await assert.rejects(result);assert.equal(writes,0);assert.equal(events,0);assert.equal(stored,JSON.stringify(initial));
  }
 }
});
