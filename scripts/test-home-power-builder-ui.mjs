import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3065';
const screenshots=process.env.RPM_SCREENSHOTS;
const profiles=[[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const browser=await chromium.launch();
if(screenshots)await mkdir(screenshots,{recursive:true});

async function readyHeading(page,heading){
 await heading.waitFor();
 const state=await heading.evaluate(el=>({
  focused:document.activeElement===el,
  top:el.getBoundingClientRect().top,
  bottom:el.getBoundingClientRect().bottom,
  header:document.querySelector('.rpm-header-v2').getBoundingClientRect().bottom,
  height:innerHeight,
 }));
 assert.ok(state.focused,'focus moves to next heading');
 assert.ok(state.top>=state.header+4&&state.bottom<=state.height,'heading sits below the sticky header: '+JSON.stringify(state));
}

try{
 for(const [width,height] of profiles){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<=390,hasTouch:width<=1024});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const capture=async (target,label)=>{
   if(screenshots)await target.screenshot({path:join(screenshots,label+'-'+width+'.png'),animations:'disabled',style:'.rpm-header-v2{position:relative!important}'});
  };
  await page.goto(base);
  const shortcuts=page.getByRole('region',{name:'Dobierz części do silnika'});
  assert.deepEqual(await shortcuts.getByRole('link').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href'))),
   ['/power-guides?engine=m50','/power-guides?engine=m52','/power-guides?engine=m54','/power-guides?engine=2jz']);
  const about=page.locator('.rpm-hp-about-details');
  assert.equal(await about.getAttribute('open'),null);
  await about.locator('summary').click();
  assert.ok(await about.getByRole('heading',{name:'Doświadczenie warsztatowe'}).isVisible());
  await capture(shortcuts,'home-engines');
  await shortcuts.getByRole('link',{name:/TOYOTA 2JZ/i}).click();
  await page.waitForURL('**/power-guides?engine=2jz');
  const wizard=page.getByRole('region',{name:'Konfiguracja silnika'});
  await wizard.getByRole('heading',{name:'Wybierz wersję silnika'}).waitFor();
  assert.equal(await wizard.getByRole('button',{name:/^2JZ-GTE/}).count(),1);
  assert.equal(await wizard.getByRole('button',{name:/M54B30/}).count(),0);
  await capture(wizard,'power-versions');

  await wizard.getByRole('button',{name:/^2JZ-GTE/}).click();
  await readyHeading(page,wizard.getByRole('heading',{name:'Jaki jest Twój cel mocy?'}));
  await wizard.getByRole('button',{name:'Poprzedni krok'}).click();
  await readyHeading(page,wizard.getByRole('heading',{name:'Wybierz wersję silnika'}));
  await wizard.getByRole('button',{name:/^2JZ-GTE/}).click();
  await wizard.getByRole('button',{name:'Dalej'}).click();
  await readyHeading(page,wizard.getByRole('heading',{name:'Do czego budujesz auto?'}));
  await wizard.getByRole('button',{name:/^Ulica/}).click();

  const preferences=page.locator('.rpm-build-preferences');
  await readyHeading(page,preferences.getByRole('heading',{name:'Skonfiguruj swój projekt'}));
  for(const name of ['fuel','pistons','rods','priority']){
   await preferences.locator('input[name$="-'+name+'"]').first().check();
  }
  await preferences.getByRole('button',{name:'Budżetu nie ustalono'}).click();
  const testQuoteDelay=width===390||width===1280;
  let quoteRequests=0;
  let releaseQuotes=()=>{};
  let completeQuotes=()=>{};
  const heldQuotes=new Promise(resolve=>{releaseQuotes=resolve});
  const receivedQuotes=new Promise(resolve=>{completeQuotes=resolve});
  if(testQuoteDelay){
   await page.route('**/api/catalog/fmic/build-quote',async route=>{
    quoteRequests+=1;
    const request=route.request().postDataJSON();
    assert.ok(request.skus.length>0&&request.skus.length<=240);
    const firstRequest=quoteRequests===1;
    await heldQuotes;
    if(firstRequest&&width===390){
     await route.fulfill({status:503,json:{error:'test catalogue interruption'}});
    }else{
     await route.continue();
    }
    completeQuotes();
   });
  }
  await preferences.getByRole('button',{name:'Wygeneruj zestaw części'}).click();
  const result=page.locator('.rpm-guide-result');
  await result.getByRole('heading',{name:/2JZ-GTE/}).waitFor();
  assert.ok(await result.locator('.rpm-summary-total').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  const estimate=result.getByRole('region',{name:'Kosztorys części'});
  const pending=estimate.getByRole('button',{name:/Do doboru \/ wyceny/});
  await pending.click();
  const firstItem=estimate.locator('#rpm-build-estimate-items').getByRole('button').first();
  const itemName=await firstItem.locator('strong').innerText();
  await firstItem.click();
  const target=result.locator('.rpm-parts-slot-head').filter({has:page.getByRole('heading',{name:itemName,exact:true})});
  assert.equal(await target.evaluate(node=>document.activeElement===node),true);
  await pending.click();
  if(testQuoteDelay){
   assert.match(await estimate.getByRole('status').innerText(),/Sprawdzamy .*ceny/i);
   assert.ok(await result.getByRole('button',{name:'Generuj ofertę PDF'}).isDisabled());
   await capture(estimate,'power-estimate-pending');
   releaseQuotes();
   await receivedQuotes;
   if(width===390){
    const retry=estimate.getByRole('button',{name:'Sprawdź ceny ponownie'});
    await retry.click();
   }
   await page.waitForFunction(()=>!document.querySelector('.rpm-build-estimate-price').textContent.includes('Sprawdzamy')&&!document.querySelector('.rpm-build-estimate-error'));
   assert.equal(quoteRequests,width===390?2:1);
   assert.ok(await result.getByRole('button',{name:'Generuj ofertę PDF'}).isEnabled());
  }
  await capture(estimate,'power-estimate');
  await capture(result.locator('.rpm-build-workspace-heading'),'power-result');
  if(width===390||width===1280){
   await page.goto(base+'/power-guides?engine=unknown');
   await wizard.getByRole('heading',{name:'Wybierz rodzinę silnika'}).waitFor();
   await page.getByRole('button',{name:'English'}).click();
   await page.getByRole('heading',{name:'Choose an engine family'}).waitFor();
  }
  await page.close();
  console.log('PASS home and Power Builder '+width+'x'+height);
 }
}finally{await browser.close();}
