// Isolated browser regression, no requests sent to suppliers or production.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
const base=process.env.RPM_BASE_URL,engine=process.env.RPM_UI_BROWSER??'chromium';
assert.equal(base,'http://127.0.0.1:3000');
const out='test-artifacts/header-search';await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit})[engine].launch();
try{
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,...(engine==='firefox'?{}:{isMobile:width<=390})});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/catalog/fmic/suggest?*',route=>route.fulfill({json:{items:Array.from({length:12},(_,i)=>({sku:'FIX-'+i,name:'Fixture turbo '+i,proposed_gross:'123.45',available:true,image:null})),categories:[{name:'Układ dolotowy',count:12},{name:'Silnik i turbo',count:4}],total:16}}));
  // Wait for the client header effect, not merely server-rendered markup.
  await page.route('**/api/account/notifications?view=count',route=>route.fulfill({json:{authenticated:false}}));
  const hydrated=page.waitForResponse(r=>r.url().endsWith('/api/account/notifications?view=count')&&r.ok());
  await page.goto(base+'/koszyk',{waitUntil:'load'});
  await hydrated;
  const header=page.locator('.rpm-header-v2'),input=header.getByRole('combobox',{name:'Szukaj produktów'});
  if(width===360||width===390){
   const toggle=header.locator('.rpm-clean-categories-button');
   await toggle.click();
   const drawer=page.getByRole('dialog',{name:'Kategorie produktów'});
   const close=drawer.getByRole('button',{name:'Zamknij kategorie'});
   await drawer.waitFor({state:'visible'});
   await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Zamknij kategorie');
   assert.equal(await drawer.getAttribute('aria-modal'),'true');
   await close.press('Shift+Tab');
   assert.equal(await drawer.evaluate(el=>document.activeElement===Array.from(el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')).filter(node=>node.getClientRects().length>0).at(-1)),true);
   await page.keyboard.press('Tab');
   assert.equal(await close.evaluate(el=>el===document.activeElement),true);
   await page.keyboard.press('Escape');
   await drawer.waitFor({state:'hidden'});
   assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.equal(await page.locator('#rpm-category-drawer').getAttribute('inert'),'');
  }
  await input.click();await input.fill('fixture');const list=header.getByRole('listbox',{name:'Podpowiedzi wyszukiwania'});await list.getByRole('option').nth(13).waitFor();
  assert.equal(await list.getByRole('option').count(),14);assert.equal(await input.getAttribute('aria-expanded'),'true');
  await input.press('ArrowDown');assert.equal(await input.getAttribute('aria-activedescendant'),'rpm-search-option-0');assert.match(await list.getByRole('option').first().innerText(),/Układ dolotowy/);
  for(let i=0;i<13;i++)await input.press('ArrowDown');
  assert.equal(await input.getAttribute('aria-activedescendant'),'rpm-search-option-13');
  await page.waitForFunction(()=>{const l=document.querySelector('#rpm-search-results').getBoundingClientRect(),r=document.querySelector('#rpm-search-option-13').getBoundingClientRect();return r.top>=l.top-2&&r.bottom<=l.bottom+2});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:out+'/'+engine+'-'+width+'.png'});
  await input.press('Escape');await list.waitFor({state:'detached'});assert.equal(await input.getAttribute('aria-activedescendant'),null);
  await input.fill('fixture2');await list.getByRole('option').nth(13).waitFor();await input.press('ArrowDown');
  // Capture navigation without loading a real catalogue.
  await page.route('**/sklep**',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<h1>Fixture navigation</h1>'}):r.continue());
  await input.press('Enter');await page.waitForURL(u=>u.pathname.startsWith('/sklep'));
  assert.ok(new URL(page.url()).searchParams.has('q'));assert.deepEqual(errors,[]);
  console.log('PASS header search',engine,width,height);await page.close();
 }
}finally{await browser.close()}
