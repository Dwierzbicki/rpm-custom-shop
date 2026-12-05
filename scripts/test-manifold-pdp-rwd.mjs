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
    await page.locator('.rpm-pdp-config').waitFor();
    const gallery=page.locator('.fmic-pdp-gallery');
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
    const add=page.locator('.rpm-pdp-add');
    assert.equal(await add.isDisabled(),true);
    const choose=async(group,value)=>page.locator('input[type=radio][name="'+sku+'-'+group+'"][value="'+value+'"]').check();
    if(sku==='RPM-00032'){await choose('rpm-engine','m54');await choose('rpm-chassis','e46')}
    await choose('rpm-flange','t3-single');
    const selectedFlange=page.locator('.rpm-pdp-choice-rpm-flange label.is-selected');
    const pointerStyle=await selectedFlange.evaluate(el=>{const s=getComputedStyle(el);return {outline:s.outlineStyle,shadow:s.boxShadow}});
    assert.deepEqual(pointerStyle,{outline:'none',shadow:'none'},'Pointer selection must have only one border');
    await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
    assert.ok(await selectedFlange.locator('input').evaluate(el=>el.matches(':focus-visible')),'Keyboard focus must remain visible');
    const keyboardStyle=await selectedFlange.evaluate(el=>{const s=getComputedStyle(el);return {outline:s.outlineStyle,offset:s.outlineOffset,shadow:s.boxShadow}});
    assert.deepEqual(keyboardStyle,{outline:'solid',offset:'-2px',shadow:'none'},'Keyboard focus replaces rather than stacks borders');
    await choose('rpm-wg-diameter','internal');
    await choose('rpm-egt','yes');
    assert.equal(await add.isEnabled(),true);
    assert.match(await page.locator('.rpm-pdp-wg-summary').innerText(),/0× WG/);
    const priceBefore=await page.locator('.price-large').innerText();
    const position=()=>page.locator('.rpm-pdp-choice-rpm-egt').evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
    const before=await position();
    await choose('rpm-flange','t4-single');
    assert.equal(await page.locator('input[name="'+sku+'-rpm-wg-diameter"][value="internal"]').isDisabled(),true);
    assert.equal(await page.locator('input[name="'+sku+'-rpm-wg-diameter"][value="internal"]').isChecked(),false);
    assert.equal(await add.isDisabled(),true);
    assert.ok(Math.abs(await position()-before)<=2,'Flange change must not move EGT field');
    await choose('rpm-wg-diameter','wg-44');
    assert.equal(await add.isEnabled(),true);
    assert.match(await page.locator('.rpm-pdp-wg-summary').innerText(),/2× WG.*44 mm/s);
    assert.notEqual(await page.locator('.price-large').innerText(),priceBefore);
    const priceNumber=async()=>Number((await page.locator('.price-large').innerText()).split('\n')[0].replace(/[^0-9,]/g,'').replace(',','.'));
    const base=await priceNumber();
    await choose('rpm-thermal-insulation','termshield');
    assert.equal(await priceNumber(),base+1600);
    const finalTotal=page.locator('.rpm-pdp-final-total strong');
    assert.equal(await finalTotal.innerText(),await page.locator('.price-large').evaluate(el=>el.firstChild.textContent.trim()));
    await page.locator('.rpm-pdp-choice-rpm-thermal-insulation').scrollIntoViewIfNeeded();
    const inlineVisible=await page.locator('.rpm-pdp-final-total').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=110&&r.bottom<=innerHeight});
    if(!inlineVisible){const floating=page.locator('.rpm-pdp-mobile-buy:visible .rpm-pdp-mobile-price strong');await floating.waitFor();assert.equal(await floating.innerText(),await finalTotal.innerText())}
    await choose('rpm-thermal-insulation','none');
    assert.equal(await priceNumber(),base);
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
