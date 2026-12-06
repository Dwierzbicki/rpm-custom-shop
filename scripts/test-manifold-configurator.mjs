import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium,expect} from 'playwright/test';

const base=new URL(process.env.RPM_BASE_URL??'http://localhost:3110');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname),'Fixture only');
const {RPM_QA_USERNAME:user,RPM_QA_PASSWORD:password,RPM_QA_SECRET:secret,RPM_SCREENSHOTS:screenshots}=process.env;
assert.ok(user&&password&&secret,'Configure local fixture credentials');
const route='/konfigurator-kolektora';
const browser=await chromium.launch();
const profiles=[[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
if(screenshots)await mkdir(screenshots,{recursive:true});

async function giveFixtureSession(context){
 const expires=String(Date.now()+15*60*1000);
 const sign=value=>expires+'.'+createHmac('sha256',secret).update(value).digest('hex');
 await context.addCookies([
  {name:'rpm_site_session',value:sign(JSON.stringify(['rpm-site-v1',expires,user,password])),url:base.origin},
  {name:'rpm_admin_session',value:sign(expires+':'+user+':'+password),url:base.origin},
 ]);
}

try{
 for(const [width,height] of profiles){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<=390,hasTouch:width<=1024});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const result=await page.goto(new URL(route,base).href);
  assert.equal(result.status(),200);
  const logo=page.getByRole('img',{name:'RPM Custom',exact:true});
  await expect(logo).toBeVisible();
  await expect.poll(()=>logo.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await expect(page.getByRole('navigation',{name:'Nawigacja sklepu'}).getByRole('link',{name:'Koszyk'})).toHaveAttribute('href','/koszyk');
  await expect(page.getByRole('search')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Udostępnij konfigurację'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Konfigurator kolektora turbo'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Zobacz wykonanie'})).toHaveCount(0);
  const layout=await page.evaluate(()=>{
   const setup=document.querySelector('.setup').getBoundingClientRect();
   const summary=document.querySelector('.summary').getBoundingClientRect();
   const gallery=document.querySelector('#galeria').getBoundingClientRect();
   return {stacked:setup.bottom<=summary.top,sideBySide:setup.right<=summary.left,galleryAfterQuote:summary.bottom<=gallery.top};
  });
  assert.ok(width<=1024?layout.stacked:layout.sideBySide);
  if(width<=640||width>=1025)assert.ok(layout.galleryAfterQuote);
  if(width<=1024)await expect(page.locator('.mobile-quote')).toBeVisible();else await expect(page.locator('.mobile-quote')).toBeHidden();
  const wastegateGrid=page.locator('.choices-wastegate');
  await expect(wastegateGrid.locator('.choice-full')).toHaveCSS('grid-column','1 / -1');
  const rowSizes=group=>group.locator('.choice:not(.choice-full)').evaluateAll(tiles=>{
   const rows=new Map();
   for(const tile of tiles)rows.set(tile.offsetTop,(rows.get(tile.offsetTop)??0)+1);
   return [...rows.values()];
  });
  assert.deepEqual(await rowSizes(wastegateGrid),[4,4]);
  const flangeRows=await rowSizes(page.locator('.choices-flange'));
  assert.ok(flangeRows.length>=2&&flangeRows.every(size=>size===flangeRows[0]&&size>=2&&size<=3));
  const hero=page.locator('#workshop-image');
  await expect(hero).toBeVisible();
  await expect.poll(()=>hero.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await expect(hero).toHaveCSS('object-fit','contain');
  await expect(page.locator('#galeria figcaption')).toHaveText('Zdjęcie poglądowe');
  const thumbs=page.getByRole('group',{name:'Zdjęcia poglądowe kolektorów'}).getByRole('button');
  await expect(thumbs).toHaveCount(3);
  for(const [index,angle] of [[1,'upper'],[2,'lower']]){
   await thumbs.nth(index).click();
   await expect(hero).toHaveAttribute('src','/manifold-workshop-'+angle+'.webp');
   await expect.poll(()=>hero.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
   await expect(thumbs.nth(index)).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('#galeria figcaption')).toHaveText('Zdjęcie poglądowe');
  }
  await thumbs.first().focus();
  await page.keyboard.press('Enter');
  await expect(hero).toHaveAttribute('src','/manifold-workshop.webp');
  await expect(page.getByRole('group',{name:'Turbo i wastegate'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Ukryty szkic testowy'})).toHaveCount(0);
  const otherManifolds=page.locator('.other-manifolds');
  await expect(otherManifolds.locator('a').first()).toBeHidden();
  await otherManifolds.locator('summary').click();
  await expect(otherManifolds.locator('a').first()).toBeVisible();
  await otherManifolds.locator('summary').click();
  const choice=(name,value)=>page.locator(`input[name="${name}"][value="${value}"]`);
  const pick=(name,value)=>choice(name,value).locator('..').click();
  await choice('silnik','m50').focus();
  await page.keyboard.press('Space');
  await expect(choice('silnik','m50')).toBeChecked();
  await pick('nadwozie','e36');
  await pick('flansza','t3-single');
  await pick('wg','internal');
  await pick('flansza','t4-twin');
  await expect(page.locator('[name=wg]:checked')).toHaveCount(0);
  await expect(choice('wg','internal')).toBeDisabled();
  await pick('wg','wg-45');
  await pick('egt','no');
  await pick('izolacja','none');
  await expect(page.locator('#choice-progress')).toHaveText('5 z 5 wymaganych');
  await expect(page.locator('.price')).toContainText('2500,00');
  await expect(page.locator('.summary [data-cart-add]')).toBeEnabled();
  await expect(page.locator('#wg-live')).toContainText('2 × 45 mm');
  const liveQuote=await context.request.get(new URL(route+'?format=quote&rodzina=bmw&silnik=m50&nadwozie=e36&flansza=t4-twin&wg=wg-45&egt=no&izolacja=none',base).href);
  assert.equal(liveQuote.status(),200);
  const live=await liveQuote.json();assert.equal(live.canOrder,true);assert.equal(live.line.unitPrice,2500);assert.equal(live.line.options.Wastegate,'2× WG');
  await expect(page.getByText('2× WG',{exact:true})).toBeVisible();
  const canonicalSelection=new URL(page.url());
  assert.equal(canonicalSelection.searchParams.get('nadwozie'),'e36');
  assert.equal(canonicalSelection.searchParams.get('flansza'),'t4-twin');
  await expect(page.getByRole('button',{name:'Kopiuj link'})).toHaveCount(0);
  await page.goto(new URL(canonicalSelection.pathname+canonicalSelection.search,base).href);
  await expect(choice('nadwozie','e36')).toBeChecked();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  if(screenshots)await page.screenshot({path:join(screenshots,'manifold-'+width+'.png'),fullPage:true});
  if(width===390||width===1280){
   await pick('flansza','t3-single');
   await expect(page.locator('#wg-live')).toContainText('1 × 45 mm');
   await expect(page.locator('.summary [data-cart-add]')).toBeEnabled();
   await pick('flansza','t4-twin');
   await expect(page.locator('#wg-live')).toContainText('2 × 45 mm');
   await expect(page.locator('.summary [data-cart-add]')).toBeEnabled();
   await page.reload();
   const orderHref=await page.getByRole('link',{name:'Przejdź do produktu i koszyka'}).getAttribute('href');
   assert.equal((await context.request.get(new URL('/api/catalog',base).href)).status(),401);
   await page.getByRole('link',{name:'Przejdź do produktu i koszyka'}).click();
   await expect(page).toHaveURL(/\/site-access\?next=/);
   await giveFixtureSession(context);
   await page.goto(new URL(orderHref,base).href);
   await expect(page.locator('input[name$=rpm-flange][value=t4-twin]')).toBeChecked();
   await expect(page.locator('input[name$=rpm-wg-diameter][value=wg-45]')).toBeChecked();
   await page.getByRole('button',{name:'Dodaj do koszyka',exact:true}).filter({visible:true}).first().click();
   await expect(page.getByRole('link',{name:'Przejdź do koszyka',exact:true})).toBeVisible();
   const [line]=await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]'));
   assert.equal(line.unitPrice,2500);
   assert.equal(line.options.Wastegate,'2× WG');
   await page.goto(new URL(canonicalSelection.pathname+canonicalSelection.search,base).href);
   await expect(page.locator('.summary [data-cart-add]')).toBeEnabled();
   await page.locator('.summary [data-cart-add]').click();
   await expect(page).toHaveURL(/\/koszyk/);
   const direct=await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]'));
   assert.equal(direct.find(item=>item.options?.Wastegate==='2× WG')?.qty,2);
   await page.goto(new URL('/admin/products/manifolds',base).href);
   await expect(page.getByRole('link',{name:'Kolektory',exact:true})).toHaveAttribute('aria-current','page');
   await expect(page.getByText('Produkt poza zakresem',{exact:true})).toHaveCount(0);
   await page.getByRole('button',{name:'Dodaj kolektor 2JZ GE',exact:true}).click();
   await expect(page.getByLabel('Nazwa produktu')).toHaveValue('Kolektor turbo Toyota 2JZ GE RPM Custom');
   await page.getByLabel('Cena brutto (PLN)').fill('3450');
   await page.getByLabel('Nazwa produktu').fill('Lokalny kolektor QA '+width);
   const surcharge=page.getByLabel('Dopłata PLN').first();
   if(!await surcharge.isVisible())await page.getByText('Konfigurator produktu',{exact:true}).click();
   await surcharge.fill('170');
   await page.getByLabel('Widoczność').selectOption('visible');
   const saved=page.waitForResponse(response=>response.url().endsWith('/api/admin/products')&&response.request().method()==='POST');
   await page.getByRole('button',{name:'Zapisz produkt',exact:true}).click();
   const response=await saved;
   assert.equal(response.status(),201);
   const {product}=await response.json();
   assert.equal(product.price,3450);
   assert.equal(product.optionGroups[0].options[0].price,170);
   await page.goto(new URL(route+'?produkt='+product.sku+'&flansza=t3-single&wg=wg-45&egt=no&izolacja=none',base).href);
   await expect(page.locator('.price')).toContainText('3620,00');
  }
  await context.close();
  console.log('PASS manifold configurator '+width+'x'+height);
 }
}finally{await browser.close()}
