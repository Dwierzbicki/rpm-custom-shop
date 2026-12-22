import test from 'node:test';
import assert from 'node:assert/strict';
import {validGtin,issues,draftXml} from '../app/lib/fmic-merchant.ts';
import {publicPrice,permitted} from '../app/lib/fmic-watch.ts';
import {accessoryRules,reviewedCopy} from '../app/lib/fmic-display.ts';

test('same diameter and product family, no nominal matches by code alone',()=>{
 const target_category=['Układ wydechowy','Kolanka i rury nierdzewne'];
 const pipe={sku:'KWR1M076',name:'Rura nierdzewna 76mm',target_category};
 const elbow={sku:'KW90076',name:'Kolanko nierdzewne 76mm 90 stopni',target_category};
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
 assert.equal(validGtin(row.ean),true);
 assert.equal(validGtin('5907502225862'),false);
 assert.deepEqual(issues(row),[]);
 const xml=draftXml([row]);assert.match(xml,/P&amp;1/);assert.match(xml,/94.05 PLN/);assert.match(xml,/Free_listings/);
 for(const bad of [{ean:''},{image:''},{brand:''},{collision:true},{price:'0.00'},{description:'x'}])assert.doesNotMatch(draftXml([{...row,...bad}]),/<item>/);
 assert.doesNotMatch(draftXml([row,{...row,sku:'P2'}]),/<item>/);
});
