import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const engine=process.env.RPM_UI_BROWSER??'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
try{
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height}});
  const posts=[];let enabled=true,mailReady=true;let releaseAuth;const pendingAuth=new Promise(r=>{releaseAuth=r});let first=true;
  await page.route('**/api/auth/native',async route=>{
   if(route.request().method()==='GET'){if(first){first=false;await pendingAuth}return route.fulfill({json:{enabled,mailReady}});}
   const body=route.request().postDataJSON();posts.push(body);
   if(body.action==='inspect')return route.fulfill({json:{email:'fixture@example.invalid',requiresTerms:true}});
   return route.fulfill({status:body.action==='login'?401:200,json:body.action==='login'?{error:'Nieprawidłowy e-mail lub hasło.'}:{ok:true}});
  });
  await page.route('**/api/auth/me',route=>route.fulfill({json:{user:null}}));
  await page.route('**/api/account?*',route=>route.fulfill({status:401,json:{error:'Zaloguj się.'}}));
  await page.goto(base+'/account');await page.waitForURL('**/login');
  await page.getByRole('heading',{name:'Witaj ponownie'}).waitFor();
  const email=page.getByLabel('Adres e-mail',{exact:true}),pass=page.getByLabel('Hasło',{exact:true});
  await email.fill('fixture@example.invalid');await pass.fill('fixture-only-password');
  assert.equal(await page.getByRole('button',{name:'Zaloguj się',exact:true}).isDisabled(),true);
  assert.equal(await page.locator('[data-rpm-loader]').count(),0);
  releaseAuth();await page.waitForFunction(()=>!document.querySelector('.rpm-auth-submit')?.disabled);
  assert.equal(await email.inputValue(),'fixture@example.invalid');assert.equal(await pass.inputValue(),'fixture-only-password');
  await page.getByRole('button',{name:'Pokaż hasło',exact:true}).click();assert.equal(await pass.getAttribute('type'),'text');
  await page.getByRole('button',{name:'Ukryj hasło',exact:true}).click();assert.equal(await pass.getAttribute('type'),'password');
  await page.getByRole('button',{name:'Zaloguj się',exact:true}).click();await page.locator('.rpm-auth-error[role="alert"]').waitFor();
  assert.equal(posts[0].action,'login');
  assert.equal(await page.locator('.rpm-auth-shell').evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.getBoundingClientRect().width<=461),true);
  await page.getByRole('link',{name:'Załóż konto',exact:true}).click();await page.getByRole('heading',{name:'Dołącz do My RPM'}).waitFor();
  await page.getByLabel('Adres e-mail',{exact:true}).fill('fixture@example.invalid');await page.getByRole('button',{name:'Wyślij link e-mail'}).click();await page.getByText('Sprawdź skrzynkę pocztową',{exact:false}).waitFor();assert.equal(posts.at(-1).purpose,'register');
  await page.goto(base+'/forgot-password');await page.getByLabel('Adres e-mail',{exact:true}).fill('fixture@example.invalid');await page.getByRole('button',{name:'Wyślij link e-mail'}).click();await page.getByText('Sprawdź skrzynkę pocztową',{exact:false}).waitFor();assert.equal(posts.at(-1).purpose,'reset');
  await page.goto(base+'/login#setup='+'x'.repeat(43));await page.getByRole('heading',{name:'Ustaw nowe hasło'}).waitFor();assert.equal(new URL(page.url()).hash,'');
  const verified=page.getByLabel('Potwierdzony adres e-mail',{exact:true});await page.waitForFunction(()=>document.querySelector('#rpm-auth-verified-email')?.value==='fixture@example.invalid');assert.equal(await verified.getAttribute('autocomplete'),'username');assert.equal(await verified.getAttribute('readonly'),'');
  await page.locator('.rpm-auth-consent input').check();
  await page.getByLabel('Hasło',{exact:true}).fill('fixture long password');await page.getByLabel('Powtórz hasło',{exact:true}).fill('different long password');await page.getByRole('button',{name:'Zapisz hasło'}).click();await page.locator('.rpm-auth-error[role="alert"]').waitFor();assert.notEqual(posts.at(-1).action,'setup');
  await page.getByLabel('Powtórz hasło',{exact:true}).fill('fixture long password');await page.getByRole('button',{name:'Zapisz hasło'}).click();await page.getByText('Hasło zostało ustawione.',{exact:false}).waitFor();assert.equal(posts.at(-1).action,'setup');assert.equal(await page.getByLabel('Adres e-mail',{exact:true}).inputValue(),'fixture@example.invalid');assert.equal(await page.getByLabel('Adres e-mail',{exact:true}).getAttribute('autocomplete'),'username');
  enabled=false;mailReady=false;await page.goto(base+'/register');await page.getByText('Konta jeszcze nieaktywne',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Wyślij link e-mail'}).isDisabled(),true);
  assert.equal(await page.locator('a[href*="/api/auth/google"]').count(),0);
  await page.unroute('**/api/account?*');const views=[];let vehicles=[],setups=[],runs=[];const vehicleId='12345678-1234-1234-1234-123456789abc';
  await page.route('**/api/account/dyno-runs?*',route=>route.fulfill({json:{runs}}));
  await page.route('**/api/account/dyno-runs',route=>{const b=route.request().postDataJSON();if(b.action==='create')runs=[{...b.run,id:'32345678-1234-1234-1234-123456789abc',setupId:b.setupId,createdAt:'2026-12-07T10:00:00Z',measurement:null,inconsistentPoints:null}];return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account/setups?*',route=>route.fulfill({json:{setups}}));
  await page.route('**/api/account/setups',route=>{const b=route.request().postDataJSON();if(b.action==='create'){const {partKeys,...data}=b.setup;setups=[{...data,id:'22345678-1234-1234-1234-123456789abc',vehicleId,version:1,createdAt:'2026-12-07T10:00:00Z',parts:[]}]}return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account/vehicles',route=>{const b=route.request().postDataJSON();if(b.action==='create')vehicles=[{id:vehicleId,...b.vehicle}];else if(b.action==='update')vehicles=[{id:vehicleId,...b.vehicle}];else if(b.action==='delete')vehicles=[];return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account?*',route=>{const view=new URL(route.request().url()).searchParams.get('view');views.push(view);return route.fulfill({json:{user:{email:'fixture@example.invalid',display_name:'Fixture'},...(view==='orders'?{orders:[{id:'123',status:'confirmed',payment:'pending',total:3500,paid_total:0,refunded_total:0,created_at:'2026-12-07T10:00:00Z',items:[{sku:'TEST',name:'Kolektor',qty:1,unitPrice:3500,options:{}}]}],hasMore:false,page:1}:view==='garage'?{garage:[],vehicles}:{} )}})});
  await page.goto(base+'/account');await page.getByRole('heading',{name:'Moje zamówienia'}).waitFor();await page.locator('.rpm-account-order summary').click();await page.getByText('Kolektor × 1',{exact:true}).waitFor();assert.equal(await page.getByText('Kupione produkty',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Statystyki',exact:true}).count(),0);await page.getByRole('button',{name:'Mój garaż',exact:true}).click();await page.getByRole('heading',{name:'Brak zapisanych części'}).waitFor();assert.deepEqual(views,['orders','garage']);
  await page.getByRole('button',{name:'Dodaj samochód'}).click();await page.getByLabel('Marka',{exact:true}).fill('BMW');await page.getByLabel('Model / generacja',{exact:true}).fill('E46');await page.getByLabel('Silnik / kod silnika',{exact:true}).fill('M54B30');await page.getByLabel('Docelowa moc (KM)',{exact:true}).fill('500');await page.getByRole('button',{name:'Zapisz samochód'}).click();await page.getByRole('heading',{name:'BMW E46'}).waitFor();await page.getByRole('button',{name:'Edytuj',exact:true}).click();await page.getByLabel('Docelowa moc (KM)',{exact:true}).fill('550');await page.getByRole('button',{name:'Zapisz samochód'}).click();await page.getByText('550 KM',{exact:true}).waitFor();await page.getByRole('button',{name:'Konfiguracje silnika',exact:true}).click();await page.getByRole('button',{name:'Dodaj konfigurację'}).click();await page.getByLabel('Nazwa konfiguracji',{exact:true}).fill('Turbo V1');await page.getByLabel('Turbosprężarka / A/R',{exact:true}).fill('GTX3076');await page.getByRole('button',{name:'Zapisz wersję'}).click();await page.getByText('V1 · Turbo V1',{exact:true}).click();await page.getByRole('button',{name:'Pomiary z hamowni',exact:true}).click();await page.getByRole('button',{name:'Dodaj pomiar'}).click();await page.getByLabel('Nazwa pomiaru',{exact:true}).fill('Test dyno');await page.getByLabel('Podstawa pomiaru',{exact:true}).selectOption('wheel');await page.getByLabel('Moc maksymalna (KM)',{exact:true}).fill('516');await page.getByLabel('Moment maksymalny (Nm)',{exact:true}).fill('690');await page.getByRole('button',{name:'Zapisz pomiar'}).click();await page.getByRole('heading',{name:'Test dyno'}).waitFor();assert.equal(await page.locator('.rpm-garage-vehicles').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Usuń samochód'}).click();await page.getByRole('heading',{name:'Nie masz jeszcze samochodów'}).waitFor();
  await page.close();console.log('PASS auth UI',engine,width);
 }
}finally{await browser.close()}
