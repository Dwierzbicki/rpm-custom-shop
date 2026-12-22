import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
const base=process.env.RPM_BASE_URL??'',engine=process.env.RPM_UI_BROWSER??'chromium';
assert.equal(process.env.RPM_ADMIN_UI_FIXTURE,'1','explicit isolated fixture required');
assert.equal(base,'http://127.0.0.1:3003','never run against production');
assert.equal(process.env.DATABASE_URL,'postgres://rpm_test:test_password@127.0.0.1:5432/rpm_admin_ui_test');
assert.equal(process.env.ADMIN_USERNAME,'fixture-admin');assert.equal(process.env.ADMIN_PASSWORD,'fixture-password');
const out='test-artifacts/admin-partner';await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit})[engine].launch();
let cookie='';const db=new Pool({connectionString:process.env.DATABASE_URL});let fixtureOrder,fixtureCustomer,fixtureRequest;const paginationIds=[];
const origin='https://rpmcustom.pl',secret='PRIVATE_MARGIN_FIXTURE_'+engine;
const call=(path,body,options={})=>fetch(base+path,{redirect:'manual',method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{'content-type':'application/json',origin,'sec-fetch-site':'same-origin'}),...options},...(body===undefined?{}:{body:JSON.stringify(body)})});
const api=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+await r.clone().text());return r.json()};
const jobsPath='/api/admin/partner-jobs',resultPath=jobsPath+'/result';
const checkBounds=async(page,selector)=>{const metrics=await page.locator(selector).evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));assert.ok(metrics.width>0&&metrics.scroll<=metrics.width+2,JSON.stringify({selector,...metrics}));};
try{
 // HTTP login tests use the production allowlisted Origin only against the isolated loopback fixture.
 assert.equal((await call(jobsPath)).status,401);
 const login={username:'fixture-admin',password:'fixture-password',otp:''};
 assert.equal((await call('/api/admin/login',login,{origin:'https://invalid.example'})).status,403);
 assert.equal((await call('/api/admin/login',{...login,password:'bad'})).status,401);
 const auth=await call('/api/admin/login',login);assert.equal(auth.status,200,await auth.clone().text());
 const raw=auth.headers.get('set-cookie')??'';assert.match(raw,/HttpOnly/i);assert.match(raw,/Secure/i);assert.match(raw,/SameSite=Strict/i);
 cookie=raw.split(';')[0];assert.match(cookie,/^rpm_admin_session=[A-Za-z0-9_-]{43}$/);
 await checkDescriptionPack();
 // Central admin origin check must precede all legacy write handlers even with a valid session.
 assert.equal((await call('/api/admin/products',{}, {origin:'https://evil.example'})).status,403);
 assert.equal((await call('/api/admin/products',{}, {origin:'null'})).status,403);
 const technical=Array.from({length:48},(_,i)=>'TEST '+(i+1)+' · GTX3076 / EMU Black / fixture technical parameters').join('\n')+'\nKONIEC-OPISU-FIXTURE';
 const input={partner:'Turbo Familia fixture',service:'package',vehicle:'BMW E46 '+engine,engine:'M54B30',setupVersion:'V1',technical,scope:'Strojenie i pomiar kontrolny',targetPower:550,appointment:null,internalNotes:secret};
 const {job}=await api(jobsPath,{action:'create',job:input,reviewed:true});
 const id=job.id;
 assert.equal((await call(jobsPath,{action:'status',id,status:'completed',expected:'draft',reason:'invalid'})).status,409);
 await api(jobsPath,{action:'status',id,status:'ready',expected:'draft',reason:''});
 await api(jobsPath,{action:'status',id,status:'sent',expected:'ready',reason:''});
 await api(jobsPath,{action:'appointment',id,appointment:'2026-12-20',expected:'sent'});
 await api(jobsPath,{action:'status',id,status:'scheduled',expected:'sent',reason:''});
 // Isolated fixture only: create completed order, failed receipt and privacy request without any provider call.
 await api('/api/admin/order-notifications?view=queue');
 const email='admin-ui-'+randomUUID()+'@example.invalid';
 fixtureCustomer=(await db.query("INSERT INTO rpm_native_customers(email,password_hash,display_name) VALUES($1,'fixture-no-login','Fixture') RETURNING id::text",[email])).rows[0].id;
 fixtureOrder=(await db.query("INSERT INTO rpm_orders(customer,items,total,status) VALUES($1::jsonb,$2::jsonb,3500,'completed') RETURNING id::text",[JSON.stringify({name:'Fixture',email,city:'Fixture',address:'Fixture',postalCode:'00-001',accountId:fixtureCustomer,payment:{method:'bank_transfer',status:'paid'},shipping:{method:'courier',cost:0},language:'pl'}),JSON.stringify([{sku:'FIX',name:'Fixture',qty:1,unitPrice:3500,options:{}}])])).rows[0].id;
 await db.query("INSERT INTO rpm_order_notifications(order_id,revision,payload,state,delivery_mode,error_code) VALUES($1,0,$2::jsonb,'failed','mock','transport_error')",[fixtureOrder,JSON.stringify({kind:'new',orderId:fixtureOrder,email,message:{subject:'Fixture',html:'Fixture',text:'Fixture'}})]);
 const paginationTag='PAGE-FIXTURE-'+randomUUID();
 const pagination=await db.query("INSERT INTO rpm_orders(customer,items,total,status,created_at) SELECT jsonb_build_object('name',$1::text,'email','pagination@example.invalid','language','pl','payment',jsonb_build_object('status','pending')),jsonb_build_array(jsonb_build_object('sku','FIX-PAGE','name','Pagination product','qty',1,'unitPrice',10)),10,'new',NOW()-g*interval '1 second' FROM generate_series(1,52) g RETURNING id::text",[paginationTag]);paginationIds.push(...pagination.rows.map(r=>r.id));
 fixtureRequest=(await db.query("INSERT INTO rpm_customer_privacy_requests(customer_id,kind) VALUES($1,'access') RETURNING id::text",[fixtureCustomer])).rows[0].id;
 const membershipPath='/api/admin/customers/motolab';
 assert.equal((await fetch(base+membershipPath+'?id='+fixtureCustomer)).status,401);
 const grantContext=await browser.newContext({viewport:{width:1280,height:800}});
 try{
  await grantContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
  const grantPage=await grantContext.newPage();grantPage.setDefaultTimeout(15000);
  await grantPage.route('**'+membershipPath,async route=>{
   if(route.request().method()!=='PUT')return route.continue();
   const r=await fetch(base+membershipPath,{method:'PUT',headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:route.request().postData()});
   return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
  });
  await grantPage.goto(base+'/admin/customers?id='+fixtureCustomer);
  await grantPage.locator('.rpm-customer-detail').getByRole('button',{name:'MotoLab',exact:true}).click();
  await grantPage.getByLabel('Liczba dni dostępu',{exact:true}).fill('30');
  grantPage.once('dialog',d=>d.accept());
  await grantPage.getByRole('button',{name:'Przyznaj / przedłuż dostęp',exact:true}).click();
  await grantPage.getByRole('status').filter({hasText:'Zapisano dostęp.'}).waitFor();
  await grantPage.locator('.rpm-customer-data dd').first().filter({hasText:'Aktywny'}).waitFor();
  const granted=await api(membershipPath+'?id='+fixtureCustomer);
  assert.equal(granted.membership.status,'active');assert.equal(granted.events.length,1);
  await grantPage.setViewportSize({width:390,height:844});await checkBounds(grantPage,'.rpm-admin-workspace');
  await grantPage.screenshot({path:out+'/'+engine+'-motolab-membership.png'});
  grantPage.once('dialog',d=>d.accept());await grantPage.getByRole('button',{name:'Cofnij dostęp',exact:true}).click();
  await grantPage.locator('.rpm-customer-data dd').first().filter({hasText:'Cofnięty'}).waitFor();
  assert.equal((await api(membershipPath+'?id='+fixtureCustomer)).events.length,2);
  console.log('PASS MotoLab admin manual grant and revoke',engine);
  const commercialPath='/api/admin/settings/motolab-commercial';
  assert.equal((await fetch(base+commercialPath)).status,401);
  await grantPage.route('**'+commercialPath,async route=>{
   if(route.request().method()!=='PUT')return route.continue();
   const r=await fetch(base+commercialPath,{method:'PUT',headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:route.request().postData()});
   return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
  });
  await grantPage.goto(base+'/admin/motolab-access');
  const price=grantPage.getByLabel('Cena 30 dni',{exact:true});await price.waitFor();assert.equal(await price.inputValue(),'39,99');
  await price.fill('49,99');await grantPage.getByRole('button',{name:'Dodaj kod rabatowy',exact:true}).click();
  await grantPage.getByLabel('Kod 1',{exact:true}).fill('rpm10');
  await grantPage.getByLabel('Okres kodu 1',{exact:true}).selectOption('30');
  await grantPage.getByLabel('Aktywny w symulacji',{exact:true}).check();
  await grantPage.getByLabel('Kod do symulacji',{exact:true}).fill('rpm10');
  assert.match(await grantPage.getByTestId('motolab-price-estimate').innerText(),/44,99/);
  const prior=(await api(commercialPath)).commercial;assert.equal(prior.price30,3999);assert.deepEqual(prior.codes,[]);
  await grantPage.getByRole('button',{name:'Zapisz cennik i kody',exact:true}).click();
  await grantPage.getByRole('status').filter({hasText:'Zapisano konfigurację sprzedaży.'}).waitFor();
  const saved=(await api(commercialPath)).commercial;assert.equal(saved.price30,4999);assert.equal(saved.revision,prior.revision+1);assert.equal(saved.codes[0].code,'RPM10');
  const stale=await fetch(base+commercialPath,{method:'PUT',headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:JSON.stringify({commercial:prior})});assert.equal(stale.status,409);
  await grantPage.reload();await grantPage.getByLabel('Kod 1',{exact:true}).waitFor();
  assert.equal(await grantPage.getByLabel('Cena 30 dni',{exact:true}).inputValue(),'49,99');
  await checkBounds(grantPage,'.rpm-admin-workspace');
  await grantPage.screenshot({path:out+'/'+engine+'-motolab-commercial.png'});
  console.log('PASS MotoLab commercial pricing, private codes, simulation and persistence',engine);
 }finally{await grantContext.close();await db.query("DELETE FROM rpm_shop_settings WHERE key='motolab-commercial-v1'")}
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
  const context=await browser.newContext({viewport:{width,height}});
  // Loopback HTTP transport only: verify production Secure header above, then install
  // the same real server-issued token in the fixture context without Secure.
  await context.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
  const page=await context.newPage();page.setDefaultTimeout(15000);
  try{
   await page.goto(base+'/admin/orders');
   await page.getByRole('heading',{name:'Zamówienia',exact:true}).waitFor();
   const menu=page.getByRole('button',{name:'Otwórz menu',exact:true}),nav=page.locator('#rpm-admin-navigation'),main=page.locator('.rpm-admin-main');
   if(width<=750){
    await menu.waitFor();assert.equal(await nav.isVisible(),false);
    await menu.click();const dialog=page.getByRole('dialog',{name:'Nawigacja administratora'});await dialog.waitFor();
    const close=dialog.getByRole('button',{name:'Zamknij menu',exact:true});await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Zamknij menu');
    assert.equal(await main.evaluate(e=>e.inert),true);await page.keyboard.press('Shift+Tab');assert.equal(await dialog.evaluate(e=>e.contains(document.activeElement)),true);await page.keyboard.press('Tab');assert.equal(await close.evaluate(e=>e===document.activeElement),true);
    await page.screenshot({path:out+'/'+engine+'-'+width+'-admin-menu.png'});
    await page.keyboard.press('Escape');await menu.waitFor();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Otwórz menu');assert.equal(await main.evaluate(e=>e.inert),false);assert.equal(await nav.isVisible(),false);
    await menu.click();await dialog.waitFor();await page.setViewportSize({width:751,height});await page.waitForFunction(()=>!document.querySelector('.rpm-admin-main').inert&&!document.querySelector('#rpm-admin-navigation').inert);assert.equal(await dialog.count(),0);assert.equal(await nav.isVisible(),true);
    await page.setViewportSize({width:750,height});await page.waitForFunction(()=>document.querySelector('#rpm-admin-navigation').inert);assert.equal(await nav.isVisible(),false);await page.setViewportSize({width,height});
   }else{assert.equal(await nav.isVisible(),true);assert.equal(await main.evaluate(e=>e.inert),false);assert.equal(await nav.evaluate(e=>e.inert),false);assert.equal(await menu.isVisible(),false)}
   const search=page.getByRole('textbox',{name:'Szukaj zamówienia',exact:true});
   const firstPage=page.waitForResponse(r=>r.url().includes('/api/admin/orders?')&&new URL(r.url()).searchParams.get('q')===paginationTag);
   await search.fill(paginationTag);
   const first=await (await firstPage).json();assert.equal(first.orders.length,50);assert.equal(first.hasMore,true);assert.ok(first.orders.every(o=>!('customer' in o)&&!('items' in o)));
   await page.getByRole('status').filter({hasText:'50 zamówień na stronie 1'}).waitFor();
   await page.getByRole('button',{name:'Dalej',exact:true}).click();
   await page.getByRole('status').filter({hasText:'2 zamówień na stronie 2'}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Dalej',exact:true}).isDisabled(),true);
   await checkBounds(page,'.rpm-admin-workspace');await page.screenshot({path:out+'/'+engine+'-'+width+'-orders-page2.png'});
   const olderId=(await page.locator('.rpm-admin-table tbody tr').first().locator('td strong').innerText()).slice(1);
   await page.locator('.rpm-admin-table tbody tr').first().getByRole('button',{name:'Otwórz'}).click();
   await page.getByRole('heading',{name:'Zamówienie #'+olderId,exact:true}).waitFor();
   await page.getByRole('button',{name:'Produkty',exact:true}).click();await page.getByText('Pagination product',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Wróć do listy',exact:false}).click();
   await page.getByRole('status').filter({hasText:'2 zamówień na stronie 2'}).waitFor();
   await page.getByLabel('Status',{exact:true}).selectOption('completed');
   await page.getByText('Brak zamówień spełniających filtry.',{exact:true}).waitFor();
   await page.goto(base+'/admin/orders?orderId='+fixtureOrder);
   await page.getByRole('heading',{name:'Zamówienie #'+fixtureOrder,exact:true}).waitFor();
   await page.getByRole('button',{name:'Odnotuj pełny zwrot',exact:true}).click();
   const refundAmount=page.getByLabel('Zwrócona kwota PLN',{exact:true});await refundAmount.waitFor();assert.equal(await refundAmount.evaluate(e=>e.validity.valueMissing),true);await refundAmount.fill('3500');assert.equal(await refundAmount.evaluate(e=>e.validity.valid),true);
   await page.getByRole('checkbox',{name:'Potwierdzam wykonanie pełnego zwrotu.'}).waitFor();await checkBounds(page,'.rpm-admin-workspace');
   await page.screenshot({path:out+'/'+engine+'-'+width+'-refund.png'});
   const mailRequests=[];const track=r=>{if(/\/api\/admin\/(orders|emails)(\?|$)/.test(r.url()))mailRequests.push(r.url())};page.on('request',track);
   await page.goto(base+'/admin/emails');
   await page.getByRole('heading',{name:'Kolejka wiadomości zamówień'}).waitFor();
   const receiptRow=page.getByRole('row').filter({has:page.getByRole('link',{name:'#'+fixtureOrder,exact:true})});
   await receiptRow.getByText('Przyjęcie zgłoszenia – klient',{exact:true}).waitFor();await receiptRow.getByRole('button',{name:'Ponów',exact:true}).waitFor();
   await checkBounds(page,'.rpm-admin-workspace');await page.screenshot({path:out+'/'+engine+'-'+width+'-mail-queue.png'});
   assert.equal(mailRequests.length,0,'queue must not fetch order summaries or previews');
   await page.getByRole('button',{name:'Podgląd zamówienia',exact:true}).click();
   await page.getByRole('heading',{name:'Podgląd wiadomości',exact:true}).waitFor();
   const picker=page.getByRole('combobox',{name:'Zamówienie',exact:true});
   const searchMail=page.getByRole('textbox',{name:'Szukaj zamówienia',exact:true});
   const lookup=page.waitForResponse(r=>r.url().includes('/api/admin/orders?')&&new URL(r.url()).searchParams.get('q')===email);
   await searchMail.fill(email);
   const lookupResponse=await lookup;assert.equal(lookupResponse.status(),200);assert.ok((await lookupResponse.json()).orders.some(o=>o.id===fixtureOrder));
   await picker.locator('option[value="'+fixtureOrder+'"]').waitFor({state:'attached'});
   assert.ok(mailRequests.every(u=>!u.includes('/api/admin/emails?')),'preview only after selection');
   await picker.selectOption(fixtureOrder);
   await page.locator('p').filter({hasText:'Do: '+email}).waitFor();
   await checkBounds(page,'.rpm-admin-workspace');await page.screenshot({path:out+'/'+engine+'-'+width+'-mail-preview.png'});
   page.off('request',track);
   await page.goto(base+'/admin/customers/privacy-inventory?requestId='+fixtureRequest);
   await page.getByRole('heading',{name:'Inwentarz danych wniosku'}).waitFor();
   const mailKpi=page.getByText('Wiadomości e-mail zamówień',{exact:true});await mailKpi.waitFor();assert.equal(await mailKpi.locator('..').locator('strong').innerText(),'1');
   await checkBounds(page,'.rpm-admin-workspace');await page.screenshot({path:out+'/'+engine+'-'+width+'-privacy.png'});
   await page.goto(base+'/admin/partner-jobs');
   await page.getByRole('heading',{name:'Zlecenia partnerskie',exact:true}).waitFor();
   const card=page.locator('.rpm-partner-list article').filter({has:page.getByRole('heading',{name:input.vehicle+' · M54B30',exact:true})});
   await card.waitFor();assert.equal(await card.getByRole('button',{name:'Usuń',exact:true}).count(),0);
   await checkBounds(page,'.rpm-admin-workspace');await checkBounds(page,'.rpm-partner-list');
   await card.getByRole('button',{name:'Historia',exact:true}).click();
   await card.getByText(/Status · sent → scheduled/).waitFor();
   await page.screenshot({path:out+'/'+engine+'-'+width+'-jobs.png'});
   await page.getByRole('button',{name:'Nowe zlecenie'}).click();
   await page.getByRole('heading',{name:'Nowe zlecenie partnerskie'}).waitFor();
   await page.getByLabel('Usługa',{exact:true}).selectOption('dyno');
   assert.equal(await page.getByRole('button',{name:'Zapisz zlecenie'}).isDisabled(),true);
   await checkBounds(page,'.rpm-admin-workspace');
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Anuluj',exact:true}).click();
   await card.getByRole('link',{name:'Podgląd / PDF'}).click();
   await page.locator('.rpm-partner-paper').getByRole('heading',{name:'TF-'+id,exact:true}).waitFor();
   assert.ok(!(await page.locator('.rpm-partner-paper').innerText()).includes(secret));
   const print=await api(jobsPath+'?printId='+id);assert.ok(!JSON.stringify(print).includes(secret));assert.ok(!('setupId' in print.job));
   await page.screenshot({path:out+'/'+engine+'-'+width+'-print.png'});
   await page.emulateMedia({media:'print'});
   assert.equal(await page.locator('.rpm-admin-nav').isVisible(),false);
   assert.equal(await page.locator('.rpm-partner-print-actions').isVisible(),false);
   assert.equal(await page.locator('.rpm-partner-paper').isVisible(),true);
   if(engine==='chromium'&&width===1280){
    const path=out+'/partner-long-a4.pdf';await page.pdf({path,format:'A4',preferCSSPageSize:true,printBackground:true});
    const text=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'}),info=execFileSync('pdfinfo',[path],{encoding:'utf8'});
    assert.match(info,/Page size:.*A4/);assert.match(text,/KONIEC-OPISU-FIXTURE/);assert.match(text,/TF-/);assert.match(text,/Wynik prac/);assert.doesNotMatch(text,/PRIVATE_MARGIN_FIXTURE|PANEL ADMINISTRATORA|Drukuj \/ zapisz PDF/);
    const pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);assert.ok(pages>=2&&pages<=5,'unexpected PDF page count '+pages);
   }
   await page.emulateMedia({media:'screen'});
   await page.goto(base+'/admin/partner-jobs/result?id='+id);
   if(width===360){
    await page.getByRole('heading',{name:'Wprowadź zwrócony wynik'}).waitFor();
    await page.getByLabel('Podstawa pomiaru',{exact:true}).selectOption('wheel');
    await page.getByLabel('Źródło danych',{exact:true}).selectOption('csv');
    await page.getByLabel('CSV: rpm,power_ps,torque_nm',{exact:true}).fill('rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300');
    assert.equal(await page.getByRole('button',{name:'Zapisz wynik i zakończ zlecenie'}).isDisabled(),true);
    await checkBounds(page,'.rpm-admin-workspace');
    // Actual write via HTTP fixture, not a browser mock. Browser validates the form separately.
    await api(resultPath,{id,run:{title:'Fixture CSV',source:'csv',basis:'wheel',csv:'rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300',fuel:'E50'},reviewed:true,shareWithCustomer:false});
    await page.reload();
   }
   await page.getByRole('heading',{name:'Zapisany wynik · V1'}).waitFor();
   await page.getByRole('button',{name:'Skoryguj wynik'}).click();
   await page.getByLabel('Powód korekty',{exact:true}).fill('Fixture correction');
   assert.equal(await page.getByRole('button',{name:'Zapisz korektę',exact:true}).isDisabled(),true);
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Anuluj korektę'}).click();
   await checkBounds(page,'.rpm-admin-workspace');
   await page.getByRole('link',{name:'Zgłoś do katalogu / sprawdź status'}).click();
   await page.getByRole('heading',{name:'Katalog pomiarów'}).waitFor();await page.getByRole('heading',{name:'Zgłoszenie TF-'+id}).waitFor();
   await page.getByLabel('Udokumentowana podstawa',{exact:true}).selectOption('consent');
   assert.equal(await page.getByRole('button',{name:'Zgłoś do weryfikacji'}).isDisabled(),true);
   await checkBounds(page,'.rpm-admin-workspace');
   await page.screenshot({path:out+'/'+engine+'-'+width+'-review.png'});
   console.log('PASS admin partner UI',engine,width,height);
  }catch(e){await page.screenshot({path:out+'/'+engine+'-'+width+'-failure.png'}).catch(()=>{});throw e}finally{await context.close()}
 }

 // Mutations in these two scenarios are fulfilled entirely in the browser.
 // The authenticated server and existing fixture remain isolated from live services.
 const recoveryContext=await browser.newContext({viewport:{width:1280,height:800}});
 try{
  await recoveryContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
  const page=await recoveryContext.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let failRead=true,failSave=true;
  const product={id:900001,sku:'QA-ADMIN',name:'Fixture product',brand:'QA',category:'Kolektory',engine:'BMW',price:100,configurable:false,description:'Fixture',stockStatus:'order',leadTime:'Fixture',visible:false};
  const saves=[];
  await page.route('**/api/admin/products',r=>{
   if(r.request().method()==='GET'){
    if(failRead){failRead=false;return r.fulfill({status:503,json:{error:'fixture outage'}})}
    return r.fulfill({json:{products:[product]}});
   }
   assert.equal(r.request().method(),'PATCH');const body=r.request().postDataJSON();saves.push(body);
   if(failSave){failSave=false;return r.fulfill({status:503,json:{error:'QA: zapis produktu nieudany'}})}
   return r.fulfill({json:{product:body}});
  });
  await page.goto(base+'/admin/products');
  await page.getByText('Katalog niedostępny',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Dodaj produkt',exact:true}).isEnabled(),false);
  assert.equal(await page.getByRole('button',{name:'Eksport JSON',exact:true}).isEnabled(),false);
  assert.equal(await page.getByText('Brak produktów spełniających filtry.',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Ponów pobieranie',exact:true}).click();
  const productRow=page.getByRole('row').filter({hasText:'QA-ADMIN'});
  await productRow.getByRole('button',{name:'Otwórz',exact:true}).click();
  const price=page.getByLabel('Cena brutto (PLN)',{exact:true});
  await price.fill('125.50');
  await page.getByRole('button',{name:'Zapisz produkt',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'QA: zapis produktu nieudany'}).waitFor();
  assert.equal(Number(await price.inputValue()),125.5);
  await page.getByRole('button',{name:'Zapisz produkt',exact:true}).click();
  await page.getByText('Zapisano w bazie danych',{exact:true}).waitFor();
  assert.deepEqual(saves[0],saves[1]);assert.equal(saves.length,2);assert.equal(saves[1].visible,false);
  assert.equal(await page.getByRole('button',{name:'Zapisz produkt',exact:true}).isEnabled(),false);
  await page.getByRole('button',{name:'Wróć do listy',exact:false}).click();
  await productRow.waitFor();assert.match(await productRow.innerText(),/125,50/);
  let failOrders=true,revision=0;
  const patches=[];
  const order={id:'900001',status:'confirmed',total:100,created_at:'2026-12-07T10:00:00Z',items:[],customer:{name:'Fixture',email:'fixture@example.invalid',address:'Fixture',postalCode:'00-001',city:'Fixture',payment:{status:'pending',method:'bank_transfer'},shipping:{method:'courier',cost:0},lifecycle:{revision:0,history:[]}}};
  await page.route('**/api/admin/orders?*',r=>{
   const params=new URL(r.request().url()).searchParams;
   if(params.has('id'))return r.fulfill({json:{orders:[{...order,customer:{...order.customer,lifecycle:{revision,history:[]}}}]}});
   if(failOrders){failOrders=false;return r.fulfill({status:503,json:{error:'QA: lista niedostępna'}})}
   return r.fulfill({json:{orders:[{id:order.id,name:'Fixture',payment:'pending',total:100,status:'confirmed',created_at:order.created_at}],hasMore:false,page:1}});
  });
  await page.route('**/api/admin/orders',r=>{
   assert.equal(r.request().method(),'PATCH');const body=r.request().postDataJSON();patches.push(body);
   if(patches.length===1){revision=1;return r.fulfill({status:409,json:{error:'Zamówienie zostało zmienione. Odśwież dane.'}})}
   revision=2;return r.fulfill({json:{order:{...order,customer:{...order.customer,payment:{...order.customer.payment,status:'paid'},lifecycle:{revision,history:[]}}}}});
  });
  await page.goto(base+'/admin/orders');
  await page.getByRole('status').filter({hasText:'Nie udało się pobrać listy'}).waitFor();
  assert.equal(await page.getByText('Brak zamówień spełniających filtry.',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Odśwież',exact:true}).click();
  await page.getByRole('row').filter({hasText:'#900001'}).getByRole('button',{name:'Otwórz',exact:true}).click();
  const fillPayment=async()=>{
   await page.getByRole('button',{name:'Potwierdź wpłatę',exact:true}).click();
   await page.getByLabel('Otrzymana kwota PLN',{exact:true}).fill('100');
   await page.getByLabel('Odniesienie do operacji / notatka',{exact:true}).fill('Synthetic fixture');
   await page.getByRole('checkbox',{name:'Potwierdzam otrzymanie pełnej wpłaty.'}).check();
   await page.getByRole('button',{name:'Zapisz operację',exact:true}).click();
  };
  await fillPayment();
  await page.getByRole('alert').filter({hasText:'Zamówienie zostało zmienione'}).waitFor();
  const blockedSubmit=page.locator('.rpm-order-action-form button[type=submit]');
  assert.equal(await blockedSubmit.isEnabled(),false);
  assert.equal(patches.length,1);assert.equal(patches[0].revision,0);
  const refreshed=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/admin/orders'&&new URL(r.url()).searchParams.get('id')==='900001'&&r.status()===200);
  await page.getByRole('button',{name:'Wczytaj aktualną wersję zamówienia',exact:true}).click();
  await refreshed;
  await page.getByRole('heading',{name:'Zamówienie #900001',exact:true}).waitFor();
  await page.getByRole('button',{name:'Potwierdź wpłatę',exact:true}).waitFor();
  await page.locator('.rpm-order-action-form').waitFor({state:'detached'});
  assert.equal(await page.getByLabel('Otrzymana kwota PLN',{exact:true}).count(),0,'refresh clears stale confirmation');
  assert.equal(patches.length,1,'no automatic replay of payment operation');
  await fillPayment();
  await page.getByRole('button',{name:'Odnotuj pełny zwrot',exact:true}).waitFor();
  assert.equal(patches.length,2);assert.equal(patches[1].revision,1);
  assert.deepEqual(errors,[]);
  console.log('PASS admin catalog and order conflict recovery',engine);
 }finally{await recoveryContext.close()}

 // Office recovery and lost-response replay: isolated server, all Office writes
 // and calendar sync fulfilled locally, no real customer, payment or iCloud call.
 for(const width of [390,1280]){
  const officeContext=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
  try{
   await officeContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
   const page=await officeContext.newPage();page.setDefaultTimeout(15000);
   const posts=[],errors=[];let failRead=true,committed=false,calendarCalls=0;
   page.on('pageerror',e=>errors.push(e.message));
   const client={id:901,data:{name:'QA Office',vehicle:'BMW E46'},updated_at:'2026-12-07T10:00:00Z',edit_version:'2026-12-07T10:00:00.000000Z'};
   await page.route('**/api/admin/office/icloud',r=>{calendarCalls++;return r.fulfill({json:{status:'disabled',count:0}})});
   await page.route('**/api/admin/office',r=>{
    if(r.request().method()==='GET'){
     if(failRead){failRead=false;return r.fulfill({status:503,json:{error:'fixture outage'}})}
     return r.fulfill({json:{clients:[client],entries:committed?[{id:902,kind:'job',client_id:901,data:{title:'QA Office repair',status:'Nowe zapytanie',price:'3500',deposit:'0',vehicle:'BMW E46'},updated_at:client.updated_at,edit_version:client.edit_version}]:[]}});
    }
    assert.equal(r.request().method(),'POST');const body=r.request().postDataJSON();posts.push(body);
    assert.equal(body.action,'quick');assert.equal(body.clientId,901);
    if(!committed){committed=true;return r.abort('failed')}
    return r.fulfill({json:{id:902,clientId:901,replayed:true,calendarSync:{status:'disabled',count:0}}});
   });
   await page.goto(base+'/admin/office');
   const office=page.locator('main').filter({has:page.getByRole('heading',{name:'RPM OFFICE',exact:true})});
   await office.getByText('Dane RPM OFFICE niedostępne',{exact:true}).waitFor();
   assert.equal(await office.getByRole('button',{name:'Nowy klient',exact:true}).isEnabled(),false);
   assert.equal(await office.getByRole('button',{name:'Szybkie zlecenie',exact:true}).isEnabled(),false);
   assert.equal(await office.getByRole('heading',{name:'Przegląd warsztatu'}).count(),0);
   assert.equal(calendarCalls,0);
   await office.getByRole('alert').getByRole('button',{name:'Odśwież',exact:true}).click();
   await office.getByRole('heading',{name:'Przegląd warsztatu'}).waitFor();
   await office.getByRole('button',{name:'Szybkie zlecenie',exact:true}).first().click();
   let dialog=page.getByRole('dialog',{name:'Szybkie zlecenie'});
   await dialog.locator('select:has(option[value="901"])').selectOption('901');
   await dialog.getByLabel('Co robimy? *',{exact:true}).fill('QA Office repair');
   await dialog.getByLabel('Ustalona cena (PLN)',{exact:true}).fill('3500');
   await dialog.getByRole('button',{name:'Zapisz zlecenie',exact:true}).click();
   await dialog.getByRole('alert').waitFor();
   assert.equal(posts.length,1);assert.ok(posts[0].requestKey);
   assert.equal(await dialog.getByLabel('Co robimy? *',{exact:true}).inputValue(),'QA Office repair');
   const key=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('rpm-office-quick-draft-v1')).requestKey);
   assert.equal(key,posts[0].requestKey);
   await page.reload();
   await office.getByRole('heading',{name:'Przegląd warsztatu'}).waitFor();
   await office.getByRole('button',{name:'Szybkie zlecenie',exact:true}).first().click();
   dialog=page.getByRole('dialog',{name:'Szybkie zlecenie'});
   await dialog.getByText('Przywrócono szkic',{exact:true}).waitFor();
   assert.equal(await dialog.getByLabel('Co robimy? *',{exact:true}).inputValue(),'QA Office repair');
   assert.equal(await dialog.locator('select:has(option[value="901"])').inputValue(),'901');
   await dialog.getByRole('button',{name:'Zapisz zlecenie',exact:true}).click();
   await dialog.waitFor({state:'detached'});
   await office.getByText('Zapisano zlecenie.',{exact:true}).waitFor();
   assert.deepEqual(posts[0],posts[1]);assert.equal(posts.length,2);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('rpm-office-quick-draft-v1')),null);
   await office.getByRole('button',{name:'QA Office repair',exact:true}).waitFor();
   if(width===390){
    // Exercise the standalone-only button without relying on OS PWA installation.
    await page.addStyleTag({content:'main button[aria-label="Wyloguj"]{display:inline-flex!important}'});
    const logout=office.getByRole('button',{name:'Wyloguj',exact:true});
    await page.evaluate(()=>sessionStorage.setItem('rpm-office-quick-draft-v1','{"job":{"title":"fixture"}}'));
    await page.route('**/api/admin/logout',r=>r.fulfill({status:503,json:{error:'fixture failure'}}));
    await logout.click();
    await office.getByRole('alert').filter({hasText:'Nie udało się zakończyć sesji'}).waitFor();
    assert.equal(await logout.isEnabled(),true);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('rpm-office-quick-draft-v1')),'{"job":{"title":"fixture"}}');
    assert.equal(new URL(page.url()).pathname,'/admin/office');
    await page.unroute('**/api/admin/logout');
    await page.route('**/api/admin/logout',r=>r.fulfill({json:{ok:true}}));
    await page.route('**/admin/login?next=**',r=>r.fulfill({contentType:'text/html',body:'<h1>Fixture login</h1>'}));
    await logout.click();
    await page.getByRole('heading',{name:'Fixture login',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('rpm-office-quick-draft-v1')),null);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS Office recovery and persisted draft replay',engine,width);
  }finally{await officeContext.close()}
 }
 // Real homepage settings publication on the isolated DB. Browser's HTTP
 // loopback is not a production origin: adapt only the write request in this test.
 const hpPath='/api/admin/settings/homepage';
 const anonymous=await fetch(base+hpPath);assert.equal(anonymous.status,401);
 assert.equal((await fetch(base+hpPath+'/history')).status,401);
 assert.equal((await call(hpPath+'/history?before=0')).status,400);
 const anonymousPreview=await fetch(base+'/admin-homepage-preview',{redirect:'manual'});
 assert.equal(anonymousPreview.status,307);assert.match(anonymousPreview.headers.get('location')??'',/\/admin\/login$/);
 assert.equal((await fetch(base+hpPath+'/preview-products?mode=auto')).status,401);
 const privatePreview=await fetch(base+'/admin-homepage-preview',{headers:{cookie},redirect:'manual'});
 assert.equal(privatePreview.status,200);assert.match(privatePreview.headers.get('cache-control')??'',/no-store/);
 assert.equal(privatePreview.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.equal(privatePreview.headers.get('x-frame-options'),'SAMEORIGIN');
 assert.match(privatePreview.headers.get('content-security-policy')??'',/frame-ancestors 'self'/);
 assert.equal((await call(hpPath+'/preview-products?mode=manual')).status,400);
 assert.deepEqual((await api(hpPath+'/preview-products?mode=manual&sku=RPM-NONEXISTENT-HP')).items,[]);
 const initialResponse=await api(hpPath),initialHomepage=initialResponse.homepage;
 const hpContext=await browser.newContext({viewport:{width:1280,height:800}});
 try{
  await hpContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
  const hp=await hpContext.newPage();hp.setDefaultTimeout(15000);
  await hp.route('**'+hpPath,async route=>{
   if(route.request().method()!=='PUT')return route.continue();
   const r=await fetch(base+hpPath,{method:'PUT',headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:route.request().postData()});
   return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
  });
  await hp.goto(base+'/admin/settings/homepage');
  const publish=hp.getByRole('button',{name:'Zapisz i opublikuj',exact:true});await publish.waitFor();
  assert.equal(await publish.isDisabled(),true);
  assert.equal(await hp.getByRole('button',{name:'Widoczność: MotoLab',exact:true}).isDisabled(),true);
  const title=hp.locator('.rpm-homepage-fields input').first();const titleText='HP fixture '+engine;
  await title.fill(titleText);
  await hp.getByRole('button',{name:'Przenieś wyżej: Kolektory turbo RPM Custom',exact:true}).click();
  const featured=hp.getByRole('button',{name:'Widoczność: Polecane produkty',exact:true});
  if(await featured.getAttribute('aria-pressed')==='true')await featured.click();
  await hp.route('**/api/admin/settings/homepage/products?**',route=>route.fulfill({json:{items:[{sku:'RPM-HP-FIXTURE',name:'Fixture Turbo',brand:'RPM Custom',image:null,proposed_gross:'999',category:'Turbosprężarki',source:'RPM',configurable:false}]}}));
  await hp.getByLabel('Tryb rekomendacji',{exact:true}).selectOption('manual');
  assert.equal(await publish.isDisabled(),true,'manual mode needs a product');
  await hp.getByLabel('Szukaj produktu do polecanych',{exact:true}).fill('Fixture Turbo');
  await hp.getByRole('button',{name:'Dodaj RPM-HP-FIXTURE',exact:true}).click();
  await hp.getByRole('button',{name:'Kategoria niżej 1',exact:true}).click();
  // Image provider is mocked, while draft publication and storefront rendering use real DB/API.
  const mediaRoot='https://res.cloudinary.com/fixture/image/upload/v123/rpm-custom/homepage/';
  const heroUrl=mediaRoot+'hero.png',unusedUrl=mediaRoot+'unused.png';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64');
  let uploads=0;
  await hp.route('**/api/admin/upload?scope=homepage',route=>{assert.equal(route.request().method(),'POST');return route.fulfill({json:{url:[heroUrl,unusedUrl][uploads++]}})});
  await hp.route(mediaRoot+'**',route=>route.fulfill({contentType:'image/png',body:png}));
  const upload=hp.getByLabel('Dodaj zdjęcie HP',{exact:true});
  await upload.setInputFiles({name:'hero.png',mimeType:'image/png',buffer:png});
  await hp.getByText('Własne zdjęcia: 1/12',{exact:true}).waitFor();
  await upload.setInputFiles({name:'unused.png',mimeType:'image/png',buffer:png});
  await hp.getByText('Własne zdjęcia: 2/12',{exact:true}).waitFor();
  await hp.getByLabel('Grafika hero',{exact:true}).selectOption(heroUrl);
  await hp.getByLabel('Zdjęcie sekcji kolektorów',{exact:true}).selectOption('/manifold-workshop-upper.webp');
  await hp.getByLabel('Zdjęcie MotoLab',{exact:true}).selectOption('/manifold-workshop-lower.webp');
  await hp.getByLabel('Komputer – poziomo',{exact:true}).press('Home');
  await hp.getByLabel('Telefon – poziomo',{exact:true}).press('End');
  await hp.getByRole('button',{name:'Telefon',exact:true}).click();
  assert.equal(await hp.getByTestId('homepage-media-preview').locator('img').evaluate(e=>e.style.objectPosition),'100% 50%');
  assert.equal(await hp.getByRole('button',{name:'Usuń zdjęcie 1 z biblioteki',exact:true}).isDisabled(),true);
  assert.equal(uploads,2);
  // Private iframe renders the actual storefront using the draft, not the public settings.
  await hp.evaluate(()=>localStorage.setItem('rpm-language','pl'));
  await featured.click(); // show manual recommendations in the draft preview only
  let previewReads=0,publishedReads=0;
  await hp.route('**/api/admin/settings/homepage/preview-products?**',route=>{
   const url=new URL(route.request().url());assert.equal(url.searchParams.get('mode'),'manual');assert.deepEqual(url.searchParams.getAll('sku'),['RPM-HP-FIXTURE']);
   previewReads++;return route.fulfill({json:{items:[{sku:'RPM-HP-FIXTURE',name:'Fixture Turbo',brand:'RPM Custom',image:null,proposed_gross:'999',category:'Turbosprężarki',configurable:false}]}});
  });
  await hp.route('**/api/catalog/featured',route=>{publishedReads++;return route.continue()});
  const previewOpen=hp.getByRole('button',{name:'Podgląd całego HP'});
  await previewOpen.click();
  const dialog=hp.getByRole('dialog',{name:'Podgląd całej strony głównej'});
  const view=dialog.frameLocator('iframe[title="Szkic strony RPM Custom"]');
  await view.getByRole('heading',{name:titleText,exact:true}).waitFor();
  await view.locator('.rpm-home-featured-grid .product-card').filter({hasText:'Fixture Turbo'}).waitFor();
  const previewFrame=hp.frames().find(f=>new URL(f.url()).pathname==='/admin-homepage-preview');assert.ok(previewFrame);
  await previewFrame.waitForFunction(()=>window.innerWidth===1440);
  assert.equal(await view.locator('.rpm-home-category-links>a').first().getAttribute('href'),'/sklep/uklad-chlodzenia/intercoolery');
  assert.match(await view.locator('.drift-hero-photo').evaluate(e=>getComputedStyle(e).backgroundPosition),/0% 45%$/);
  assert.equal(await view.locator('.rpm-store-footer').count(),1);
  assert.equal(await view.locator('.rpm-header-v2').getAttribute('inert'),'');
  const previewOrder=await view.locator('main.rpm-hp-v2').evaluate(el=>Array.from(el.children).map(n=>n.id||n.className));
  assert.ok(previewOrder.indexOf('rpm-home-manifolds')<previewOrder.findIndex(s=>String(s).includes('rpm-home-entry')));
  await dialog.getByRole('button',{name:'Tablet · 768 px',exact:true}).click();await previewFrame.waitForFunction(()=>window.innerWidth===768);
  await dialog.getByRole('button',{name:'Telefon · 390 px',exact:true}).click();await previewFrame.waitForFunction(()=>window.innerWidth===390);
  assert.match(await view.locator('.drift-hero-photo').evaluate(e=>getComputedStyle(e).backgroundPosition),/100% 50%$/);
  await dialog.getByRole('button',{name:'EN',exact:true}).click();await view.getByRole('heading',{name:initialHomepage.hero.titleEn,exact:true}).waitFor();
  assert.equal(await hp.evaluate(()=>localStorage.getItem('rpm-language')),'pl');
  await view.locator('.rpm-home-all-manifolds').evaluate(el=>el.click());assert.equal(new URL(previewFrame.url()).pathname,'/admin-homepage-preview');
  await previewFrame.evaluate(()=>window.postMessage({type:'rpm-homepage-preview-draft-v1',homepage:{},lang:'en'},window.location.origin));
  assert.equal(await view.getByRole('heading',{name:initialHomepage.hero.titleEn,exact:true}).count(),1);
  assert.ok(previewReads>=1);assert.equal(publishedReads,0);
  assert.deepEqual((await (await fetch(base+'/api/homepage')).json()).homepage,initialHomepage,'preview cannot publish draft');
  await hp.screenshot({path:out+'/'+engine+'-homepage-full-preview.png'});
  await dialog.getByRole('button',{name:'Zamknij podgląd HP',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await featured.click(); // restore prior test publication expectations
  console.log('PASS homepage private full preview, responsive widths and draft isolation',engine);
  const publicBefore=await (await fetch(base+'/api/homepage')).json();assert.deepEqual(publicBefore.homepage,initialHomepage,'draft is not published');
  await checkBounds(hp,'.rpm-admin-workspace');await hp.screenshot({path:out+'/'+engine+'-homepage-admin.png'});
  await publish.click();await hp.getByRole('status').filter({hasText:'Opublikowano.'}).waitFor();
  const stored=(await api(hpPath)).homepage;assert.equal(stored.hero.titlePl,titleText);assert.equal(stored.revision,initialHomepage.revision+1);
  assert.equal(stored.sections.find(s=>s.id==='featured').enabled,false);
  assert.deepEqual(stored.featured,{mode:'manual',skus:['RPM-HP-FIXTURE']});
  assert.deepEqual(stored.categories[0],initialHomepage.categories[1]);
  assert.deepEqual(stored.categories[1],initialHomepage.categories[0]);
  assert.deepEqual(stored.media.library,[heroUrl,unusedUrl]);
  assert.equal(stored.media.hero.src,heroUrl);assert.equal(stored.media.hero.desktopX,0);assert.equal(stored.media.hero.mobileX,100);
  assert.equal(stored.media.workshop,'/manifold-workshop-upper.webp');assert.equal(stored.media.motolab,'/manifold-workshop-lower.webp');
  const publicAfter=(await (await fetch(base+'/api/homepage')).json()).homepage;
  assert.deepEqual(publicAfter.media.library,[heroUrl]);
  const stale=await fetch(base+hpPath,{method:'PUT',headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:JSON.stringify({homepage:initialHomepage})});assert.equal(stale.status,409);
  const badOrigin=await fetch(base+hpPath,{method:'PUT',headers:{cookie,origin:'https://evil.invalid','sec-fetch-site':'cross-site','content-type':'application/json'},body:JSON.stringify({homepage:stored})});assert.equal(badOrigin.status,403);
  const guest=await browser.newPage({viewport:{width:1440,height:900}});
  try{
   await guest.route(mediaRoot+'**',route=>route.fulfill({contentType:'image/png',body:png}));
   await guest.goto(base+'/');await guest.getByRole('heading',{name:titleText,exact:true}).waitFor();
   const photo=guest.locator('.drift-hero-photo');
   assert.ok((await photo.evaluate(e=>getComputedStyle(e).backgroundImage)).includes(heroUrl));
   assert.match(await photo.evaluate(e=>getComputedStyle(e).backgroundPosition),/0% 45%$/);
   assert.equal(await guest.locator('.rpm-home-production-intro figure img').getAttribute('src'),'/manifold-workshop-upper.webp');
   assert.equal(await guest.locator('.rpm-motolab-photo img').getAttribute('src'),'/manifold-workshop-lower.webp');
   await guest.setViewportSize({width:390,height:844});
   assert.match(await photo.evaluate(e=>getComputedStyle(e).backgroundPosition),/100% 50%$/);
   await guest.setViewportSize({width:1440,height:900});
   assert.equal(await guest.locator('.rpm-home-featured-grid,#rpm-home-featured-title').count(),0);
   assert.equal(await guest.locator('.rpm-home-category-links>a').first().getAttribute('href'),'/sklep/uklad-chlodzenia/intercoolery');
   const actual=await guest.locator('main.rpm-hp-v2').evaluate(el=>Array.from(el.children).map(n=>n.id||n.className));
   assert.ok(actual.indexOf('rpm-home-manifolds')<actual.findIndex(s=>String(s).includes('rpm-home-entry')));
   await guest.getByRole('button',{name:'English',exact:true}).click();await guest.getByRole('heading',{name:stored.hero.titleEn,exact:true}).waitFor();
  }finally{await guest.close()}
  // A historical version must be archived with its original configuration, not the current draft.
  await hp.getByRole('button',{name:'Pokaż wersję '+stored.revision,exact:true}).waitFor();
  await title.fill('HP newer '+engine);
  await publish.click();await hp.getByRole('status').filter({hasText:'Opublikowano.'}).waitFor();
  const newer=(await api(hpPath)).homepage;assert.equal(newer.revision,stored.revision+1);
  const history=await api(hpPath+'/history');
  assert.deepEqual(history.entries.slice(0,2).map(e=>[e.homepage.revision,e.current]),[[newer.revision,true],[stored.revision,false]]);
  assert.deepEqual(history.entries[1].homepage,stored);
  await hp.getByRole('button',{name:'Pokaż wersję '+stored.revision,exact:true}).click();
  await hp.getByRole('button',{name:'Podgląd wersji '+stored.revision,exact:true}).click();
  const oldDialog=hp.getByRole('dialog',{name:'Podgląd całej strony głównej'});
  await oldDialog.frameLocator('iframe').getByRole('heading',{name:titleText,exact:true}).waitFor();
  await oldDialog.getByRole('button',{name:'Zamknij podgląd HP',exact:true}).click();await oldDialog.waitFor({state:'hidden'});
  await hp.getByRole('button',{name:'Wczytaj wersję '+stored.revision+' jako szkic',exact:true}).click();
  assert.equal(await title.inputValue(),titleText);
  assert.equal((await api(hpPath)).homepage.hero.titlePl,'HP newer '+engine);
  await publish.click();await hp.getByRole('status').filter({hasText:'Opublikowano.'}).waitFor();
  const restored=(await api(hpPath)).homepage;
  assert.deepEqual(restored,{...stored,revision:newer.revision+1});
  assert.deepEqual((await api(hpPath+'/history')).entries.slice(0,3).map(e=>e.homepage.revision),[restored.revision,newer.revision,stored.revision]);
  await hp.getByRole('button',{name:'Pokaż wersję '+restored.revision,exact:true}).waitFor();
  await hp.setViewportSize({width:390,height:844});await checkBounds(hp,'.rpm-admin-workspace');
  await hp.screenshot({path:out+'/'+engine+'-390-homepage-admin.png'});
  console.log('PASS homepage publication history, private historical preview and restore to new revision',engine);
  console.log('PASS homepage admin publication, public SSR and conflict guard',engine);
  console.log('PASS homepage media library upload mock, draft isolation and responsive live crop',engine);
 }finally{
  await hpContext.close();
  // Restore fixture baseline for the next browser, even on assertion failure.
  await db.query("DELETE FROM rpm_shop_settings WHERE key='homepage-v1' OR key LIKE 'homepage-history-v1:%'");
 }
 const logoutContext=await browser.newContext({viewport:{width:1280,height:800}});try{await logoutContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);const logoutPage=await logoutContext.newPage();await logoutPage.goto(base+'/admin/partner-jobs');await logoutPage.route('**/api/admin/logout',route=>route.fulfill({status:503,json:{error:'fixture failure'}}));await logoutPage.getByRole('button',{name:'Wyloguj',exact:true}).click();await logoutPage.getByRole('alert').filter({hasText:'Nie udało się zakończyć sesji. Spróbuj ponownie.'}).waitFor();assert.match(logoutPage.url(),/\/admin\/partner-jobs/);assert.equal(await logoutPage.getByRole('button',{name:'Wyloguj',exact:true}).isEnabled(),true)}finally{await logoutContext.close()}
 const loggedOut=await call('/api/admin/logout',{});assert.equal(loggedOut.status,200);
 assert.equal((await call(jobsPath)).status,401,'revoked cookie must fail');
}finally{try{if(paginationIds.length)await db.query('DELETE FROM rpm_orders WHERE id=ANY($1::bigint[])',[paginationIds]);if(fixtureOrder){await db.query('DELETE FROM rpm_order_notifications WHERE order_id=$1',[fixtureOrder]);await db.query('DELETE FROM rpm_orders WHERE id=$1',[fixtureOrder])}if(fixtureRequest)await db.query('DELETE FROM rpm_customer_privacy_requests WHERE id=$1',[fixtureRequest]);if(fixtureCustomer)await db.query('DELETE FROM rpm_native_customers WHERE id=$1',[fixtureCustomer])}finally{await db.end();await browser.close()}}

async function checkDescriptionPack(){
 const path='/api/admin/suppliers/fmic/description-pack';
 const prefix='PACK-'+randomUUID();
 const keys=[prefix+'-A',prefix+'-B',prefix+'-C'];
 await api(path+'?q='+prefix);
 try{
  await db.query(`INSERT INTO rpm_fmic_catalog(sku,name,source_price,proposed_gross,available,source_category,mapping_status,data)
    SELECT k,k,10,20,true,'test','test','{}'::jsonb FROM unnest($1::text[]) k`,[keys]);
  const {products}=await api(path+'?q='+prefix);
  assert.deepEqual(products.map(p=>p.sku),keys);
  assert.ok(products.every(p=>!('source_price' in p)));
  const drafts=products.map(({sku,name,version})=>({sku,name,version,description:'Opis testowy części.'}));
  assert.equal((await call(path,{drafts:[{...drafts[0],published:true}]})).status,400);
  await db.query("UPDATE rpm_fmic_catalog SET data=jsonb_build_object('mpn','changed') WHERE sku=$1",[keys[1]]);
  await db.query("INSERT INTO rpm_fmic_product_descriptions(sku,description,published) VALUES($1,'original',true)",[keys[2]]);
  assert.deepEqual((await api(path,{drafts})).saved,[keys[0]]);
  assert.deepEqual((await api(path,{drafts})).saved,[]);
  const rows=(await db.query('SELECT description,published FROM rpm_fmic_product_descriptions WHERE sku=ANY($1) ORDER BY sku',[keys])).rows;
  assert.deepEqual(rows,[{description:drafts[0].description,published:false},{description:'original',published:true}]);
  const more=Array.from({length:105},(_,i)=>prefix+'-P'+String(i).padStart(3,'0'));
  keys.push(...more);
  await db.query(`INSERT INTO rpm_fmic_catalog(sku,name,source_price,proposed_gross,available,source_category,mapping_status,data)
    SELECT k,k,10,20,true,'test','exact','{}'::jsonb FROM unnest($1::text[]) k`,[more]);
  const large=await api(path+'?limit=1000&q='+prefix+'-P');
  assert.equal(large.products.length,105);
  const first=await api(path+'?limit=100&q='+prefix+'-P');
  assert.equal(first.products.length,100);
  assert.equal((await api(path+'?limit=5000&q='+prefix+'-P&after='+encodeURIComponent(first.next))).products.length,5);
  const send=async(items,confirmed)=>fetch(base+path,{method:'PUT',body:JSON.stringify({drafts:items}),
    headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json',...(confirmed?{'x-rpm-action':'publish-reviewed'}:{})}});
  const batch=large.products.map(({sku,name,version})=>({sku,name,version,description:'Opis testowy mocowania. Porównaj kształt i punkty mocowania z częścią w samochodzie.'}));
  assert.equal((await send(batch.slice(0,1),false)).status,400);
  const subset=batch.slice(0,4);
  subset[1]={...subset[1],description:subset[1].description+' Średnica 999 mm.'};
  subset[2]={...subset[2],version:'0'.repeat(64)};
  subset[3]={...subset[3],description:'KONFLIKT_NIEROZSTRZYGNIETY '+subset[3].description};
  const result=await (await send(subset,true)).json();
  assert.deepEqual(result.saved,[more[0]]);
  assert.equal(Object.keys(result.held).length,3);
  assert.deepEqual((await (await send(subset,true)).json()).saved,[]);
  assert.deepEqual((await db.query('SELECT sku,published FROM rpm_fmic_product_descriptions WHERE sku=ANY($1)',[more])).rows,[{sku:more[0],published:true}]);
  const context=await browser.newContext();
  try{
   await context.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,sameSite:'Strict'}]);
   const page=await context.newPage();
   page.setDefaultTimeout(12000);
   await page.goto(base+'/admin/suppliers/pricing');
   const review=page.locator('section').filter({hasText:'Kontrola katalogu FMIC'}).last();
   const checkPath='/api/admin/suppliers/fmic/quality';
   assert.equal((await fetch(base+checkPath+'?mode=xml')).status,401);
   await review.getByRole('button',{name:'Sprawdź dane produktów'}).click();
   await review.getByText('Pobierz próbny XML').waitFor();
   const urlReview=base+checkPath+'?mode=review';
   assert.equal((await fetch(urlReview)).status,401);
   const queueResponse=await fetch(urlReview,{headers:{cookie}});
   assert.equal(queueResponse.status,200);
   const snapshot=await queueResponse.json();
   assert.equal(snapshot.groups.length,50);
   assert.ok(snapshot.rows.length<=1000);
   await page.route('**/api/admin/suppliers/fmic/quality?mode=review',route=>route.fulfill({json:{...snapshot,rows:[{sku:'TS-0550-3022',name:'Sensor cap',category:'Test'}]}}));
   await review.getByRole('button',{name:'Wczytaj kolejkę'}).click();
   await review.getByRole('link',{name:'Źródło producenta · TS-0550-3022'}).waitFor();
   const queueFilter=review.getByLabel('Filtr zdjęć i szkiców');
   await queueFilter.fill('NO-MATCH');
   await review.getByText('Braki zdjęć poza HEL · 0').waitFor();
   await queueFilter.fill('sensor');
   await review.getByText('Braki zdjęć poza HEL · 1').waitFor();
   const xml=await fetch(base+checkPath+'?mode=xml',{headers:{cookie}});
   assert.equal(xml.status,200);
   assert.match(await xml.text(),/<rss version="2.0"/);
   await page.route('**/api/admin/suppliers/fmic/watch',route=>route.fulfill({json:[{shop:'Inter-Rally',sku:'TS-0203-1041',url:'https://inter-rally.pl/',checked:'2026-12-22T12:00:00Z',rpm:10000,cents:null,reason:'Brak potwierdzenia zasad odczytu'},{shop:'TOMSON',sku:'TS-0203-1041',url:'https://tomson.com.pl/',checked:'2026-12-22T12:00:00Z',rpm:10000,cents:10003,reason:''},{shop:'4Turbo',sku:'TS-0205-1131',url:'https://www.4turbo.pl/',checked:'2026-12-22T12:00:00Z',rpm:10000,cents:9999,reason:''}]}));
   await page.route('**/api/admin/suppliers/fmic/watch?*',route=>route.fulfill({json:[{day:'2026-12-21',cents:10000,rpm:10000},{day:'2026-12-22',cents:9999,rpm:10000}]}));
   await review.getByRole('button',{name:'Porównaj ceny sklepów'}).click();
   await review.getByRole('link',{name:/Inter-Rally · TS-0203-1041/}).waitFor();
   await review.getByRole('link',{name:/TOMSON · TS-0203-1041/}).waitFor();
   await review.getByText(/RPM taniej o 0,03/).waitFor();
   await review.getByRole('button',{name:'Taniej u konkurencji · 1'}).click();
   await review.getByText(/RPM drożej o 0,01/).waitFor();
   await review.getByText('Symulacja marży',{exact:true}).click();
   await review.getByLabel('Łączny koszt brutto (zł)').fill('80,00');
   await review.getByLabel('Minimalna marża (%)').fill('20');
   await review.getByText(/Propozycja 100,00/).waitFor();
   await review.getByText('Symulacja marży',{exact:true}).click();
   await review.getByRole('button',{name:'Historia · 30 dni'}).click();
   await review.getByRole('img',{name:'Historia cen brutto'}).waitFor();
   await review.getByText(/2026-12-22 · Sklep 99,99/).waitFor();
   await review.getByRole('link',{name:/TOMSON · TS-0203-1041/}).waitFor({state:'hidden'});
   const monitor=page.locator('section').filter({hasText:'Monitor cen FMIC'}).last();
   await monitor.getByRole('button',{name:'Sprawdź katalog i historię'}).click();
   await monitor.getByText(/Cały katalog ·/).waitFor();
   const input=monitor.locator('textarea');
   // As with the homepage test, only the loopback fixture needs an allowed origin.
   const monitorPath='/api/admin/suppliers/fmic/monitor';
   assert.equal((await fetch(base+monitorPath)).status,401);
   await page.route(base+monitorPath,async route=>{
    const req=route.request();
    assert.equal(req.method(),'POST');
    const result=await fetch(base+monitorPath,{method:'POST',body:req.postData(),
     headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'text/plain;charset=UTF-8'}});
    assert.equal(result.status,200);
    await route.fulfill({json:await result.json()});
   });
   await input.fill(keys[0]+';Test;19,99\n'+keys[0]+';Test2;21,00');
   await monitor.getByRole('button',{name:'Porównaj ceny'}).click();
   await monitor.getByText(/Drożej o 0,01/).waitFor();
   for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
    await page.setViewportSize({width,height});
    await monitor.getByRole('checkbox').check();
    assert.equal(await monitor.getByText(/Taniej o 1,00/).count(),0);
    await monitor.getByRole('checkbox').uncheck();
    await monitor.getByText(/Taniej o 1,00/).waitFor();
    assert.ok(await monitor.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+2),'price monitor overflow '+width);
    await monitor.screenshot({path:out+'/'+engine+'-price-monitor-'+width+'.png'});
    await review.getByRole('link',{name:'Pobierz próbny XML'}).waitFor();
    assert.ok(await review.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+2),'catalogue controls overflow '+width);
    await review.screenshot({path:out+'/'+engine+'-catalogue-review-'+width+'.png'});
   }
   // Isolated fixture only. Keep the 5% rule and reprice twice.
   const pricingPath='/api/admin/suppliers/fmic';
   await db.query("UPDATE rpm_fmic_catalog SET source_price=CASE sku WHEN $1 THEN 0.50 WHEN $2 THEN 99 ELSE 1099.01 END WHERE sku=ANY($3)",[keys[0],keys[1],keys.slice(0,3)]);
   await page.route(base+pricingPath,async route=>{
    const req=route.request();
    assert.equal(req.method(),'PUT');
    assert.deepEqual(req.postDataJSON(),{discount:5,expectedDiscount:5});
    const result=await fetch(base+pricingPath,{method:'PUT',body:req.postData(),
     headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'}});
    assert.equal(result.status,200);
    await route.fulfill({json:await result.json()});
   });
   const reprice=page.getByRole('button',{name:'Przelicz ceny FMIC',exact:true});
   page.once('dialog',dialog=>dialog.accept());
   await reprice.click();
   await page.getByText(/Przeliczono [1-9][0-9]* cen\./).waitFor();
   const priced=await db.query("SELECT proposed_gross::text AS price,data->>'proposed_gross' AS value FROM rpm_fmic_catalog WHERE sku=ANY($1) ORDER BY sku",[keys.slice(0,3)]);
   assert.deepEqual(priced.rows,['0.48','94.05','1044.06'].map(price=>({price,value:price})));
   page.once('dialog',dialog=>dialog.accept());
   await reprice.click();
   await page.getByText('Przeliczono 0 cen.',{exact:true}).waitFor();
   await monitor.getByRole('button',{name:'Sprawdź katalog i historię'}).click();
   await monitor.getByText(/Niezgodne z regułą: 0 /).waitFor();
   await page.goto(base+'/admin/product-descriptions');
   const pack=page.locator('details').filter({hasText:'Paczki opisów do ChatGPT'}).first();
   await pack.locator('summary').first().click();
   await page.getByLabel('Plik odpowiedzi ChatGPT').setInputFiles({name:'drafts.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({drafts}))});
   await page.getByRole('button',{name:'Zapisz szkice (3)'}).waitFor();
   for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
    await page.setViewportSize({width,height});
    await pack.getByText(keys[0]+' · '+keys[0],{exact:true}).click();
    await pack.getByText(drafts[0].description,{exact:true}).first().waitFor();
    assert.ok(await pack.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+2),'pack overflow '+width);
    await pack.screenshot({path:out+'/'+engine+'-pack-'+width+'.png'});
    await pack.getByText(keys[0]+' · '+keys[0],{exact:true}).click();
   }
   await page.reload();
   await pack.waitFor();
   if(!(await pack.evaluate(el=>el.open)))await pack.locator('summary').first().click();
   await page.getByLabel('Plik odpowiedzi ChatGPT').setInputFiles({name:'large.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({drafts:batch}))});
   const requests=[];
   let release;
   const gate=new Promise(resolve=>{release=resolve});
   await page.route('**/api/admin/suppliers/fmic/description-pack',async route=>{
    const req=route.request();
    assert.equal(req.method(),'PUT');
    assert.equal(req.headers()['x-rpm-action'],'publish-reviewed');
    const saved=req.postDataJSON().drafts.map(d=>d.sku);
    requests.push(saved.length);
    if(requests.length===1)await gate;
    await route.fulfill({json:{saved,held:{},published:true}});
   });
   page.on('dialog',dialog=>dialog.accept());
   await page.getByRole('button',{name:'Opublikuj sprawdzone (105)'}).click();
   await page.getByRole('button',{name:'Wstrzymaj po serii'}).click();
   release();
   await page.getByRole('button',{name:'Wznów publikację (55)'}).click();
   await page.getByText('Sprawdzono 105 z 105',{exact:false}).waitFor();
   assert.deepEqual(requests,[50,50,5]);
   await page.reload();
   await pack.waitFor();
   if(!(await pack.evaluate(el=>el.open)))await pack.locator('summary').first().click();
   await page.getByText('Historia w tej przeglądarce (1)').waitFor();
  }finally{await context.close()}
 }finally{await db.query('DELETE FROM rpm_fmic_catalog WHERE sku=ANY($1)',[keys])}
}
