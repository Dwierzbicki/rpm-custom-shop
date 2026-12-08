import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(deps,window,alert)=>{const exports={};new Function('exports','require','window','alert',ts.transpileModule(readFileSync(new URL('../app/lib/power-guide-pdf.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},window,alert);return exports};
const marker='<img src=x onerror=alert(1)>';
function fixture({blocked=false,range={min:350,max:400}}={}){
 let html='',calls=[],click;
 const popup={opener:{},document:{open(){},write(value){html=value},close(){},getElementById(id){assert.equal(id,'rpm-print-report');return {addEventListener(event,fn){assert.equal(event,'click');click=fn}}}},focus(){calls.push('focus')},print(){calls.push('print')}};
 const window={open(...args){calls.push(args);return blocked?null:popup}};
 const deps={'./storefront-config':{POWER_ENGINES:[],powerRangesFor:()=>[range]},'./power-guides':{guidePrice:()=>100},'../data':{money:n=>String(n)+' PLN'}};
 const {openPowerGuidePdf}=load(deps,window,value=>calls.push(value));
 const options={guideEngine:'fixture',guideVersion:marker,guideRange:0,guideUsage:'street',guideTier:'budget',guideDiscount:5,products:[{id:1,name:marker,sku:marker,price:100}],guideParts:[{enabled:true,engineVersion:marker,rangeIndex:0,usage:'street',tier:'budget',category:marker,name:marker,reason:marker,fmicPrice:100,fmicUrl:marker,productId:1}]};
 return {run:patch=>openPowerGuidePdf({...options,...patch}),popup,calls,html:()=>html,print:()=>click()};
}
test('report preview encodes stored product data, isolates opener and preserves printing',()=>{
 const f=fixture();f.run();
 assert.equal(f.calls[0][1],'_blank');assert.equal(f.popup.opener,null);
 assert.ok(f.html().includes('&lt;img src=x onerror=alert(1)&gt;'));
 assert.ok(!f.html().includes(marker));assert.ok(!f.html().includes('onclick='));
 assert.ok(f.html().includes('350–400 KM'));f.print();assert.equal(f.calls.at(-1),'print');
});
test('invalid range and untrusted discount are rejected before creating a preview',()=>{
 for(const patch of [{guideDiscount:marker},{guideDiscount:NaN},{guideDiscount:96},{guideRange:99},{guideParts:[]}]){const f=fixture();f.run(patch);assert.deepEqual(f.calls,[]);}
 const f=fixture({blocked:true});f.run();assert.match(f.calls.at(-1),/Zezwól/);
});
