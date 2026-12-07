import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const load=(path,deps={})=>{const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]}});return exports};
const config=load('app/lib/product-configuration.ts'),{verifyManualLine,reviewManualCart,acceptManualPrices,checkoutMatches}=load('app/lib/manual-cart-review.ts',{'./product-configuration':config});
const product={id:32,sku:'RPM-00032',name:'BMW',price:3500,visible:true,stockStatus:'order',configurable:true,optionGroups:[
 {id:'rpm-flange',name:'Flansza',required:true,options:[{id:'legacy-twin',label:'T4',price:100},{id:'legacy-single',label:'T3 Twin Scroll',price:200}]},
 {id:'rpm-wg-diameter',name:'Średnica WG',required:true,options:[{id:'wg-44',label:'44 mm',price:0},{id:'internal',label:'Wewnętrzny',price:0}]},
 {id:'rpm-egt',name:'EGT',required:true,options:[{id:'no',label:'Bez EGT',price:0},...Array.from({length:8},(_,i)=>({id:'egt-count-'+(i+1),label:(i+1)+' EGT',price:(i+1)*350}))]},
 {id:'rpm-thermal-insulation',name:'Izolacja',required:false,options:[{id:'shield',label:'TermShield',price:1600}]}
]};
const make=(flange='T3 Twin Scroll',n=8)=>({key:'fixture',productId:32,qty:2,unitPrice:6500,options:{Flansza:flange,'Średnica WG':'44 mm',EGT:n?n+' EGT':'Bez EGT',...(n?{'Miejsce montażu EGT':'Runner 1 + zbiorczy'}:{}),Wastegate:'2× WG'}});
test('both product families share physical flange limits and exact pricing',()=>{
 for(const id of [32,33])for(const flange of ['T4','T3 Twin Scroll'])for(const n of [0,1,7,8]){
  const p={...product,id,sku:'RPM-000'+id},l={...make(flange,n),productId:id};
  const r=verifyManualLine(l,[p]);
  assert.equal(r.ok,!(flange==='T4'&&n===8));
  if(r.ok){assert.equal(r.item.unitPrice,3500+(flange==='T4'?100:200)+350*n);if(n)assert.equal(r.item.options['Miejsce montażu EGT'],'Runner 1 + zbiorczy')}
 }
});
test('rejects removed options, unknown fields, invalid WG and invalid notes',()=>{
 for(const patch of [{Izolacja:'removed'},{Wastegate:'1× WG'},{Untrusted:'x'},{'Miejsce montażu EGT':'x'.repeat(501)}]){
  const l=make();l.options={...l.options,...patch};assert.equal(verifyManualLine(l,[product]).ok,false);
 }
 assert.equal(verifyManualLine({...make('T4',0),options:{...make('T4',0).options,'Średnica WG':'Wewnętrzny'}},[product]).ok,false);
 assert.equal(verifyManualLine(make(),[{...product,visible:false}]).ok,false);
});
test('price changes require explicit acceptance without changing quantities or notes',()=>{
 const l={...make(),unitPrice:6000};
 const issues=reviewManualCart([l],[product]);assert.equal(issues.length,1);assert.equal(issues[0].current,6500);assert.equal(l.unitPrice,6000);
 const accepted=acceptManualPrices([l],[product]);assert.equal(accepted[0].unitPrice,6500);assert.equal(accepted[0].qty,2);assert.equal(reviewManualCart(accepted,[product]).length,0);
});
test('server compares all displayed unit prices and shipping even if grand total is unchanged',()=>{
 const r=verifyManualLine(make(),[product]);assert.equal(r.ok,true);
 const items=[r.item];assert.equal(checkoutMatches({unitPrices:[6500],shippingCost:25,total:13025},items,25,13025),true);
 for(const e of [undefined,{unitPrices:[6499],shippingCost:27,total:13025},{unitPrices:[6500],shippingCost:0,total:13025},{unitPrices:[6500],shippingCost:25,total:13000}])assert.equal(checkoutMatches(e,items,25,13025),false);
});
