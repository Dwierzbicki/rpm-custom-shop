import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const engine=process.env.RPM_UI_BROWSER??'chromium';
const browser=await ({chromium,firefox,webkit}[engine]).launch();
const target='test-artifacts/homepage';
async function assertDesktopFold(page,width,height,lang){
 if(width<1200)return;
 const layout=await page.evaluate(()=>{
  const rect=el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right}};
  const titleStyle=el=>{const s=getComputedStyle(el);return [s.fontSize,s.lineHeight,s.fontWeight,s.fontStyle,s.letterSpacing]};
  const links=Array.from(document.querySelectorAll('.rpm-home-category-links>a')).map(rect);
  return {links,categories:rect(document.querySelector('.rpm-home-entry')),grid:rect(document.querySelector('.rpm-home-category-links')),brand:rect(document.querySelector('.rpm-brand-carousel-window')),brandTile:rect(document.querySelector('.rpm-brand-carousel-group>a')),brandTitle:titleStyle(document.querySelector('#rpm-brand-carousel-title')),categoryTitle:titleStyle(document.querySelector('#rpm-home-category-title')),heading:rect(document.querySelector('#rpm-home-production-title')),viewport:innerHeight};
 });
 assert.equal(layout.links.length,6);
 assert.ok(layout.links.every(r=>Math.abs(r.top-layout.links[0].top)<=1),'desktop categories form one row');
 assert.ok(layout.links.every(r=>r.height>=44&&r.height<=76),'compact category links retain touch targets');
 assert.ok(layout.categories.height<=125,'compact category section '+JSON.stringify(layout));
 assert.deepEqual(layout.brandTitle,layout.categoryTitle,'matching section title typography');
 assert.ok(Math.abs(layout.brand.left-layout.grid.left)<=2&&Math.abs(layout.brand.right-layout.grid.right)<=2,'matching brand and category widths '+JSON.stringify(layout));
 assert.ok(Math.abs(layout.brandTile.height+2-layout.links[0].height)<=2,'matching row heights');
 assert.ok(Math.abs(layout.brand.height-layout.links[0].height)<=18,'matching rail height, allowing native scrollbars');
 assert.ok(layout.heading.top>=0&&layout.heading.bottom<=layout.viewport,'manifold heading above fold '+width+'x'+height+' '+lang+' '+JSON.stringify(layout));
 console.log('PASS desktop fold '+width+'x'+height+' '+lang+' heading bottom '+Math.round(layout.heading.bottom));
}
await mkdir(target,{recursive:true});
try{
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1366,768],[1440,900],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  const errors=[];let phase='initial load';page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>console.error('Homepage browser crash',engine,width,phase));
  const makePart=(id,name,stockStatus)=>({id,name,sku:'RPM-000'+id,brand:'RPM Custom',category:'Kolektory',engine:name,description:'Fixture',price:3500,stockStatus,visible:true,configurable:true,images:[],optionGroups:['rpm-flange','rpm-wg-diameter'].map(id=>({id,name:id,required:true,options:[{id:'one',label:'One',price:0}]}))});
  await page.route('**/api/catalog',route=>route.fulfill({json:{products:[makePart(32,'BMW','order'),makePart(33,'Toyota 2JZ GE','order'),makePart(34,'Unavailable','unavailable')]}}));
  await page.route('**/api/catalog/featured',route=>route.fulfill({json:{items:[]}}));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Zbuduj więcej niż moc.',exact:true}).waitFor();
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('.rpm-hp-hero .hero-buttons,.rpm-home-pillars').count(),0);
  assert.equal(await page.locator('.rpm-hp-v2 > .rpm-hp-hero + .rpm-brand-carousel').count(),1);
  const heroLink=page.locator('.rpm-hero-configure');
  assert.equal(await heroLink.getAttribute('href'),'/konfigurator-kolektora');
  assert.ok(await heroLink.evaluate(el=>{
   const r=el.getBoundingClientRect();
   return r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }),'configurator visible and clickable '+width);
  const finder=page.getByRole('search',{name:'Znajdź część'});
  assert.equal(await finder.getAttribute('action'),'/sklep');
  assert.equal(await finder.getByRole('searchbox').getAttribute('name'),'q');
  assert.ok(await finder.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector('button').getBoundingClientRect().height>=44));
  const categories=page.locator('.rpm-home-entry');
  assert.equal(await categories.locator('a').count(),6);
  assert.equal(await categories.locator('a[href="/sklep/uklad-wydechowy/kolektory-wydechowe"]').count(),1);
  const order=await page.locator('.rpm-hp-v2').evaluate(el=>Array.from(el.children).map(n=>n.id||n.className));
  const manifoldIndex=order.indexOf('rpm-home-manifolds'),labIndex=order.indexOf('rpm-motolab');
  assert.ok(manifoldIndex>=0&&labIndex===manifoldIndex+1,'own production directly precedes MotoLab');
  assert.ok(labIndex<order.findIndex(s=>String(s).includes('rpm-home-merch')));
  const sectionBounds=await page.locator('#rpm-home-manifolds,#rpm-motolab').evaluateAll(nodes=>nodes.map(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom})));
  assert.equal(sectionBounds.length,2);
  assert.ok(sectionBounds[0].bottom<=sectionBounds[1].top+1,'visual order matches DOM order');
  await assertDesktopFold(page,width,height,'pl');
  const own=page.locator('#rpm-home-manifolds');
  assert.equal(await own.getByRole('link',{name:'Skonfiguruj kolektor'}).getAttribute('href'),'/konfigurator-kolektora');
  assert.equal(await own.getByRole('link',{name:'Wszystkie kolektory'}).count(),1);
  const configure=own.locator('.rpm-own-configure');
  await configure.nth(1).waitFor();
  assert.deepEqual(await configure.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['/konfigurator-kolektora?produkt=RPM-00032','/konfigurator-kolektora?produkt=RPM-00033']);
  assert.equal(await own.locator('.rpm-own-signature strong').nth(1).innerText(),'RPM-00033');
  assert.match(await own.locator('.rpm-home-own-link').nth(1).getAttribute('href'),/RPM-00033$/);
  assert.ok(await own.locator('.rpm-own-actions a').evaluateAll(nodes=>nodes.every(a=>a.getBoundingClientRect().height>=44&&a.scrollWidth<=a.clientWidth+1)));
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
  assert.equal(await configure.nth(1).getAttribute('aria-label'),'Configure – Toyota 2JZ GE');
  assert.equal(await page.locator('.rpm-hp-hero .hero-buttons,.rpm-home-pillars').count(),0);
  assert.equal(await categories.locator('h2').textContent(),'Shop by category');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await assertDesktopFold(page,width,height,'en');
  assert.equal(await page.getByRole('search',{name:'Find a part'}).getByRole('button',{name:'Search catalogue'}).count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'EN overflow '+width);
  phase='return to Polish';
  await page.getByRole('button',{name:'Polski',exact:true}).click();
  await page.getByRole('heading',{name:'Zbuduj więcej niż moc.',exact:true}).waitFor();
  assert.equal(await page.locator('.rpm-hp-hero .hero-buttons,.rpm-home-pillars').count(),0);
  assert.equal(await categories.locator('h2').textContent(),'Przeglądaj kategorie');
  assert.equal(await page.locator('html').getAttribute('lang'),'pl');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'PL after switch overflow '+width);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS homepage pillars '+engine+' '+width);
 }
}finally{await browser.close()}
