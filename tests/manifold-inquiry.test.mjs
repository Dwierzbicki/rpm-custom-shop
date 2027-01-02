import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../app/konfigurator-kolektora/route.ts',import.meta.url),'utf8');
const script=vm.runInNewContext(source.match(/const pageScript=(`[\s\S]*?`);/)[1]);
new vm.Script(script);
const action=script.slice(script.indexOf('async function addCart()'),script.indexOf('addButtons.forEach(b=>{b.hidden=false;'));
async function scenario({locked=true,price=5600,stale=false,changedMode=false}={}){
 const changes=[],fields={'inquiry-message':{},'summary-title':{textContent:'Toyota 2JZ'},'copy-result':{},'cart-status':{}};
 const latest={price:5600,canOrder:true,line:{key:'T4',productId:33,qty:1},details:[{label:'WG',value:'44 mm'},{label:'Notatka',value:'PRIVATE'}]};
 const ctx={
  latest,revision:0,busy:false,steps:[],addButtons:[{}],notes:[],status:{},currency:new Intl.NumberFormat('pl-PL'),
  actionLabel:locked?'Zapytaj o wycenę':'Dodaj do koszyka',
  syncGarage(){},syncPhone(){},apply(){changes.push('review')},
  requestQuote:async()=>{if(stale)ctx.revision++;return {...latest,price,...(changedMode?{inquiryOnly:!locked}:{})}},
  params:()=>new URLSearchParams('rodzina=2jz-ge&flansza=T4&egt-note=PRIVATE'),
  inquiry:locked?{dataset:{privateLabel:'Notatka'},showModal(){changes.push('dialog')}}:null,
  document:{getElementById:id=>fields[id]},location:{origin:'https://rpmcustom.pl',pathname:'/konfigurator-kolektora',assign:path=>changes.push(path),reload:()=>changes.push('reload')},
  localStorage:{getItem(){changes.push('read');return '[]'},setItem(k){changes.push(k)}},window:{dispatchEvent(){}},Event
 };
 await vm.runInNewContext(action+';addCart()',ctx);
 return {changes,text:fields['inquiry-message'].value,status:ctx.status.textContent};
}
test('public enquiry contains current quote, without EGT notes or cart operations',async()=>{
 const {changes,text}=await scenario();
 assert.deepEqual(changes,['dialog']);
 assert.match(text,/Toyota 2JZ/);assert.match(text,/44 mm/);assert.match(text,/5\s?600/);
 assert.match(text,/konfigurator-kolektora\?rodzina=2jz-ge&flansza=T4/);
 assert.doesNotMatch(text,/PRIVATE|egt-note/);
});
test('price change requires review even in enquiry mode',async()=>{
 const result=await scenario({price:5700});assert.deepEqual(result.changes,['review']);assert.match(result.status,/ponownie/);
});
test('stale response cannot open a dialog',async()=>assert.deepEqual((await scenario({stale:true})).changes,[]));
test('ordinary cart path still saves and navigates',async()=>assert.deepEqual((await scenario({locked:false})).changes,['read','rpm-cart','/koszyk']));

test('a shop switch after opening the configurator reloads before any cart write',async()=>assert.deepEqual((await scenario({locked:false,changedMode:true})).changes,['reload']));
