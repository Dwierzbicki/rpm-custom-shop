// Run with the isolated catalog containing the RPM-00032 fixture.
// Order requests are fulfilled in Playwright. No orders reach the server.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://localhost:3000';
const origin=new URL(base);
assert.ok(origin.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(origin.hostname)&&!origin.username&&!origin.password&&origin.pathname==='/'&&!origin.search&&!origin.hash,'Checkout regression must use an isolated loopback server');
const screenshots = process.env.RPM_UI_SCREENSHOTS;
const shipping = {courierPrice:29,freeShippingFrom:10_000,pickupEnabled:true,courierEnabled:true};
const payments = {bankTransferEnabled:true,payOnPickupEnabled:true,bankAccount:'',transferRecipient:'',transferInstructions:''};
const profiles = [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const snapshot = {animations:'disabled',style:'nextjs-portal {display:none}'};
const engine=process.env.RPM_UI_BROWSER??'chromium';
const engines={chromium,firefox,webkit};
assert.ok(Object.hasOwn(engines,engine),'Unknown browser engine');
const browser = await engines[engine].launch();
const fits = page => page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);

try {
 if(screenshots)await mkdir(screenshots,{recursive:true});
 for(const [width,height,returnOnly] of [...profiles.map(([w,h])=>[w,h,false]),...profiles.filter(([w])=>![390,360,1280].includes(w)).map(([w,h])=>[w,h,true])]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,...(engine==='firefox'?{}:{isMobile:width<=390})});
  page.setDefaultNavigationTimeout(60_000);
  const errors=[];
  const orders=[],requestKeys=[];
  let releaseFirstOrder=()=>{},markFirstOrder=()=>{};
  const firstOrderArrived=new Promise(resolve=>{markFirstOrder=resolve});
  const firstOrderHeld=new Promise(resolve=>{releaseFirstOrder=resolve});
  let catalogRequests=0;
  let currentPrice=width===390?2599:2499;
  let conflictOnce=width===390;
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem('rpm-cart',JSON.stringify([{key:'shopping-style-fixture',productId:32,qty:1,unitPrice:2499}]));
  });
  await page.route('**/api/catalog',route=>{catalogRequests++;return route.fulfill({json:{products:[{id:32,sku:'RPM-00032',name:'Kolektor testowy',price:currentPrice,visible:true,stockStatus:'order',brand:'RPM Custom',category:'Kolektory',engine:'BMW',description:'Fixture'}]}})});
  await page.route('**/api/settings',route=>route.fulfill({json:{shipping,payments}}));
  await page.route('**/api/orders',async route=>{
   assert.equal(route.request().method(),'POST');
   orders.push(route.request().postDataJSON());
   assert.equal(orders.at(-1).requestConfirmed,true,'server receives explicit confirmation');
   const requestKey=route.request().headers()['idempotency-key'];
   assert.ok(requestKey);
   requestKeys.push(requestKey);
   assert.deepEqual(orders.at(-1).expected,{unitPrices:[currentPrice],shippingCost:0,total:currentPrice*2});
   if(width===1280&&orders.length===1){
    markFirstOrder();await firstOrderHeld;
    return route.fulfill({status:503,json:{error:'QA: chwilowa niedostępność zamówień'}});
   }
   if(conflictOnce){conflictOnce=false;currentPrice=2699;return route.fulfill({status:409,json:{code:'PRICE_CHANGED',error:'Cena uległa zmianie'}})}
   await route.fulfill({json:{orderId:'QA-012',subtotal:currentPrice*2,total:currentPrice*2,shipping:{cost:0},items:[{name:'Kolektor testowy',qty:2,unitPrice:currentPrice}],payment:{method:width===1280?'bank_transfer':'pay_on_pickup',status:'pending'},paymentInstructions:null,requestOnly:true}});
  });
  await page.goto(base+'/koszyk',{waitUntil:'domcontentloaded'});
  const cart=page.locator('.rpm-cart-page');
  const start=cart.getByRole('button',{name:'Przejdź do zamówienia',exact:true});
  await cart.getByText('SKU: RPM-00032').waitFor();
  assert.ok(await fits(page),'cart fits viewport');
  if(width===390){const accept=cart.getByRole('button',{name:'Akceptuję aktualne ceny',exact:true});await accept.waitFor();assert.equal(await start.isEnabled(),false);await accept.click();await start.waitFor();}
  if(screenshots)await page.screenshot({...snapshot,path:screenshots+'/koszyk-'+width+'.png'});
  await cart.getByRole('button',{name:'Zwiększ ilość'}).click();
  assert.equal((await cart.locator('.rpm-cart-summary-total strong').innerText()).replace(/\s/g,''),`${currentPrice*2},00zł`);
  await start.click();
  const checkout=page.locator('.rpm-checkout-page');
  const summary=checkout.locator('.rpm-checkout-aside');
  const submit=summary.getByRole('button',{name:'Wyślij zgłoszenie zamówienia',exact:true});
  await checkout.getByRole('heading',{name:'Dane kupującego'}).waitFor();
  assert.equal(catalogRequests,1,'direct cart load and checkout must share one catalog read');
  await summary.getByText('29,00 zł',{exact:true}).waitFor();
  assert.ok(await fits(page),'checkout fits viewport');
  if(width<=800)assert.equal(await checkout.locator('input[name=name]').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  if(screenshots)await page.screenshot({...snapshot,path:screenshots+'/zamowienie-'+width+'.png'});
  await checkout.getByRole('radio',{name:'Odbiór osobisty — 0 zł'}).check();
  await checkout.getByRole('radio',{name:width===1280?'Przelew tradycyjny':'Płatność przy odbiorze osobistym',exact:true}).check();
  assert.equal((await summary.locator('.rpm-checkout-grand-total strong').innerText()).replace(/\s/g,''),`${currentPrice*2},00zł`);
  assert.ok(await submit.isEnabled());
  for(const button of [submit]){
   const box=await button.boundingBox();
   assert.ok(box&&box.width>=40&&box.height>=36&&box.x>=-1&&box.x+box.width<=width+1,'checkout CTA outside viewport '+width);
  }
  assert.equal(orders.length,0);

  if(!returnOnly){
   const fields={name:'Test Kupujący',email:'qa@example.invalid',phone:'500600700',address:'Testowa 1',postalCode:'00-001',city:'Warszawa'};
   for(const [name,value] of Object.entries(fields))await checkout.locator('input[name='+name+']').fill(value);
   await submit.click();
   assert.equal(orders.length,0,'native validation still requires consent');
   await summary.getByRole('checkbox').check();
   await submit.click();
   if(width===1280){
    try{
     let arrivalTimer;
     try{await Promise.race([firstOrderArrived,new Promise((_,reject)=>{arrivalTimer=setTimeout(()=>reject(Error('First order did not reach mock API')),15000)})])}
     finally{clearTimeout(arrivalTimer)}
     const pendingSubmit=summary.locator('button[type=submit]');
     assert.equal(await pendingSubmit.isEnabled(),false,'pending checkout disables submit');
     assert.match(await pendingSubmit.innerText(),/Zapisywanie/);
     // A second submit event while the first request is held must not enqueue another request.
     await checkout.locator('form.checkout-form').evaluate(form=>form.requestSubmit());
     assert.equal(orders.length,1);
    }finally{releaseFirstOrder()}
    await checkout.getByRole('alert').filter({hasText:'QA: chwilowa niedostępność zamówień'}).waitFor();
    assert.ok(await submit.isEnabled(),'retry is available after temporary failure');
    for(const [name,value] of Object.entries(fields))assert.equal(await checkout.locator('input[name='+name+']').inputValue(),value,'input survives failed submission');
    assert.equal(await summary.getByRole('checkbox').isChecked(),true);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]')[0]?.qty),2,'cart survives temporary failure');
    assert.equal(orders.length,1);
    await submit.click();
   }
   if(width===390){
    await cart.getByRole('button',{name:'Akceptuję aktualne ceny',exact:true}).waitFor();assert.equal(await start.isEnabled(),false);
    assert.equal(catalogRequests,2,'price conflict must trigger a new catalog read');
    assert.equal(orders.length,1);await cart.getByRole('button',{name:'Akceptuję aktualne ceny',exact:true}).click();await start.click();
    await checkout.getByRole('heading',{name:'Dane kupującego'}).waitFor();await checkout.getByRole('radio',{name:'Odbiór osobisty — 0 zł'}).check();await checkout.getByRole('radio',{name:'Płatność przy odbiorze osobistym',exact:true}).check();
    for(const [name,value] of Object.entries(fields))await checkout.locator('input[name='+name+']').fill(value);
    await summary.getByRole('checkbox').check();await submit.click();
   }
   await checkout.getByText('#QA-012',{exact:true}).waitFor();
   await page.waitForFunction(()=>{
    const heading=document.querySelector('.rpm-confirmation-heading h2');
    const header=document.querySelector('.rpm-header-v2');
    return heading===document.activeElement&&heading.getBoundingClientRect().top>=header.getBoundingClientRect().bottom&&heading.getBoundingClientRect().bottom<=innerHeight;
   });
   assert.ok(await fits(page),'receipt fits viewport');
   assert.equal(await checkout.getByRole('button',{name:'Wróć do koszyka',exact:true}).count(),0);
   assert.equal(await checkout.locator('.rpm-receipt-copy input').count(),0);assert.ok(await checkout.getByText(/Nie dokonuj jeszcze płatności/).isVisible());
   assert.equal(orders.length,width===390||width===1280?2:1);
   if(width===1280){assert.equal(requestKeys[0],requestKeys[1],'retry must reuse the exact idempotency key');assert.deepEqual(orders[0],orders[1],'retry must preserve checkout payload')}
   if(width===390)assert.notEqual(requestKeys[0],requestKeys[1],'accepted price change is a new request identity');
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]').length===0);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('rpm-checkout-request-v2')),null,'successful receipt clears pending key');
   assert.equal(orders.at(-1).shippingMethod,'pickup');
   assert.equal(orders[0].lines[0].qty,2);
   if(screenshots)await page.screenshot({...snapshot,path:screenshots+'/potwierdzenie-'+width+'.png'});
  }else{
   await checkout.getByRole('button',{name:'Wróć do koszyka',exact:true}).click();
   await cart.getByText('SKU: RPM-00032').waitFor();
   await page.getByRole('button',{name:'English',exact:true}).click();
   assert.ok(await cart.getByRole('button',{name:'Proceed to checkout',exact:true}).isVisible());
   assert.ok(await fits(page),'English cart fits viewport');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,height);
  await page.close();
 }
 for(const [width,height] of profiles){
  const grid=await browser.newPage({viewport:{width,height},hasTouch:width<=1024});
  await grid.route('**/api/catalog/fmic?*',route=>route.fulfill({json:{total:2,page:1,size:24,includesManual:true,facets:[],categories:[],items:[63,76].map(mm=>({
   sku:'QA-IC-'+mm,name:'PSR Pulsar Uniwersalny Wydajny Intercooler 600x300x76mm '+mm+'mm Wlot & Wylot',
   proposed_gross:'1771.74',available:true,image:null
  }))}}));
  await grid.goto(base+'/sklep/uklad-chlodzenia/intercoolery',{waitUntil:'domcontentloaded'});
  await grid.locator('.rpm-core-spec').first().waitFor();
  assert.equal(await grid.locator('.rpm-core-spec').count(),2);
  for(const port of [63,76])assert.ok(await grid.getByText('Wlot/wylot Ø'+port+' mm',{exact:true}).isVisible());
  assert.equal(await grid.locator('.fplp-stock').filter({hasText:'Do potwierdzenia'}).count(),2);
  assert.equal(await grid.getByRole('navigation',{name:'Rodzaje intercoolerów'}).getByRole('link').count(),6);
  assert.ok(await fits(grid),'intercooler list fits '+width);
  if(screenshots)await grid.screenshot({...snapshot,fullPage:true,path:screenshots+'/intercoolers-'+engine+'-'+width+'.png'});
  await grid.close();
  const mixed=await browser.newPage({viewport:{width,height},hasTouch:width<=1024});
  const requests=[];
  await mixed.addInitScript(()=>localStorage.setItem('rpm-cart',JSON.stringify([
   {key:'rpm-test',productId:32,qty:1,unitPrice:2499},
   {key:'fmic:QA-1',productId:0,qty:2,fmicSku:'QA-1',unitPrice:120,fmicName:'Test FMIC',fmicAvailable:true}
  ])));
  await mixed.route('**/api/catalog',route=>route.fulfill({json:{products:[{id:32,sku:'RPM-00032',name:'Kolektor testowy',price:2499,visible:true,stockStatus:'order',brand:'RPM Custom',category:'Kolektory',engine:'BMW',description:'Fixture'}]}}));
  await mixed.route('**/api/catalog/fmic/cart-quote',route=>route.fulfill({json:{items:[{sku:'QA-1',name:'Test FMIC',unitPrice:120,available:true,image:null}]}}));
  await mixed.route('**/api/orders',route=>{requests.push('unexpected order');return route.abort()});
  await mixed.route('**/api/catalog/quote-request',route=>{
   requests.push(route.request().postDataJSON().lines);
   return route.fulfill({json:{id:'TEST-1',subtotal:240}});
  });
  await mixed.goto(base+'/koszyk',{waitUntil:'domcontentloaded'});
  await mixed.getByRole('button',{name:'Poproś o wycenę',exact:true}).click();
  assert.match(await mixed.getByText('Wartość produktów dostawcy',{exact:false}).innerText(),/240/);
  const form=mixed.locator('.rpm-fmic-quote-form');
  await form.locator('[name=name]').fill('Test RPM');
  await form.locator('[name=email]').fill('qa@example.invalid');
  await form.locator('[name=consent]').check();
  assert.ok(await fits(mixed),'mixed enquiry fits '+width);
  if(screenshots)await mixed.screenshot({...snapshot,fullPage:true,path:screenshots+'/mixed-'+engine+'-'+width+'.png'});
  await form.getByRole('button',{name:'Wyślij niewiążące zapytanie'}).click();
  await mixed.getByText(/Zapisano zapytanie/).waitFor();
  assert.deepEqual(requests,[[{sku:'QA-1',qty:2,price:120}]]);
  assert.deepEqual(await mixed.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')).map(l=>l.key)),['rpm-test','fmic:QA-1']);
  await mixed.close();
  console.log('PASS supplier group only',engine,width,height);
 }
 const empty=await browser.newPage({viewport:{width:390,height:844}});
 await empty.goto(base+'/koszyk',{waitUntil:'domcontentloaded'});
 await empty.getByRole('heading',{name:'Koszyk jest pusty'}).waitFor();
 assert.ok(await empty.getByRole('button',{name:'Przeglądaj produkty'}).isVisible());
 console.log('PASS empty cart',engine);
 for(const [width,height] of profiles){
  const fallback=await browser.newPage({viewport:{width,height},hasTouch:width<=1024});
  await fallback.addInitScript(()=>localStorage.setItem('rpm-cart',JSON.stringify([{key:'pickup-fixture',productId:32,qty:1,unitPrice:2499}])));
  await fallback.route('**/api/catalog',route=>route.fulfill({json:{products:[{id:32,sku:'RPM-00032',name:'Kolektor testowy',price:2499,visible:true,stockStatus:'order',brand:'RPM Custom',category:'Kolektory',engine:'BMW',description:'Fixture'}]}}));
  await fallback.route('**/api/settings',route=>route.fulfill({json:{shipping,payments:{...payments,bankTransferEnabled:false}}}));
  await fallback.route('**/api/orders',route=>route.abort());
  await fallback.goto(base+'/koszyk',{waitUntil:'domcontentloaded'});
  await fallback.getByRole('button',{name:'Przejdź do zamówienia',exact:true}).click();
  await fallback.getByText(/Dostawa kurierem jest chwilowo niedostępna/).waitFor();
  assert.ok(await fallback.locator('input[name=shippingMethod][value=courier]').isDisabled());
  assert.ok(await fallback.locator('input[name=shippingMethod][value=pickup]').isChecked());
  assert.ok(await fallback.locator('input[name=paymentMethod][value=pay_on_pickup]').isChecked());
  assert.ok(await fits(fallback),'pickup message fits '+width);
  if(screenshots)await fallback.screenshot({...snapshot,fullPage:true,path:screenshots+'/pickup-'+engine+'-'+width+'.png'});
  await fallback.close();
  console.log('PASS pickup fallback',engine,width,height);
 }
}finally{
 await browser.close();
}
