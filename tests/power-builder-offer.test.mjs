import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/power-builder-offer.ts',import.meta.url),'utf8');
const exports={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {offerTotal,renderBuildOffer}=exports;
const row={label:'Rury',product:'Rura nierdzewna',sku:'PIPE',qty:3,unitPrice:120.50,status:'Wycena wstępna',priced:true};
const snapshot={language:'pl',engine:'M52B25TU',power:350,usage:'Drift',tier:'Smart',date:'27.11.2026',parameters:[{label:'Paliwo',value:'PB98'}],groups:[{label:'Wydech',rows:[row,{...row,qty:null,priced:false},{...row,qty:2,priced:false,status:'Konflikt'}]}],issues:[]};
test('offer totals include selected quantities and exclude unpriced/conflicting rows',()=>{
 assert.equal(offerTotal(snapshot),36150);
 assert.equal(offerTotal({...snapshot,groups:[{label:'test',rows:[{...row,qty:0},{...row,unitPrice:null},{...row,qty:1.5}]}]}),0);
});
test('offer uses A4 print layout and escapes all user or supplier text',()=>{
 const html=renderBuildOffer({...snapshot,engine:'<script>alert(1)</script>',customer:'A & B',issues:['<img onerror=alert(1)>']});
 assert.ok(html.includes('@page{size:A4'));
 assert.ok(html.includes('Zapisz / drukuj PDF'));
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(html.includes('A &amp; B'));
 assert.ok(!html.includes('<script>'));
 assert.ok(!html.includes('<img onerror'));
 assert.ok(html.includes('Oferta obejmuje wyłącznie aktualnie wybrane części'));
 assert.ok(!html.includes('>Konflikt<'));
});

test('real storefront logo and client-only offer preserve selected totals',()=>{
 const rows=[{...row,kind:'purchase'},{...row,label:'Optional rail',kind:'optional',priced:false,qty:null,unitPrice:null},{...row,label:'Workshop mount',kind:'advice',priced:false,qty:null,unitPrice:null},{...row,label:'Excluded part',kind:'excluded',priced:false,qty:null,unitPrice:null},{...row,label:'Conflicting part',kind:'conflict',priced:false,qty:1,unitPrice:200}];
 const model={...snapshot,groups:[{label:'Fuel',rows}]};
 const html=renderBuildOffer(model);
 assert.equal(offerTotal(model),36150);
 assert.ok(html.includes('/optimized/logo.webp'));
 assert.ok(html.includes('Wybrane części'));
 for(const label of ['Optional rail','Workshop mount','Excluded part','Conflicting part','Opcjonalne modernizacje','Zalecenia warsztatowe','Pominięte w zakupach','Konflikty techniczne'])assert.ok(!html.includes(label),label);
 assert.ok(html.includes('361,50'));
 assert.ok(html.includes('Rura nierdzewna'));
});

test('explicit quote requests appear in the offer but do not change priced subtotal',()=>{
 const rows=[row,{label:'Panewki korbowodowe',product:'Do indywidualnej wyceny',qty:null,unitPrice:null,status:'Do wyceny',priced:false,quoteRequested:true,kind:'pending',note:'OEM 11241284850'},{label:'Sterownik silnika',product:'MS43 + MAP',qty:null,unitPrice:null,status:'Do wyceny',priced:false,quoteRequested:true,kind:'pending',note:'MS43 + MAP · konwersja'},{label:'Nie wybrano',product:'Brak',qty:null,unitPrice:null,status:'Do wyceny',priced:false,kind:'pending'}];
 const model={...snapshot,groups:[{label:'Silnik',rows}]};
 const html=renderBuildOffer(model);
 assert.equal(offerTotal(model),36150);
 assert.ok(html.includes('Części do indywidualnej wyceny'));
 assert.ok(html.includes('Panewki korbowodowe')&&html.includes('11241284850'));
 assert.ok(html.includes('MS43 + MAP'));
 assert.ok(!html.includes('Nie wybrano'));
});

test('partial offers show escaped conflicts in both languages without changing the subtotal',()=>{
 for(const [language,label] of [['pl','Konflikty do rozwiązania'],['en','Conflicts to resolve']]){
  const conflict={...snapshot,language,incomplete:true,issues:['Flange <check>']};
  const html=renderBuildOffer(conflict);
  assert.ok(html.includes(label));
  assert.ok(html.includes('Flange &lt;check&gt;'));
  assert.ok(html.includes(language==='pl'?'Kosztorys częściowy':'Partial estimate'));
  assert.equal(offerTotal(conflict),offerTotal(snapshot));
 }
});

test('offer never charges explicitly conflicting, pending or excluded rows even when priced flag is inconsistent',()=>{for(const kind of ['conflict','pending','excluded','optional','advice'])assert.equal(exports.offerLineTotal({...row,kind,priced:true}),0);assert.equal(exports.offerLineTotal({...row,kind:'purchase',priced:true}),36150);assert.equal(exports.offerLineTotal({...row,qty:Number.MAX_SAFE_INTEGER}),0);});
