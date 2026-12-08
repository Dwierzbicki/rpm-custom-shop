import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const origin=new URL(base);
assert.ok(origin.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(origin.hostname)&&!origin.username&&!origin.password&&origin.pathname==='/'&&!origin.search&&!origin.hash,'Mock catalog regression requires a local server');
const engine=process.env.RPM_UI_BROWSER??'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
  let release;const delay=new Promise(r=>{release=r});
  await page.route('**/api/catalog/fmic?**',async route=>{await delay;await route.fulfill({json:{items:[],total:0,page:1,size:24,path:['Układ paliwowy'],facets:[],includesManual:true}}).catch(()=>{})});
  try{
   await page.goto((process.env.RPM_BASE_URL??'http://127.0.0.1:3000')+'/sklep/uklad-paliwowy');
   const loader=page.locator('[data-rpm-loader="section"]').first();await loader.waitFor({timeout:15000});
   assert.equal(await loader.getAttribute('aria-busy'),'true');
   assert.equal(await loader.locator('.rpm-loader-track span').evaluate(e=>getComputedStyle(e).animationName),'none');
   assert.ok(await loader.evaluate(e=>e.getBoundingClientRect().right<=window.innerWidth+1));
   release();await loader.waitFor({state:'hidden',timeout:15000});
   console.log('PASS loader',engine,width);
  }finally{release();await page.close()}
  const fast=await browser.newPage({viewport:{width,height:800}});
  try{
   await fast.addInitScript(()=>{window.__rpmLoaderFlashes=0;new MutationObserver(()=>{if(document.querySelector('[data-rpm-loader]'))window.__rpmLoaderFlashes++}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-rpm-loader']})});
   await fast.route('**/api/catalog/fmic?**',route=>route.fulfill({json:{items:[],total:0,page:1,size:24,path:['Układ paliwowy'],facets:[],includesManual:true}}));
   await fast.goto((process.env.RPM_BASE_URL??'http://127.0.0.1:3000')+'/sklep/uklad-paliwowy');
   await fast.waitForTimeout(1000);
   assert.equal(await fast.evaluate(()=>window.__rpmLoaderFlashes),0,'fast catalog must not flash the branded loader');
  }finally{await fast.close()}
 }
 for(const width of [360,1280])await listingRegression(browser,engine,width);
 for(const width of [320,900,901])await accessibleFilters(browser,engine,width);
}finally{await browser.close()}

async function listingRegression(browser,engine,width){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 const requests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let failOnce=true;
 const items=[{sku:'QA-LOW',name:'Fixture low',proposed_gross:'100.00',available:true,image:null,brand:'QA'},{sku:'QA-HIGH',name:'Fixture high',proposed_gross:'200.00',available:true,image:null,brand:'QA'}];
 try{
  await page.route('**/api/catalog/fmic?**',async route=>{
   const params=Object.fromEntries(new URL(route.request().url()).searchParams);
   requests.push(params);
   if(params.sort==='priceDesc'&&failOnce){failOnce=false;return route.fulfill({status:503,json:{error:'fixture outage'}})}
   const empty=params.q==='no-match';
   const rows=params.page==='2'?[{...items[0],sku:'QA-PAGE2',name:'Fixture page two'}]:params.sort==='priceDesc'?[...items].reverse():items;
   return route.fulfill({json:{items:empty?[]:rows,total:empty?0:26,page:Number(params.page),size:24,path:['Układ paliwowy'],facets:[],includesManual:true}});
  });
  const first=page.locator('.fplp-card').first();
  const waitSku=sku=>page.locator('.fplp-card[data-listing-sku="'+sku+'"]').waitFor();
  await page.goto(base+'/sklep/uklad-paliwowy');
  await waitSku('QA-LOW');
  const filters=page.locator('#fplp-filters'),toggle=page.locator('.fplp-mobile-filter');
  const openFilters=async()=>{if(width<=900&&!(await filters.isVisible()))await toggle.click()};
  const closeFilters=async()=>{if(width<=900&&await filters.isVisible())await filters.getByRole('button',{name:'Pokaż wyniki'}).click()};
  await openFilters();
  await filters.getByRole('radio',{name:'Dostępne',exact:true}).check();
  await page.getByRole('button',{name:'Usuń filtr: Dostępne',exact:true}).waitFor();
  await waitSku('QA-LOW');
  await filters.getByRole('spinbutton',{name:'Cena od'}).fill('50');
  await filters.getByRole('spinbutton',{name:'Cena do'}).fill('250');
  await filters.getByRole('button',{name:'Zastosuj',exact:true}).click();
  await page.getByRole('button',{name:/Usuń filtr: Cena:/}).waitFor();
  await closeFilters();
  await page.locator('.fplp-sort select').selectOption('priceDesc');
  await page.getByRole('alert').filter({hasText:'Nie udało się pobrać produktów FMIC'}).waitFor();
  const failed=requests.at(-1);
  assert.equal(failed.sort,'priceDesc');assert.equal(failed.stock,'available');assert.equal(failed.min,'50');assert.equal(failed.max,'250');assert.equal(failed.page,'1');
  await page.getByRole('button',{name:'Spróbuj ponownie',exact:true}).click();
  await waitSku('QA-HIGH');
  assert.equal(await first.getAttribute('data-listing-sku'),'QA-HIGH');
  assert.deepEqual(requests.at(-1),failed,'retry keeps query intact');
  await page.getByRole('button',{name:'Następna strona',exact:true}).click();
  await waitSku('QA-PAGE2');
  assert.equal(await page.locator('.fplp-pagination [aria-current=page]').innerText(),'2');
  assert.equal(await page.getByRole('button',{name:'Następna strona',exact:true}).isEnabled(),false);
  await page.getByRole('button',{name:'Widok listy',exact:true}).click();
  await page.locator('.fplp-grid.fplp-list').waitFor();
  // Exercise history persistence with a synthetic product destination; the
  // actual PDP has its own authenticated fixture and routing smoke tests.
  await page.route('**/produkt/**',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture PDP</title><h1>Fixture product destination</h1>'}):route.continue());
  await first.locator('.fplp-name').click();
  await page.getByRole('heading',{name:'Fixture product destination'}).waitFor();
  await page.goBack();
  await page.locator('.fplp-grid.fplp-list [data-listing-sku="QA-PAGE2"]').waitFor();
  assert.equal(await page.locator('.fplp-pagination [aria-current=page]').innerText(),'2');
  assert.equal(await page.locator('.fplp-sort select').inputValue(),'priceDesc');
  await page.getByRole('button',{name:'Usuń filtr: Dostępne',exact:true}).click();
  await waitSku('QA-HIGH');
  assert.equal(requests.at(-1).page,'1');assert.equal(requests.at(-1).stock,'all');assert.equal(requests.at(-1).min,'50');assert.equal(requests.at(-1).sort,'priceDesc');
  assert.equal(await page.locator('.fplp-pagination [aria-current=page]').innerText(),'1');
  await openFilters();
  await filters.locator('#fplp-search').fill('no-match');
  await filters.getByRole('button',{name:'Szukaj',exact:true}).click();
  await page.getByRole('heading',{name:'Brak produktów'}).waitFor();
  await page.getByRole('button',{name:'Wyczyść filtry',exact:true}).click();
  await waitSku('QA-LOW');
  assert.equal(requests.at(-1).q,'');assert.equal(requests.at(-1).sort,'featured');assert.equal(requests.at(-1).min,'');assert.equal(requests.at(-1).max,'');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'listing fits viewport');
  assert.deepEqual(errors,[]);
  console.log('PASS listing filters, retry, pagination, empty state',engine,width);
 }finally{await page.close()}
}

async function accessibleFilters(browser,engine,width){
 const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
 const requests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/api/catalog/fmic?**',route=>{
   requests.push(Object.fromEntries(new URL(route.request().url()).searchParams));
   return route.fulfill({json:{items:[{sku:'QA-A11Y',name:'Fixture',proposed_gross:'150.00',available:true,image:null,brand:'QA'}],total:1,page:1,size:24,path:['Układ paliwowy'],facets:[],includesManual:true}});
  });
  await page.goto(base+'/sklep/uklad-paliwowy');
  await page.locator('[data-listing-sku="QA-A11Y"]').waitFor();
  const filters=page.locator('#fplp-filters'),toggle=page.locator('.fplp-mobile-filter');
  if(width<=900){
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.equal(await filters.isVisible(),false);
   await toggle.focus();await toggle.press('Enter');
   await filters.waitFor();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  }else{
   assert.equal(await toggle.isVisible(),false);await filters.waitFor();
  }
  const min=filters.getByRole('spinbutton',{name:'Cena od'}),max=filters.getByRole('spinbutton',{name:'Cena do'});
  await min.fill('250');await max.fill('100');
  const before=requests.length;
  await max.press('Enter');
  const error=filters.getByRole('alert').filter({hasText:'Cena minimalna nie może być wyższa od maksymalnej.'});
  await error.waitFor();
  assert.equal(await min.getAttribute('aria-invalid'),'true');
  assert.equal(await max.getAttribute('aria-invalid'),'true');
  assert.equal(await min.getAttribute('aria-describedby'),await error.getAttribute('id'));
  assert.equal(await max.getAttribute('aria-describedby'),await error.getAttribute('id'));
  assert.equal(await min.evaluate(e=>document.activeElement===e),true);
  assert.equal(requests.length,before,'invalid range must not request the catalog');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'invalid range message must fit viewport');
  await min.fill('50');await error.waitFor({state:'detached'});
  assert.equal(await min.getAttribute('aria-invalid'),null);
  const updated=page.waitForResponse(r=>{const u=new URL(r.url());return u.pathname==='/api/catalog/fmic'&&u.searchParams.get('min')==='50'&&u.searchParams.get('max')==='100'&&r.ok()});
  await max.press('Enter');await updated;
  assert.ok(requests.some(p=>p.min==='50'&&p.max==='100'));
  if(width<=900){
   await min.press('Escape');
   await filters.waitFor({state:'hidden'});
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.equal(await toggle.evaluate(e=>document.activeElement===e),true);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'listing must fit viewport');
  assert.deepEqual(errors,[]);
  console.log('PASS accessible price filter',engine,width);
 }finally{await page.close()}
}
