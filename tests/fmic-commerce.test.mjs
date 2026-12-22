import test from 'node:test';
import assert from 'node:assert/strict';
import {revision} from '../app/lib/fmic-draft-batch.ts';
import {merchantBrand,validGtin,draftChecks,variantImage,descriptionStatus,issues,draftXml} from '../app/lib/fmic-merchant.ts';
import {publicPrice,permitted,policyDelay,watchList,watchPrices,watchSnapshot} from '../app/lib/fmic-watch.ts';
import {accessoryRules,reviewedCopy} from '../app/lib/fmic-display.ts';

test('same diameter and product family, no nominal matches by code alone',()=>{
 const target_category=['Układ wydechowy','Kolanka i rury nierdzewne'];
 const pipe={sku:'KWR1M076',name:'Rura nierdzewna 76mm',target_category};
 const elbow={sku:'KW90076',name:'Kolanko nierdzewne 76mm 90 stopni',target_category};
 for(const d of ['89','102']){
  const code=d.padStart(3,'0');
  assert.ok(accessoryRules({...pipe,sku:'KWR1M'+code,name:'Rura nierdzewna '+d+'mm'}).get('KW90'+code)({...elbow,name:'Kolanko nierdzewne '+d+'mm 90 stopni'}));
 }
 assert.ok(accessoryRules(pipe).get(elbow.sku)(elbow));
 assert.ok(accessoryRules(elbow).get(pipe.sku)(pipe));
 assert.equal(accessoryRules(pipe).get(elbow.sku)({...elbow,name:'Kolanko nierdzewne 76,2mm 90 stopni'}),false);
 assert.equal(accessoryRules({...pipe,sku:'KWR1M048',name:'Rura nierdzewna 48mm'}).size,0);
 assert.equal(accessoryRules({...pipe,target_category:['Inne']}).size,0);
 assert.equal(accessoryRules({sku:'X',name:'Glass cleaner',target_category:['Detailing','Szyby']}).size,1);
});
test('copy is limited to the exact approved SKU, name and previous text',()=>{
 const n='Poduszki pasów Sparco GT 2" Czarne',d=n+' - 01090R3.R - Poduszki na pasy 2" Producent: Sparco';
 assert.match(reviewedCopy('01090R3.R',n,d),/50,8 mm/);
 assert.equal(reviewedCopy('01090R3.B',n,d),d);
 assert.equal(reviewedCopy('01090R3.R',n,'nowe'),'nowe');
});
test('TOMSON requires exact code, one gross retail price and a single unit',()=>{
 const text='Kod produktu TUR TS-0203-1041 Cena katalogowa: 1 443,00 PLN Nasza cena: <b>1&nbsp;398,00 PLN</b> / 1szt. / brutto';
 const read=s=>publicPrice(s,'TS-0203-1041');
 assert.equal(read(text),139800);
 for(const sample of [text+text,text.replace('brutto','netto'),text.replace('1041','1042'),text.replace('PLN</','EUR</'),text.replace('1szt','2szt'),'<script>'+text+'</script>'])assert.equal(read(sample),null);
 assert.equal(permitted('User-agent: *\nDisallow: /product','/product-pol-3414'),false);
 assert.equal(permitted('', '/'),false);
});
test('draft excludes incomplete products, duplicate GTINs and unsafe output',()=>{
 const row={sku:'P&1',name:'Element <test>',image:'https://fmic.pl/media/catalog/product/a/a.jpg',category:'A > B',link:'https://rpmcustom.pl/produkt/test/P',description:'Dane produktu. '.repeat(11),price:'94.05',brand:'FMIC',ean:'5907502225861',collision:false};
 assert.ok(issues({...row,link:'https://example.org/produkt/a/a'}).includes('adres produktu'));
 assert.equal(validGtin(row.ean),true);
 assert.equal(validGtin('5907502225862'),false);
 assert.deepEqual(issues(row),[]);
 const xml=draftXml([row]);assert.match(xml,/P&amp;1/);assert.match(xml,/94.05 PLN/);assert.match(xml,/Free_listings/);
 for(const bad of [{ean:''},{image:''},{brand:''},{collision:true},{price:'0.00'},{description:'x'}])assert.doesNotMatch(draftXml([{...row,...bad}]),/<item>/);
 assert.doesNotMatch(draftXml([row,{...row,sku:'P2'}]),/<item>/);
});

