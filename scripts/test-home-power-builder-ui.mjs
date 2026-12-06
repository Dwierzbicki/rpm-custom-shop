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
  await preferences.getByRole('button',{name:'Wygeneruj zestaw części'}).click();
  const result=page.locator('.rpm-guide-result');
  await result.getByRole('heading',{name:/2JZ-GTE/}).waitFor();
  assert.ok(await result.locator('.rpm-summary-total').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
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
