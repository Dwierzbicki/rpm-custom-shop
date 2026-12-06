import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import ts from 'typescript';
import vm from 'node:vm';
import {chromium,expect} from 'playwright/test';

const source=await readFile(new URL('../app/lib/power-builder-discovery.ts',import.meta.url),'utf8');
const discovery={};
vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:discovery});
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3099';
const screenshots=process.env.RPM_SCREENSHOTS;
const quote=(sku,name,unitPrice)=>({sku,name,unitPrice,available:true,image:null,updatedAt:'2026-12-06'});
const hose=quote('VAC-FP-4-B','Przewód podciśnienia Vacuum zbrojony 4mm Fmic.Pro Czarny',25);
const intake=quote('FP-INTK-2JZGTE','Kolektor ssący dolotowy FMIC.Pro Toyota 2JZ-GTE',1000);
const rail=quote('USA-DW-7-600','Listwa paliwowa DeatschWerks Toyota 2JZ-GTE',300);
const alternateRail=quote('USA-RAD-20-0215','Listwa paliwowa konwersja górnego montażu Toyota 2JZ-GTE Radium Engineering',350);
const injector=quote('BOSCH630CC','Wtryskiwacz Bosch 630cc',80);
const injectorItem=discovery.discoverExtraPart(injector,discovery.extraDiscoveryPaths.injectors[0],'injectors');
assert.ok(injectorItem);
const hoseItem=discovery.discoverExtraPart(hose,discovery.extraDiscoveryPaths['vacuum-lines'][0],'vacuum-lines');
assert.ok(hoseItem);
const profiles=[[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];

async function configure(page,fuel='benzyna'){
 await page.goto(base+'/power-guides?engine=2jz');
 await page.getByRole('button',{name:/^2JZ-GTE/}).click();
 await page.getByRole('region',{name:'Konfiguracja silnika'}).getByRole('button',{name:'Dalej'}).click();
 await page.getByRole('button',{name:/^Ulica/}).click();
 const form=page.locator('.rpm-build-preferences');
 if(fuel==='flex')await form.locator('input[name$="-fuel"][value="flex"]').check();
 else await form.locator('input[name$="-fuel"]').first().check();
 for(const name of ['pistons','rods'])await form.locator('input[name$="-'+name+'"]').first().check();
 await expect(form.getByRole('group',{name:'Charakterystyka silnika'})).toHaveCount(0);
 await form.getByLabel('Kwota na części').fill('5000');
 await expect(form.getByRole('progressbar')).toHaveJSProperty('value',4);
 await form.getByRole('button',{name:'Wygeneruj zestaw części'}).click();
}

const browser=await chromium.launch();
if(screenshots)await mkdir(screenshots,{recursive:true});
try{
 for(const [width,height] of profiles){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<=390,hasTouch:width<=1024});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const suppliedParts=width===1280?[intake,rail,alternateRail]:[];
  let flex=false;
  let cartQuotes=0;
  let latest={...hose,unitPrice:27};
  await page.route(/\/api\/catalog(?:\?|$)/,route=>route.fulfill({json:{products:[]}}));
  await page.route('**/api/catalog/fmic/build-discovery*',route=>{
   const params=new URL(route.request().url()).searchParams;
   if(params.get('slot')==='initial-extras'){
    return route.fulfill({json:{items:flex?[hoseItem,injectorItem]:[hoseItem],quotes:flex?[hose,injector]:[hose],slots:Object.keys(discovery.extraDiscoveryPaths)}});
   }
   if(params.has('turboSku'))return route.fulfill({json:{sku:params.get('turboSku'),diameterMm:null}});
   return route.fulfill({json:{items:[],quotes:[],targetPs:Number(params.get('targetPs')),version:params.get('version')}});
  });
  await page.route('**/api/catalog/fmic/build-quote',route=>{
   const {skus}=route.request().postDataJSON();
   assert.ok(!skus.includes(hose.sku));
   return suppliedParts.length
    ?route.fulfill({json:{items:suppliedParts.filter(item=>skus.includes(item.sku))}})
    :route.fulfill({status:503,json:{error:'fixture interruption'}});
  });
  await page.route('**/api/catalog/fmic/cart-quote',route=>{
   cartQuotes++;
   assert.deepEqual(route.request().postDataJSON().skus,[hose.sku]);
   return route.fulfill({json:{items:[latest]}});
  });
  await configure(page);
  const result=page.locator('.rpm-build-workspace');
  const estimate=result.getByRole('region',{name:'Kosztorys części'});
  const subtotal=estimate.locator('.rpm-build-estimate-price');
  const systems=result.getByRole('navigation',{name:'Układy projektu'});
  if(!suppliedParts.length)await expect(estimate.getByRole('button',{name:'Sprawdź ceny ponownie'})).toBeVisible();
  const pdf=result.getByRole('button',{name:'Generuj ofertę PDF'});
  await systems.getByRole('button',{name:/^Dolot/}).click();
  if(suppliedParts.length){
   const intakeCard=result.locator('[data-build-slot="intake-manifold"]');
   await expect(intakeCard.getByText(intake.name,{exact:true})).toBeVisible();
   await intakeCard.getByRole('button',{name:'Pomiń'}).click();
   await systems.getByRole('button',{name:/^Układ paliwowy/}).click();
   const railCard=result.locator('[data-build-slot="rail"]');
   if(!await railCard.isVisible())await result.getByText('Opcjonalne zakupy',{exact:true}).filter({visible:true}).last().click();
   await railCard.getByRole('button',{name:/Zmień produkt|Wybierz część/}).click();
   await railCard.locator('.rpm-parts-option').filter({hasText:alternateRail.name}).getByRole('button',{name:'Wybierz do projektu'}).click();
   await expect(subtotal).toContainText('350,00');
   await systems.getByRole('button',{name:/^Dolot/}).click();
   await result.getByText('Pominięte pozycje',{exact:true}).first().click();
   await intakeCard.getByRole('button',{name:'Przywróć'}).click();
   await expect(subtotal).toContainText('1000,00');
   await systems.getByRole('button',{name:/^Układ paliwowy/}).click();
   await result.getByText('Zalecenia warsztatowe',{exact:true}).first().click();
   await expect(result.getByText('Wcześniejszy wybór pozostaje poza kosztorysem',{exact:false})).toBeVisible();
   await systems.getByRole('button',{name:/^Dolot/}).click();
   await intakeCard.getByRole('button',{name:'Pomiń'}).click();
   await expect(subtotal).toContainText('350,00');
   await result.getByText('Pominięte pozycje',{exact:true}).first().click();
   await intakeCard.getByRole('button',{name:'Przywróć'}).click();
   await expect(subtotal).toContainText('1000,00');
  }else{
   await result.getByText('Uwagi techniczne i budżet',{exact:true}).click();
   await expect(result.locator('.rpm-build-budget strong')).toHaveText('Brak wycenionych części do porównania');
  }
  const part=result.locator('[data-build-slot="vacuum-lines"]');
  await part.locator('xpath=ancestor::details').locator('summary').click();
  await part.getByRole('button',{name:/Wybierz część/}).click();
  await part.getByLabel('Średnica nominalna').selectOption('4');
  await part.getByLabel('Kolor').selectOption('black');
  await part.getByRole('button',{name:'Wybierz wariant'}).click();
  await part.getByRole('spinbutton').fill('3');
  await expect(subtotal).toContainText(suppliedParts.length?'1075,00':'75,00');
  const add=part.getByRole('button',{name:'Do koszyka'});
  await add.click();
  await expect(subtotal).toContainText(suppliedParts.length?'1081,00':'81,00');
  await expect(part.getByText(/Cena za jednostkę zmieniła się/)).toBeVisible();
  assert.equal(cartQuotes,1);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]')),[]);
  if(screenshots)await estimate.screenshot({path:join(screenshots,'estimate-'+width+'.png'),animations:'disabled',style:'.rpm-header-v2{position:relative!important}'});
  if(width===390||width===1280){
   const opened=page.waitForEvent('popup');
   await pdf.click();
   const offer=await opened;
   await expect(offer.getByText(/Kosztorys częściowy/)).toBeVisible();
   await expect(offer.getByText(hose.name,{exact:true})).toBeVisible();
   await offer.close();
  }
  if(width===390){
   latest={...latest,available:false};
   await add.click();
   await expect(subtotal).toContainText('Brak wycenionych części');
   await expect(add).toBeDisabled();
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]')),[]);
  }else{
   await add.click();
   await expect(part.getByText('Dodano.',{exact:false})).toBeVisible();
   const cart=await page.evaluate(()=>JSON.parse(localStorage.getItem('rpm-cart')??'[]'));
   assert.deepEqual(cart.map(({fmicSku,qty,unitPrice})=>({fmicSku,qty,unitPrice})),[{fmicSku:hose.sku,qty:3,unitPrice:27}]);
  }
  if(width===1920){
   flex=true;
   await configure(page,'flex');
   await systems.getByRole('button',{name:/^Układ paliwowy/}).click();
   const injectorCard=result.locator('[data-build-slot="injectors"]');
   await expect(injectorCard.getByText('Potwierdź zgodność wtryskiwaczy',{exact:false})).toBeVisible();
   await injectorCard.getByRole('button',{name:/Wybierz część/}).click();
   await injectorCard.getByRole('button',{name:'Wybierz do projektu'}).click();
   await expect(injectorCard.getByRole('button',{name:'Do potwierdzenia'})).toBeDisabled();
   await expect(subtotal).toContainText('Brak wycenionych części');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  if(width===390||width===1280){
   await page.goto(base+'/garage');
   await expect(page.getByRole('heading',{name:'Twój garaż',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'English'}).click();
   await expect(page.getByRole('heading',{name:'Your garage',exact:true})).toBeVisible();
  }
  await page.close();
  console.log('PASS Power Builder '+width+'x'+height);
 }
}finally{await browser.close()}
