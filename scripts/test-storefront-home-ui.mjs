// Run against an isolated shop seeded with visible RPM Custom manifolds.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.RPM_BASE_URL ?? 'http://localhost:3000';
const screenshots = process.env.RPM_UI_SCREENSHOTS;
const profiles = [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const snapshot = {animations:'disabled',style:'nextjs-portal {display:none}'};
const browser = await chromium.launch();

try {
 if (screenshots) await mkdir(screenshots,{recursive:true});
 for (const [width,height] of profiles) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:width<=1024,isMobile:width<=390});
  page.setDefaultNavigationTimeout(60_000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  const hero = page.getByRole('region',{name:'Części do tuningu i motorsportu'});
  const browse = hero.getByRole('link',{name:'Przeglądaj katalog'});
  const own = hero.getByRole('link',{name:'Kolektory RPM Custom'});
  const categories = page.getByRole('navigation',{name:'Przeglądaj kategorie'});
  const manifolds = page.getByRole('region',{name:'Kolektory turbo RPM Custom'});
  await manifolds.locator('.product-card').first().waitFor();
  assert.equal(await browse.getAttribute('href'),'/sklep');
  assert.ok(await categories.getByRole('link',{name:'Intercoolery'}).isVisible());
  assert.ok((await browse.boundingBox()).height>=44);
  assert.ok((await own.boundingBox()).height>=44);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'home fits viewport');
  assert.equal(await page.locator('h1').count(),1);
  if (screenshots) await page.screenshot({...snapshot,path:screenshots+'/'+width+'x'+height+'.png'});
  const catCams = page.getByRole('region',{name:'Wałki rozrządu Cat Cams'});
  const catCamsLink = catCams.getByRole('link',{name:'Poznaj Cat Cams'});
  const rangeLink = catCams.getByRole('link',{name:'Pełna gama produktów'});
  assert.equal(await catCamsLink.getAttribute('href'),'/catcams');
  assert.equal(await rangeLink.getAttribute('href'),'/catcams#catcams-range');
  assert.match(await catCams.innerText(),/M50, M52 i M54B30 oraz Toyoty 2JZ-GTE/);
  const catCamsPhoto = catCams.getByRole('img',{name:'Zbliżenie krzywek wałków Cat Cams'});
  await catCamsPhoto.scrollIntoViewIfNeeded();
  await catCamsPhoto.evaluate(image=>image.decode());
  const photoBox = await catCamsPhoto.boundingBox();
  const linkBox = await catCamsLink.boundingBox();
  assert.ok(linkBox.height>=44 && photoBox.x+photoBox.width<=width);
  assert.ok(width<=760 ? photoBox.y>=linkBox.y+linkBox.height : photoBox.x>=linkBox.x+linkBox.width);
  if (screenshots) await catCams.screenshot({
   ...snapshot,
   style: snapshot.style + ' .rpm-header-v2 {position:relative!important}',
   path:screenshots+'/cat-cams-'+width+'x'+height+'.png',
  });
  await own.click();
  await page.waitForURL(u=>u.hash==='#rpm-home-manifolds');
  await page.waitForFunction(()=>{
   const section=document.querySelector('#rpm-home-manifolds').getBoundingClientRect();
   const header=document.querySelector('.rpm-header-v2').getBoundingClientRect();
   return section.top>=header.bottom-1&&section.top<=header.bottom+55;
  });
  assert.ok(await manifolds.getByRole('link',{name:'Wszystkie kolektory'}).isVisible());
  if (screenshots&&width===390) await page.screenshot({...snapshot,path:screenshots+'/390x844-kolektory.png'});
  const product = manifolds.locator('.product-card').first();
  assert.match(await product.locator('.price').innerText(),/Cena bazowa brutto/);
  const productHref = await product.getAttribute('href');
  await product.click();
  await page.waitForURL(base+productHref);
  await page.locator('.rpm-product-sku').waitFor();
  await page.goBack();
  await manifolds.locator('.product-card').first().waitFor();
  await page.getByRole('button',{name:'English',exact:true}).click();
  assert.ok(await page.getByRole('link',{name:'Browse the catalogue'}).isVisible());
  const englishCatCams = page.getByRole('region',{name:'Cat Cams camshafts'});
  assert.equal(await englishCatCams.getByRole('link',{name:'Full product range'}).getAttribute('href'),'/catcams#catcams-range');
  assert.ok(await page.getByRole('link',{name:'RPM Custom manifolds',exact:true}).isVisible());
  const tools=page.locator('#rpm-motolab .rpm-motolab-tools');
  assert.deepEqual(await tools.getByRole('link').evaluateAll(links=>links.map(link=>link.getAttribute('href'))),['/power-guides','/cr-calculator','/itb-designer','/engine-hardware','/tube-cut-designer']);
  assert.equal(await tools.getByRole('link',{name:'CR Calculator 2D Engine geometry'}).getAttribute('href'),'/cr-calculator');
  const header = page.locator('.rpm-header-v2');
  if(width<=800){
   assert.equal(await header.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(9, 10, 12)');
   assert.equal(await header.getByRole('combobox').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  }
  await page.getByRole('link',{name:'EXPLORE MOTOLAB',exact:true}).click();
  await page.waitForURL(u=>u.hash==='#rpm-motolab');
  await page.waitForFunction(()=>{
   const section=document.querySelector('#rpm-motolab').getBoundingClientRect();
   const header=document.querySelector('.rpm-header-v2').getBoundingClientRect();
   return section.top>=header.bottom-1&&section.top<=header.bottom+55;
  });
  const photo=page.locator('#rpm-motolab .rpm-motolab-photo img');
  await photo.scrollIntoViewIfNeeded();
  await photo.evaluate(image=>image.decode());
  assert.equal(await photo.getAttribute('loading'),'lazy');
  assert.match(await photo.getAttribute('src'),/engine-bay-motorsport\.webp$/);
  const frame=await page.locator('#rpm-motolab .rpm-motolab-photo').boundingBox();
  assert.ok(frame&&frame.width>0&&frame.height>0&&frame.x+frame.width<=width,'photo fits viewport');
  if(width<=760)assert.ok(Math.abs(frame.width/frame.height-1.5)<0.02,'landscape photo frame on phones');
  if(screenshots)await page.locator('#rpm-motolab .rpm-motolab-photo').screenshot({...snapshot,path:screenshots+'/motolab-'+width+'x'+height+'.png'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'English home fits viewport');
  await page.getByRole('navigation',{name:'Shop by category'}).getByRole('link',{name:'Exhaust systems'}).click();
  await page.waitForURL(base+'/sklep/uklad-wydechowy');
  await page.locator('.fplp-heading h1').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height);
  await page.close();
 }

 const page = await browser.newPage({viewport:{width:640,height:900}});
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('.rpm-home-merch .product-card').first().waitFor();
 for (const width of [639,640,641,799,800,801,1019,1020,1021,759,760,761]) {
  await page.setViewportSize({width,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'home breakpoint '+width);
  console.log('PASS breakpoint',width);
 }
 await page.route('**/api/catalog',route=>route.fulfill({status:503,body:'{}'}));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByText('Nie udało się wczytać produktów RPM Custom.').waitFor();
 assert.equal(await page.getByRole('link',{name:'Wszystkie kolektory'}).getAttribute('href'),'/sklep/uklad-wydechowy/kolektory-wydechowe');
 await page.unroute('**/api/catalog');
 await page.route('**/api/catalog',route=>route.fulfill({json:{products:[]}}));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByText('Pełną ofertę kolektorów znajdziesz w katalogu.').waitFor();
 console.log('PASS catalog error and empty states');
} finally {
 await browser.close();
}
