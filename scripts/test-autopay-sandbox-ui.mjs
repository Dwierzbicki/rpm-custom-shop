import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3063';
const screenshots=process.env.RPM_SCREENSHOTS;
const profiles=[[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]];
const action='https://testpay.autopay.eu/payment';
const payment={ServiceID:'12345',OrderID:'a'.repeat(32),Amount:'2499.00',GatewayID:'0',Currency:'PLN',CustomerEmail:'qa@example.invalid',Hash:'b'.repeat(64)};
const browser=await chromium.launch();
if(screenshots)await mkdir(screenshots,{recursive:true});
try{
 for(const [width,height] of profiles){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<=390,hasTouch:width<=1024});
  await page.addInitScript(()=>{
   if(location.hostname==='127.0.0.1')localStorage.setItem('rpm-cart',JSON.stringify([{key:'autopay-test-fixture',productId:32,qty:1,unitPrice:2499}]));
  });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/settings',route=>route.fulfill({json:{
   shipping:{courierPrice:29,freeShippingFrom:3000,pickupEnabled:true,courierEnabled:true},
   payments:{bankTransferEnabled:false,payOnPickupEnabled:true,bankAccount:'',transferRecipient:'',transferInstructions:'',autopaySandboxEnabled:true},
  }}));
  await page.route('**/api/orders',route=>{
   assert.equal(route.request().postDataJSON().paymentMethod,'autopay');
   assert.ok(route.request().headers()['idempotency-key']);
   return route.fulfill({json:{
    orderId:'QA-AP',subtotal:2499,total:2499,shipping:{cost:0},items:[{name:'Kolektor testowy',qty:1,unitPrice:2499}],
    payment:{method:'autopay',status:'pending'},paymentInstructions:null,autopayForm:{action,fields:payment},
   }});
  });
  await page.route(action,route=>{
   assert.equal(route.request().method(),'POST');
   assert.deepEqual(Object.fromEntries(new URLSearchParams(route.request().postData())),payment);
   return route.fulfill({body:'Offline fixture: hosted Autopay test form'});
  });
  await page.goto(base+'/koszyk');
  await page.getByRole('button',{name:'Przejdź do zamówienia',exact:true}).click();
  const checkout=page.locator('.rpm-checkout-page');
  await checkout.getByRole('radio',{name:'Odbiór osobisty — 0 zł'}).check();
  await checkout.getByRole('radio',{name:'Autopay – płatność testowa'}).check();
  const cartFields={name:'Test Kupujący',email:'qa@example.invalid',phone:'500600700',address:'Testowa 1',postalCode:'00-001',city:'Warszawa'};
  for(const [name,value] of Object.entries(cartFields))await checkout.locator('input[name='+name+']').fill(value);
  await checkout.locator('.rpm-checkout-aside').getByRole('checkbox').check();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(screenshots)await page.screenshot({path:join(screenshots,'checkout-'+width+'.png'),fullPage:true});
  await checkout.getByRole('button',{name:'Zapisz zamówienie testowe'}).click();
  await checkout.getByText('#QA-AP',{exact:true}).waitFor();
  const next=checkout.getByRole('button',{name:'Przejdź do płatności testowej'});
  assert.ok((await next.boundingBox()).height>=44);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(screenshots)await page.screenshot({path:join(screenshots,'autopay-'+width+'.png'),fullPage:true});
  await next.click();
  await page.waitForURL(action);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS Autopay sandbox checkout '+width+'x'+height);
 }
}finally{await browser.close();}
