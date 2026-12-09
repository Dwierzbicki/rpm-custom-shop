import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const engine=process.env.RPM_UI_BROWSER??'chromium';
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const target='test-artifacts/homepage';
const expectedPillarLinks=['/sklep','#rpm-home-manifolds','#rpm-motolab'];
// Inspect the exact native landmark instead of scanning every navigation
// and accessible name in the page while Gecko updates the language tree.
async function assertPillars(page,name){
 const nav=page.locator('main.rpm-hp-v2 > nav.rpm-home-pillars');
 await nav.waitFor({state:'visible'});
 assert.equal(await nav.count(),1);
 assert.equal(await nav.getAttribute('aria-labelledby'),'rpm-home-pillars-title');
 assert.equal(await nav.locator('#rpm-home-pillars-title').textContent(),name);
 assert.deepEqual(await nav.locator('a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),expectedPillarLinks);
 const snapshot=await nav.ariaSnapshot();
 assert.ok(snapshot.includes('navigation "'+name+'"'),'accessible landmark name: '+snapshot);
 return nav;
}
await mkdir(target,{recursive:true});
try{
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const errors=[];let phase='initial load';page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>console.error('Homepage browser crash',engine,width,phase));
  await page.route('**/api/catalog/featured',route=>route.fulfill({json:{items:[]}}));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Zbuduj więcej niż moc.',exact:true}).waitFor();
  assert.equal(await page.locator('h1').count(),1);
  await assertPillars(page,'Poznaj RPM Custom');
  const order=await page.locator('.rpm-hp-v2').evaluate(el=>Array.from(el.children).map(n=>n.id||n.className));
  assert.ok(order.indexOf('rpm-motolab')<order.indexOf('rpm-home-manifolds'));
  assert.ok(order.indexOf('rpm-home-manifolds')<order.findIndex(s=>String(s).includes('rpm-home-merch')));
  const own=page.locator('#rpm-home-manifolds');
  assert.equal(await own.getByRole('link',{name:'Skonfiguruj kolektor'}).getAttribute('href'),'/konfigurator-kolektora');
  assert.equal(await own.getByRole('link',{name:'Wszystkie kolektory'}).count(),1);
  await own.locator('figure img').scrollIntoViewIfNeeded();
  // WebKit can cancel decode during lazy-load source selection. Assert the
  // actual image is loaded with intrinsic dimensions, not decode timing.
  await page.waitForFunction(()=>{const img=document.querySelector('#rpm-home-manifolds figure img');return img instanceof HTMLImageElement&&img.complete&&img.naturalWidth>0&&img.naturalHeight>0;});
  const tools=page.locator('#rpm-motolab .rpm-motolab-tools');
  assert.deepEqual(await tools.locator('a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),['/power-guides','/cr-calculator','/itb-designer','/engine-hardware','/tube-cut-designer']);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'PL overflow '+width);
  // Keep the cross-browser assertions independent of full-page rasterization.
  // Chromium captures visual evidence; Firefox and WebKit still run every assertion.
  if(engine==='chromium'){
   await page.evaluate(()=>scrollTo(0,0));
   await page.screenshot({path:target+'/'+engine+'-'+width+'.png',animations:'disabled'});
   if(width===390||width===1440){
    await own.screenshot({path:target+'/production-'+width+'.png',animations:'disabled'});
    await page.locator('#rpm-motolab').screenshot({path:target+'/motolab-'+width+'.png',animations:'disabled'});
   }
  }
  phase='language switch';
  // Exercise the language switch at the header, not during lazy image scrolling.
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>window.scrollY===0);
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByRole('heading',{name:'Build more than power.',exact:true}).waitFor();
  phase='English layout';
  const englishPillars=await assertPillars(page,'Explore RPM Custom');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  phase='English anchor navigation';
  await englishPillars.locator('a[href="#rpm-motolab"]').click();
  await page.waitForURL(url=>url.hash==='#rpm-motolab');
  await page.locator('#rpm-motolab').waitFor({state:'visible'});
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>window.scrollY===0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'EN overflow '+width);
  phase='return to Polish';
  await page.getByRole('button',{name:'Polski',exact:true}).click();
  await page.getByRole('heading',{name:'Zbuduj więcej niż moc.',exact:true}).waitFor();
  await assertPillars(page,'Poznaj RPM Custom');
  assert.equal(await page.locator('html').getAttribute('lang'),'pl');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'PL after switch overflow '+width);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS homepage pillars '+engine+' '+width);
 }
}finally{await browser.close()}
