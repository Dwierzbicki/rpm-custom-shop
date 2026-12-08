// Read-only storefront regression; uses an already authenticated Playwright storage state.
// RPM_BASE_URL=https://rpmcustom.pl RPM_STORAGE_STATE=/secure/state.json node scripts/test-manifold-pdp-rwd.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.RPM_BASE_URL??'http://localhost:3000';
const profiles=[[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const browser=await chromium.launch({headless:true});
let failures=0;
try{
 for(const [width,height] of profiles){
  const context=await browser.newContext({viewport:{width,height},...(process.env.RPM_STORAGE_STATE?{storageState:process.env.RPM_STORAGE_STATE}:{})});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   for(const sku of ['RPM-00032','RPM-00033']){
    await page.goto(base+'/produkt/produkt/'+sku);
    if(new URL(page.url()).pathname==='/site-access')throw Error('BLOCKED: authenticated storage state required');
    await page.locator('.rpm-manifold-cta a').waitFor();
    const gallery=page.locator('.fmic-pdp-gallery');
    const mainPhoto=gallery.locator('img.detail-photo');
    if(await mainPhoto.count()){
     assert.equal(await mainPhoto.getAttribute('loading'),'eager');
     assert.equal(await mainPhoto.getAttribute('fetchpriority'),'high');
     const lightbox=page.locator('.rpm-fmic-lightbox');
     assert.equal(await lightbox.locator('.rpm-fmic-lightbox-media img').count(),0,'Full-size image must not be mounted before zoom');
     await gallery.getByRole('button',{name:'Powiększ zdjęcie'}).click();
     await lightbox.locator('.rpm-fmic-lightbox-media img').waitFor();
     assert.ok(await lightbox.evaluate(el=>el.open));
     await lightbox.getByRole('button',{name:'Zamknij powiększenie'}).click();
     await lightbox.locator('.rpm-fmic-lightbox-media img').waitFor({state:'detached'});
    }
    const bounds=await gallery.boundingBox();
    assert.ok(bounds&&bounds.height>=200,'Collapsed gallery');
    const title=await page.locator('.rpm-pdp-title').boundingBox();
    const offer=await page.locator('.rpm-pdp-offer').boundingBox();
    assert.ok(title&&offer,'Title and price summary are visible');
    assert.ok(width>=901
      ? title.x>=bounds.x+bounds.width&&offer.x>=bounds.x+bounds.width
      : title.y+title.height<=offer.y&&offer.y+offer.height<=bounds.y,
      'Title and price summary follow the responsive product layout');

    assert.equal(await page.locator('#rpm-pdp-description-title').count(),1);
    assert.equal(await page.locator('.rpm-pdp-key-specs').count(),0,'Manifold highlights should not render');
    assert.equal(await page.locator('.rpm-pdp-section-nav').count(),0,'Redundant section navigation should not render');
    assert.ok(await page.locator('#rpm-pdp-tech-title').isVisible(),'Full specification must remain');
    assert.equal(await page.locator('.rpm-pdp-config').count(),0,'No duplicate configurator');
    assert.equal(await page.locator('.rpm-pdp-quantity').count(),0,'No direct quantity selector');
    assert.equal(await page.locator('button.rpm-pdp-add').count(),0,'No direct add to cart');
    assert.match(await page.locator('.price-large').innerText(),/Od |From /);
    const href=await page.locator('.rpm-manifold-cta a').getAttribute('href');
    const target=new URL(href,base);
    assert.equal(target.pathname,'/konfigurator-kolektora');
    assert.equal(target.searchParams.get('rodzina'),sku==='RPM-00032'?'bmw':'2jz-ge');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,sku);
   }
   await page.goto(base+'/produkt/produkt/102130123');
   await page.locator('.rpm-pdp-key-specs').waitFor();
   assert.ok(await page.locator('.rpm-pdp-highlights>div').count()>0,'Turbo highlights must remain');
   assert.equal(await page.locator('.rpm-pdp-section-nav').count(),0);
   assert.ok(await page.locator('#rpm-pdp-tech-title').isVisible());
   assert.deepEqual(errors,[]);
   console.log('PASS',width,height,'102130123');
  }catch(e){failures++;console.error('FAIL/BLOCKED',width,height,e.message)}
  finally{await context.close()}
 }
}finally{await browser.close()}
if(failures)process.exitCode=1;
