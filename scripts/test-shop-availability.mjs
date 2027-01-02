import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {chromium,firefox,webkit,expect} from 'playwright/test';
import {Pool} from 'pg';
const base=process.env.RPM_BASE_URL,engine=process.env.RPM_UI_BROWSER??'chromium';
assert.equal(base,'http://127.0.0.1:3005');assert.equal(process.env.RPM_AVAILABILITY_FIXTURE,'1');
const fixtureDb=new URL(process.env.DATABASE_URL);assert.equal(fixtureDb.hostname,'127.0.0.1');assert.equal(fixtureDb.port,'5432');assert.equal(fixtureDb.pathname,'/rpm_admin_ui_test');assert.equal(fixtureDb.username,'rpm_test');
const secret=process.env.ADMIN_SESSION_SECRET,user=process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD;
assert.ok(user&&password&&secret&&secret.length>=32);
const expires=String(Date.now()+3600000);
const site=expires+'.'+createHmac('sha256',secret).update(JSON.stringify(['rpm-site-v1',expires,user,password])).digest('hex');
const db=new Pool({connectionString:process.env.DATABASE_URL});
const endpoint='/api/admin/settings/availability',origin='https://rpmcustom.pl';
const browser=await ({chromium,firefox,webkit})[engine].launch(engine==='chromium'&&process.env.RPM_CHROMIUM_PATH?{executablePath:process.env.RPM_CHROMIUM_PATH}:undefined);
const out='test-artifacts/shop-availability';await mkdir(out,{recursive:true});
let cookies='rpm_site_session='+site;
const request=(path,{method='GET',body,cookie='',requestOrigin=origin,key}={})=>fetch(base+path,{method,redirect:'manual',headers:{...(cookie?{cookie}:{}),...(key?{'idempotency-key':key}:{}),...(body===undefined?{}:{'content-type':'application/json',origin:requestOrigin,'sec-fetch-site':'same-origin'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
const save=async(availability)=>{const r=await request(endpoint,{method:'PUT',body:{availability},cookie:cookies});assert.equal(r.status,200,await r.clone().text());assert.deepEqual((await r.json()).availability,availability)};
const quote='/konfigurator?format=quote&produkt=RPM-99991&rodzina=2jz-ge&flansza=t3-single&wg=internal';
const config=quote.replace('format=quote&','');
const inquiryBody={selection:'produkt=RPM-99991&flansza=t3-single&wg=internal',expectedPrice:2500,name:'Fixture Client',email:'fixture@example.test',notes:'Fixture project',consent:true};
const fixture={id:99991,sku:'RPM-99991',name:'Fixture kolektor 2JZ',brand:'RPM Custom',category:'Kolektory wydechowe nierdzewne',price:2500,engine:'Toyota 2JZ',description:'Isolated test fixture',visible:true,stockStatus:'order',leadTime:'Test',configurable:true,images:[],optionGroups:[{id:'rpm-egt',name:'EGT',required:false,options:[{id:'no',label:'Bez EGT',price:0},{id:'yes',label:'Czujnik EGT',price:350}]},{id:'rpm-thermal-insulation',name:'Izolacja termiczna',required:false,options:[{id:'none',label:'Bez izolacji',price:0},{id:'termshield',label:'TermShield',price:1600}]}]};
try{
 await db.query("CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS rpm_catalog(id INTEGER PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS rpm_catalog_deleted(id INTEGER PRIMARY KEY)");
 await db.query("DELETE FROM rpm_shop_settings WHERE key='availability'");await db.query("INSERT INTO rpm_catalog(id,data) VALUES($1,$2::jsonb) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data",[fixture.id,JSON.stringify(fixture)]);
 assert.equal((await request(endpoint)).status,401);
 const login=await request('/api/admin/login',{method:'POST',body:{username:user,password,otp:''},cookie:cookies});
 assert.equal(login.status,200,await login.clone().text());const admin=login.headers.get('set-cookie').split(';')[0];cookies+='; '+admin;
 const initial=await request(endpoint,{cookie:cookies});assert.deepEqual((await initial.json()).availability,{shopEnabled:false,configuratorEnabled:true});
 assert.equal((await request(endpoint,{method:'PUT',body:{availability:{shopEnabled:true,configuratorEnabled:true}},cookie:cookies,requestOrigin:'https://invalid.example'})).status,403);
 assert.equal((await request(endpoint,{method:'PUT',body:{availability:{shopEnabled:'true',configuratorEnabled:true}},cookie:cookies})).status,400);
 for(const path of ['/sklep','/produkt/test/RPM-99991','/koszyk','/checkout']){const r=await request(path);assert.equal(r.status,503,path);assert.match(await r.text(),/SKLEP W TRAKCIE BUDOWY/)}
 for(const path of ['/api/catalog','/api/orders','/api/catalog/quote-request','/api/account/motolab/checkout']){
  const r=await request(path,{method:path==='/api/catalog'?'GET':'POST',...(path==='/api/catalog'?{}:{body:{}}),cookie:cookies});
  assert.equal(r.status,503,path);assert.equal((await r.json()).code,'SHOP_CLOSED');
 }
 const q=await request(quote);assert.equal(q.status,200,await q.clone().text());const data=await q.json();assert.equal(data.price,2500);assert.equal(data.inquiryOnly,true);assert.equal(data.canOrder,true);
 assert.equal((await request(quote.replace('/konfigurator?','/konfigurator-kolektora?'))).status,200);
 const addons=await (await request(quote+'&egt=yes&izolacja=termshield')).json();assert.equal(addons.price,4450);assert.equal(addons.canOrder,true);
 const legacy=await request('/konfigurator-kolektora?rodzina=bmw&silnik=m52');
 assert.equal(legacy.status,307);
 assert.equal(legacy.headers.get('location'),'/konfigurator?rodzina=bmw&silnik=m52');
 assert.equal((await request('/api/admin/manifold-inquiries')).status,401);
 const key=randomUUID();
 const post=(body,key=randomUUID(),requestOrigin=origin)=>request('/api/manifold-inquiries',{method:'POST',body,key,requestOrigin});
 assert.equal((await post(inquiryBody,randomUUID(),'https://invalid.example')).status,403);
 assert.equal((await post({...inquiryBody,expectedPrice:1})).status,409);
 assert.equal((await post({...inquiryBody,selection:'produkt=RPM-99991&flansza=t4-single&wg=internal'})).status,409);
 const first=await post(inquiryBody,key);assert.equal(first.status,200,await first.clone().text());const receipt=await first.json();assert.match(receipt.reference,/^M-\d+$/);assert.equal(receipt.price,2500);
 assert.deepEqual(await (await post(inquiryBody,key)).json(),receipt);
 assert.equal((await post({...inquiryBody,notes:'conflict'},key)).status,409);
 const records=await request('/api/admin/manifold-inquiries',{cookie:cookies});
 assert.equal(records.status,200);const row=(await records.json()).requests.find(r=>'M-'+r.id===receipt.reference);assert.equal(row.configuration.sku,fixture.sku);assert.equal(row.price,2500);assert.equal(row.customer.notes,'Fixture project');
 assert.equal((await request('/api/admin/manifold-inquiries',{method:'PATCH',cookie:cookies,body:{id:row.id,status:'contacted'}})).status,200);

 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<=1024});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   assert.equal((await page.goto(base+'/sklep')).status(),503);
   await expect(page.getByRole('link',{name:'Przejdź do konfiguratora kolektorów'})).toBeVisible();
   await expect.poll(()=>page.locator('.photo').evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
   assert.ok(await page.locator('.photo').evaluate(e=>getComputedStyle(e).objectFit==='contain'&&Math.abs(e.width/e.height-e.naturalWidth/e.naturalHeight)<0.02));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.screenshot({path:out+'/'+engine+'-'+width+'-closed.png',fullPage:true});
   const catalogCalls=[];
   page.on('request',req=>{if(new URL(req.url()).pathname.startsWith('/api/catalog'))catalogCalls.push(req.url())});
   assert.equal((await page.goto(base+'/')).status(),200);
   await expect(page.locator('.workshop-nav')).toBeVisible();
   for(const selector of ['#rpm-home-manifolds','#rpm-custom-home','#rpm-motolab','#kontakt'])await expect(page.locator(selector)).toBeVisible();
   await expect(page.locator('a[href^="/sklep"],a[href^="/produkt"],a[href^="/koszyk"],a[href^="/checkout"],[role="search"],.product-card,.rpm-home-category-links')).toHaveCount(0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(catalogCalls,[]);
   await page.screenshot({path:out+'/'+engine+'-'+width+'-workshop.png',fullPage:true});
   const engineLink=page.locator('.rpm-mh-start nav a[href="/konfigurator?produkt=RPM-99991"]');
   await expect(engineLink).toBeVisible();
   await page.getByRole('button',{name:'English',exact:true}).click();
   await expect(page.locator('#rpm-engine-pick')).toHaveText('Start with your engine');
   await page.getByRole('button',{name:'Polski',exact:true}).click();
   if(width<=680){
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    await expect(page.locator('.rpm-mh-fixed')).toBeInViewport();
   }
   await engineLink.click();
   await expect(page.locator('[data-sku="RPM-99991"][aria-pressed=true]')).toBeVisible();
   await page.goto(base+'/');
   await page.locator('.workshop-nav a[href="/konfigurator"]').click();await expect(page).toHaveURL(/\/konfigurator$/);
   await page.goto(base+config);
   await expect(page.getByRole('heading',{name:'Wybierz silnik i nadwozie'})).toBeVisible();
   for(const name of ['Dalej →','Dalej →','Dalej →','Podsumowanie →']){
    const button=page.getByRole('button',{name,exact:true});await expect(button).toBeEnabled();
    if(name==='Podsumowanie →'){await page.getByRole('button',{name:/Czujnik EGT/}).click();await page.getByRole('button',{name:/TermShield/}).click();await expect(page.locator('#price')).toContainText(/4\s?450/);}
    await page.screenshot({path:out+'/'+engine+'-'+width+'-stage-'+(await page.locator('.mobile-steps .step.active .num').textContent())+'.png',fullPage:true});
    await button.click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   }
   await expect(page.getByRole('button',{name:'Wyślij zapytanie'})).toBeEnabled();
   await expect(page.locator('#price')).toContainText(/4\s?450/);
   await page.locator('#contact-name').fill('Fixture Browser');await page.locator('#contact-email').fill('fixture@example.test');await page.locator('#contact-consent').check();
   await page.route('**/api/manifold-inquiries',async route=>{
    const r=await fetch(base+'/api/manifold-inquiries',{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json','idempotency-key':route.request().headers()['idempotency-key']},body:route.request().postData()});
    return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
   });
   await page.getByRole('button',{name:'Wyślij zapytanie'}).click();await expect(page.getByText(/Zapytanie M-\d+ zostało zapisane/)).toBeVisible();
   assert.equal(await page.evaluate(()=>localStorage.getItem('rpm-cart')),null);
   await page.screenshot({path:out+'/'+engine+'-'+width+'-inquiry.png',fullPage:true});
   await page.getByRole('link',{name:'Strona główna RPM'}).click();await expect(page.locator('.workshop-nav')).toBeVisible();
   await context.addCookies([{name:'rpm_site_session',value:site,url:base},{name:'rpm_admin_session',value:admin.split('=')[1],url:base}]);
   await page.route('**'+endpoint,async route=>{if(route.request().method()!=='PUT')return route.continue();const r=await fetch(base+endpoint,{method:'PUT',headers:{cookie:cookies,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:route.request().postData()});return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()})});
   await page.goto(base+'/admin/settings/availability');const toggle=page.getByRole('switch',{name:/Sprzedaż sklepowa/});
   await expect(toggle).not.toBeChecked();await expect(page.getByRole('switch',{name:/Konfigurator kolektorów/})).toBeChecked();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.screenshot({path:out+'/'+engine+'-'+width+'-admin.png',fullPage:true});
   await toggle.check();await page.getByRole('button',{name:'Zapisz ustawienia'}).click();await expect(page.getByRole('status')).toContainText('Zapisano dostępność sklepu');
   assert.equal((await request('/api/catalog')).status,200);
   assert.equal((await request('/api/admin/settings/availability')).status,401);
   assert.equal((await (await request(quote)).json()).inquiryOnly,false);
   await toggle.uncheck();await page.getByRole('button',{name:'Zapisz ustawienia'}).click();await expect(page.getByRole('status')).toContainText('Zapisano dostępność sklepu');
   await page.reload();await expect(toggle).not.toBeChecked();assert.equal((await request('/api/catalog')).status,503);
   await page.route('**/api/admin/manifold-inquiries',async route=>{
    if(route.request().method()!=='PATCH')return route.continue();
    const r=await fetch(base+'/api/admin/manifold-inquiries',{method:'PATCH',headers:{cookie:cookies,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},body:route.request().postData()});
    return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
   });
   await page.goto(base+'/admin/manifold-inquiries');await expect(page.getByRole('heading',{name:'Zapytania o kolektory',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Otwórz',exact:true}).first().click();
   await expect(page.getByText('Fixture Browser',{exact:false}).first()).toBeVisible();
   await expect(page.getByText(/4\s?450,00/)).toBeVisible();
   await expect(page.locator('dl[aria-label="Parametry konfiguracji"] dd').filter({hasText:'T3 Single Scroll'})).toBeVisible();
   assert.ok(await page.locator('dl[aria-label="Parametry konfiguracji"]').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   const inquiryStatus=page.getByRole('combobox',{name:'Status'});await inquiryStatus.selectOption('contacted');await expect(inquiryStatus).toHaveValue('contacted');await expect(inquiryStatus).toBeEnabled();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.screenshot({path:out+'/'+engine+'-'+width+'-inquiry-admin.png',fullPage:true});

   assert.deepEqual(errors,[]);console.log('PASS',engine,width+'×'+height,'closed page, inquiry, admin switch, persisted state');
  }finally{await context.close()}
 }
 assert.equal((await request('/api/admin/manifold-inquiries',{cookie:cookies})).status,200);
 await save({shopEnabled:true,configuratorEnabled:false});assert.equal((await post(inquiryBody)).status,503);assert.equal((await request('/api/catalog')).status,200);assert.equal((await request(quote)).status,503);
 assert.match(await (await request('/konfigurator')).text(),/KONFIGURATOR NIEDOSTĘPNY/);
 await save({shopEnabled:false,configuratorEnabled:false});assert.doesNotMatch(await (await request('/')).text(),/href="\/konfigurator"/);
 await save({shopEnabled:false,configuratorEnabled:true});
}finally{await db.query("DELETE FROM rpm_manifold_inquiries WHERE configuration->>'sku'=$1",[fixture.sku]).catch(()=>{});await db.query('DELETE FROM rpm_public_rate_limits WHERE key=ANY($1::text[])',[['unknown','127.0.0.1','::1','::ffff:127.0.0.1'].map(ip=>createHash('sha256').update('manifold-inquiry:'+ip).digest('hex'))]).catch(()=>{});await db.query("DELETE FROM rpm_shop_settings WHERE key='availability'").catch(()=>{});await db.query('DELETE FROM rpm_catalog WHERE id=$1',[fixture.id]).catch(()=>{});await db.end();await browser.close()}