const robots=[
 'User-agent: *','Disallow: /*?rec=*','Disallow: /*&rec=*',
 'User-agent: Unrelated','User-agent: OtherBot','Disallow: /',
 'User-agent: *','Crawl-delay: 1','Disallow: /basketedit.php',
].join('\n');

test('TOMSON groups, wildcards, delays and blocked paths',()=>{
 const path=new URL(watchList[0].url).pathname;
 assert.equal(policyDelay(robots,path),1000);
 for(const target of [path+'?rec=1',path+'?a=2&rec=x','/basketedit.php'])assert.equal(permitted(robots,target),false);
 const specific=robots+'\nUser-agent: RPMCustomPriceMonitor\n';
 for(const rule of ['/','/product*3414*','/*html$','/%70roduct','/*','/product-pol-3414'])
  assert.equal(permitted(specific+'Disallow: '+rule,path),false);
 assert.equal(policyDelay(specific+'Disallow: /product$\nCrawl-delay: 2.5 # seconds',path),2500);
 for(const policy of ['<html>','User-agent: Other\nDisallow: /',specific+'Crawl-delay: 99',specific+'Crawl-delay: x',robots+'\nDisallow: /'])
  assert.equal(permitted(policy,path),false);
});
test('monitor reads only the reviewed pages, caches and verifies codes',async t=>{
 const seen=[];
 t.mock.method(globalThis,'setTimeout',fn=>queueMicrotask(fn));
 t.mock.method(globalThis,'fetch',async url=>{
  seen.push(url);
  return new Response(url.endsWith('/robots.txt')?robots:'Kod produktu TUR TS-0203-1041 Nasza cena: 99,99 PLN / 1szt. / brutto');
 });
 assert.ok(watchSnapshot().every(r=>!r.checked&&r.cents===null));
 const [one,two]=await Promise.all([watchPrices(),watchPrices()]);
 assert.equal(new Set(watchList.map(r=>r.sku)).size,501);
 assert.equal(new Set(watchList.map(r=>r.url)).size,watchList.length);
 assert.deepEqual(one.map(r=>r.cents),watchList.map(r=>r.url.includes('tomson.com.pl')&&r.sku==='TS-0203-1041'?9999:null));
 assert.deepEqual(two,one);
 assert.deepEqual(await watchPrices(),one);
 for(const site of ['https://tomson.com.pl','https://inter-rally.pl','https://www.4turbo.pl','https://sidovski.com']){
  assert.deepEqual(seen.filter(url=>url.startsWith(site+'/')),[site+'/robots.txt',...watchList.filter(r=>r.url.startsWith(site+'/')).map(r=>r.url)]);
 }
 assert.equal(seen.length,watchList.length+4);
});
test('report distinguishes drafts from missing descriptions without exporting draft text',()=>{
 assert.equal(descriptionStatus('',true),'szkic');
 assert.equal(descriptionStatus('  ',false),'brak');
 assert.equal(descriptionStatus('Opublikowany opis',false),'opublikowany');
});

test('shared HEL graphics are not variant photos',()=>{
 for(const file of ['HEL_Brakeline.jpg','HEL_Brakeline-1.jpg','HEL_Brakeline_2.webp','placeholder.jpg']){
  const image='https://fmic.pl/media/catalog/product/cache/123/H/E/'+file;
  assert.equal(variantImage(image),false);
 }
 assert.equal(variantImage('https://fmic.pl/media/catalog/product/a/a.jpg'),true);
});
test('draft review detects repeated text without returning unpublished content',()=>{
 const rows=['0221601006','0221604008'].map(mpn=>({sku:mpn+'-BOS',mpn,draft:'Cewka '+mpn+'. '+ 'Kontrola. '.repeat(15)+'Kod produktu: '+mpn+'-BOS'}));
 const warnings=draftChecks([...rows,{sku:'A',draft:null,mpn:null},{sku:'XYZ',draft:'Test',mpn:null}]);
 assert.match(warnings[0][0],/powtarzalny/);
 assert.deepEqual(warnings[0],warnings[1]);
 assert.equal(warnings[2],undefined);
 assert.equal(warnings[3].length,2);
 assert.doesNotMatch(JSON.stringify(warnings),/Cewka|Kontrola/);
});

test('Inter-Rally verifies the SKU before the one-piece gross price',()=>{
 const html='Kod produktu: TS-0203-1041 SKU: Rozmiar <select><option>1</option></select> 1&nbsp;488,03 zł (Zniżka ) brutto / 1 szt. Cena regularna 1550,00 zł';
 const read=s=>publicPrice(s,'TS-0203-1041','Inter-Rally');
 assert.equal(read(html),148803);
 for(const bad of [html+html,html.replace('1041','1042'),html.replace('brutto','netto'),html.replace('1 szt','2 szt'),html.replace('1041','1041-A')])assert.equal(read(bad),null);
});
test('4Turbo uses the labelled part number, not installation references or net amounts',()=>{
 const html='1 383,16 PLN Cena brutto Numer części: TS-0205-1131 Cena netto 1 124,52 PLN Cena brutto 1 383,16 PLN adapter TS-0205-2012';
 const read=s=>publicPrice(s,'TS-0205-1131','4Turbo');
 assert.equal(read(html),138316);
 for(const bad of [html+html,html.replace('1131','1132'),html.replace('brutto 1','netto 1'),html.replace('1131','1131-Z')])assert.equal(read(bad),null);
});

test('editorial batch has 46 unique draft revisions and preserves exact part codes',()=>{
 assert.equal(revision.length,46);
 assert.equal(new Set(revision.map(r=>r.sku)).size,46);
 for(const r of revision){
  assert.notEqual(r.previous,r.body);
  assert.ok(r.body.endsWith('Kod produktu: '+r.sku));
  assert.ok(r.body.length>=120&&r.body.length<=5000);
 }
});
test('brand requires a corroborating title and part family',()=>{
 assert.equal(merchantBrand('','FP-FILTER-125-70-R','Filtr FMIC.Pro czerwony'),'FMIC.Pro');
 assert.equal(merchantBrand('','TS-0203-1041','Turbosmart BOV'),'Turbosmart');
 assert.equal(merchantBrand('','0221504800-BOS','Cewka BOSCH'),'Bosch');
 assert.equal(merchantBrand('','FP-FILTER-125-70-R','Filtr czerwony'),'');
 assert.equal(merchantBrand('','other','Zamiennik Bosch'),'');
 assert.equal(merchantBrand('OEM','0221504800-BOS','Cewka BOSCH'),'OEM');
});

test('Sidovski requires a single matching item with a unit price',()=>{
 const html='Symbol produktu 016245A ID produktu 120741 Rozmiar uniwersalny 1 930,64 zł brutto / 1 szt.';
 const read=h=>publicPrice(h,'016245A','Sidovski');
 assert.equal(read(html),193064);
 for(const other of [html.replace('1 szt','2 szt'),html.replace('016245A','016245B'),html+' Sprzedawane po:2 szt.',html.replace('Rozmiar','Średnica'),html+html])assert.equal(read(other),null);
});

test('wash accessories match their use and category',()=>{
 const rules=accessoryRules({sku:'FMICPRO-WM-003',name:'Rękawica do mycia auta FMIC.Pro',target_category:['Detailing','Akcesoria']});
 const towel={name:'Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 70x90 cm 620GSM',target_category:['Detailing','Akcesoria']};
 assert.ok(rules.get('FMICPRO-TOWEL-002')(towel));
 assert.equal(rules.get('FMICPRO-TOWEL-002')({...towel,target_category:['Inne']}),false);
 assert.equal(merchantBrand('','FP-CAT-009','Katalizator FMIC.Pro Euro 2'),'FMIC.Pro');
 assert.equal(merchantBrand('','250CFP','MENZERNA Cut Force Pro'),'Menzerna');
 assert.equal(merchantBrand('','ECU-SET4-PRO-16','Inny zestaw'),'');
});

import {suggestion,suggestions} from '../app/lib/fmic-editorial.ts';
test('each editorial proposal is bilingual, unique and limited to the exact variant',()=>{
 assert.equal(suggestions.length,10);
 for(const lang of ['pl','en'])assert.equal(new Set(suggestions.map(r=>r[lang])).size,10);
 for(const r of suggestions){
  assert.equal(suggestion(r.sku,r.name).pl,r.pl);
  assert.ok(r.pl.length>=120&&r.en.length>=90);
  assert.equal(suggestion(r.sku,'3x '+r.name),undefined);
 }
});

import {priceScenario,shopStats} from '../app/lib/fmic-scenario.ts';
test('scenario uses margin on sale and rounds up',()=>{
 assert.deepEqual(priceScenario('80,00','20',12000,9500),{floor:10000,atRpm:4000,atMarket:1500,margin:100/3,suggested:10000});
 assert.equal(priceScenario('10','30',2000,1100).floor,1429);
 assert.equal(priceScenario('10','0',1500,2000).suggested,1500);
 for(const bad of ['','0','-1','1e2','1.055']) assert.equal(priceScenario(bad,'10',2000,1100),null);
 assert.equal(priceScenario('10','100',2000,1000),null);
});
test('pending and unreadable offers never count as a lower price',()=>{
 const row={shop:'A',rpm:120,checked:'2026-12-22',cents:null};
 assert.deepEqual(shopStats([row,{...row,checked:''},{...row,cents:100},{...row,cents:125}]),
 [{shop:'A',pending:1,unknown:1,verified:2,alerts:1}]);
});
test('each monitored SKU has only one URL per shop',()=>{
 assert.equal(new Set(watchList.map(r=>new URL(r.url).host+' '+r.sku)).size,watchList.length);
});

test('reviewing published variants leaves other batches independent and never exports source text',()=>{
 const rows=['ABC-001','ABC-002'].map(sku=>({sku,mpn:sku,draft:'Wariant kontrolny '+sku}));
 const result=draftChecks(rows);
 assert.ok(result.every(notes=>notes.some(note=>note.includes('powtarzalny'))));
 assert.ok(!JSON.stringify(result).includes('Wariant kontrolny'));
 assert.ok(!draftChecks(rows.slice(0,1))[0].some(note=>note.includes('powtarzalny')));
});

import {proposal,proposals,templateSample} from '../app/lib/fmic-review.ts';
test('technical suggestions require current supplier identifiers',()=>{
 assert.equal(new Set(proposals.map(d=>d.sku)).size,36);
 assert.equal(templateSample.length,50);
 for(const d of proposals){
  assert.equal(proposal(d.sku,d.name,d.ean),d);
  assert.equal(proposal(d.sku,d.name+'!',d.ean),undefined);
  if(d.ean)assert.equal(proposal(d.sku,d.name,null),undefined);
  else assert.ok(d.pl.includes(d.sku.split('_')[1].replace('mm',' mm')));
 }
});
test('thin spaces in gross prices and reverse accessory matching',()=>{
 for(const space of ['&thinsp;','&#8239;','&#x202F;'])
  assert.equal(publicPrice('Kod produktu: TS-0203-1041 1'+space+'399,00 zł brutto / 1 szt','TS-0203-1041','Inter-Rally'),139900);
 const rules=accessoryRules({"sku":"FMICPRO-TOWEL-002","name":"Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 70x90 cm 620GSM","target_category":["Detailing","Akcesoria"]});
 for(const r of [{"name":"Super miękka rękawica do mycia auta z siateczką FMIC.Pro 27x20 cm","sku":"FMICPRO-WM-001","target_category":["Detailing","Akcesoria","Rękawice i gąbki"]},{"name":"Pad do mycia auta z mikrofibry XL FMIC.Pro 24x24 cm","sku":"FMICPRO-SPONGE-001","target_category":["Detailing","Akcesoria","Rękawice i gąbki"]}]){
  assert.ok(rules.get(r.sku)?.(r));
  assert.equal(rules.get(r.sku)?.({...r,name:'3x '+r.name}),false);
 }
});
