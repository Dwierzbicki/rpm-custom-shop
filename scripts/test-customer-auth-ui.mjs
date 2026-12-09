import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
const origin=new URL(base);
assert.ok(origin.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(origin.hostname)&&!origin.username&&!origin.password&&origin.pathname==='/'&&!origin.search&&!origin.hash,'Account regression requires isolated loopback server');
const engine=process.env.RPM_UI_BROWSER??'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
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
  await page.unroute('**/api/account?*');const views=[];let vehicles=[],setups=[],runs=[],paused=false,failDynoOnce=true;const privacyPosts=[];const vehicleId='12345678-1234-1234-1234-123456789abc';
  await page.route('**/api/account/dyno-runs?*',route=>route.fulfill({json:{runs}}));
  await page.route('**/api/account/dyno-runs',route=>{const b=route.request().postDataJSON();if(b.action==='create'){if(failDynoOnce){failDynoOnce=false;return route.fulfill({status:503,json:{error:'Testowy błąd zapisu'}})}const csv=b.run.source==='csv';runs.push({...b.run,id:csv?'42345678-1234-1234-1234-123456789abc':'32345678-1234-1234-1234-123456789abc',setupId:b.setupId,createdAt:'2026-12-07T10:00:00Z',powerPs:csv?256.28:b.run.powerPs,torqueNm:csv?300:b.run.torqueNm,measurement:csv?{points:[{rpm:3000,powerPs:128.14,torqueNm:300},{rpm:6000,powerPs:256.28,torqueNm:300}]}:null,inconsistentPoints:csv?0:null})}else if(b.action==='delete')runs=runs.filter(r=>r.id!==b.runId);return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account/setups?*',route=>route.fulfill({json:{setups}}));
  await page.route('**/api/account/setups',route=>{const b=route.request().postDataJSON();if(b.action==='create'){const {partKeys,...data}=b.setup;setups=[{...data,id:'22345678-1234-1234-1234-123456789abc',vehicleId,version:1,createdAt:'2026-12-07T10:00:00Z',parts:[]}]}return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account/vehicles',route=>{const b=route.request().postDataJSON();if(b.action==='create')vehicles=[{id:vehicleId,...b.vehicle}];else if(b.action==='update')vehicles=[{id:vehicleId,...b.vehicle}];else if(b.action==='delete')vehicles=[];return route.fulfill({json:{ok:true}})});
  await page.route('**/api/account?*',route=>{const view=new URL(route.request().url()).searchParams.get('view');views.push(view);return route.fulfill({json:{user:{email:'fixture@example.invalid',display_name:'Fixture'},...(view==='orders'?{orders:[{id:'123',status:'confirmed',payment:'pending',total:3500,paid_total:0,refunded_total:0,created_at:'2026-12-07T10:00:00Z',items:[{sku:'TEST',name:'Kolektor',qty:1,unitPrice:3500,options:{}}]}],hasMore:false,page:1}:view==='garage'?{garage:[],vehicles}:view==='settings'?{privacy:[],dynoUsagePaused:paused}:{} )}})});
  await page.route('**/api/account/dyno-privacy',route=>{privacyPosts.push(route.request().postDataJSON());paused=true;return route.fulfill({json:{ok:true}})});
  await page.goto(base+'/account');await page.getByRole('heading',{name:'Moje zamówienia'}).waitFor();await page.locator('.rpm-account-order summary').click();await page.getByText('Kolektor × 1',{exact:true}).waitFor();assert.equal(await page.getByText('Kupione produkty',{exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Statystyki',exact:true}).count(),0);await page.getByRole('button',{name:'Mój garaż',exact:true}).click();await page.getByRole('heading',{name:'Brak zapisanych części'}).waitFor();assert.deepEqual(views,['orders','garage']);
  await page.route('**/api/account/motolab',route=>route.fulfill({json:{user:{email:'fixture@example.invalid',display_name:'Fixture'},membership:{plan:'pro',effectivePlan:'pro',expiresAt:'2027-01-01T00:00:00Z',expired:false},mode:'beta'}}));
  await page.locator('.rpm-account-nav').getByRole('button',{name:'MotoLab',exact:true}).click();
  await page.getByRole('heading',{name:'Twój pakiet: PRO',exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Otwórz narzędzia MotoLab',exact:true}).getAttribute('href'),'/#rpm-motolab');
  assert.ok(await page.locator('.rpm-account-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  await page.getByRole('button',{name:'Mój garaż',exact:true}).click();await page.getByRole('heading',{name:'Brak zapisanych części'}).waitFor();
  console.log('PASS MotoLab customer membership view',engine,width);
  await page.getByRole('button',{name:'Dodaj samochód'}).click();await page.getByLabel('Marka',{exact:true}).fill('BMW');await page.getByLabel('Model / generacja',{exact:true}).fill('E46');await page.getByLabel('Silnik / kod silnika',{exact:true}).fill('M54B30');await page.getByLabel('Docelowa moc (KM)',{exact:true}).fill('500');await page.getByRole('button',{name:'Zapisz samochód'}).click();await page.getByRole('heading',{name:'BMW E46'}).waitFor();await page.getByRole('button',{name:'Edytuj',exact:true}).click();await page.getByLabel('Docelowa moc (KM)',{exact:true}).fill('550');await page.getByRole('button',{name:'Zapisz samochód'}).click();await page.getByText('550 KM',{exact:true}).waitFor();await page.getByRole('button',{name:'Konfiguracje silnika',exact:true}).click();await page.getByRole('button',{name:'Dodaj konfigurację'}).click();await page.getByLabel('Nazwa konfiguracji',{exact:true}).fill('Turbo V1');await page.getByLabel('Turbosprężarka / A/R',{exact:true}).fill('GTX3076');await page.getByRole('button',{name:'Zapisz wersję'}).click();await page.getByText('V1 · Turbo V1',{exact:true}).click();await page.getByRole('button',{name:'Pomiary z hamowni',exact:true}).click();await page.getByRole('button',{name:'Dodaj pomiar'}).click();await page.getByLabel('Nazwa pomiaru',{exact:true}).fill('Test dyno');await page.getByLabel('Podstawa pomiaru',{exact:true}).selectOption('wheel');await page.getByLabel('Moc maksymalna (KM)',{exact:true}).fill('516');await page.getByLabel('Moment maksymalny (Nm)',{exact:true}).fill('690');await page.getByRole('button',{name:'Zapisz pomiar'}).click();await page.getByText('Testowy błąd zapisu',{exact:true}).waitFor();assert.equal(await page.getByLabel('Moc maksymalna (KM)',{exact:true}).inputValue(),'516');await page.getByRole('button',{name:'Zapisz pomiar'}).click();await page.getByRole('heading',{name:'Test dyno'}).waitFor();
  await page.getByRole('button',{name:'Dodaj pomiar'}).click();await page.getByLabel('Nazwa pomiaru',{exact:true}).fill('Test CSV');await page.getByLabel('Podstawa pomiaru',{exact:true}).selectOption('wheel');await page.getByLabel('Źródło danych',{exact:true}).selectOption('csv');await page.getByLabel('Punkty CSV (rpm,power_ps,torque_nm)',{exact:true}).fill('rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300');await page.getByRole('button',{name:'Zapisz pomiar'}).click();await page.getByRole('heading',{name:'Test CSV'}).waitFor();await page.getByRole('img',{name:/Wykres z zapisanych punktów CSV/}).waitFor();await page.getByRole('slider',{name:'Punkt pomiarowy'}).focus();await page.keyboard.press('End');await page.getByText('6000 RPM · 256.28 KM · 300 Nm',{exact:true}).waitFor();page.once('dialog',d=>d.accept());await page.locator('article').filter({has:page.getByRole('heading',{name:'Test CSV',exact:true})}).getByRole('button',{name:'Usuń pomiar'}).click();await page.getByRole('heading',{name:'Test CSV',exact:true}).waitFor({state:'detached'});assert.equal(await page.locator('.rpm-garage-vehicles').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Usuń samochód'}).click();await page.getByRole('heading',{name:'Nie masz jeszcze samochodów'}).waitFor();
  await page.getByRole('button',{name:'Ustawienia',exact:true}).click();await page.getByRole('button',{name:'Wstrzymaj wykorzystanie pomiarów'}).waitFor();page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Wstrzymaj wykorzystanie pomiarów'}).click();assert.equal(privacyPosts.length,0);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Wstrzymaj wykorzystanie pomiarów'}).click();await page.getByText('Wykorzystanie danych w katalogu jest wstrzymane.',{exact:true}).waitFor();assert.deepEqual(privacyPosts,[{action:'pause'}]);assert.equal(await page.getByRole('button',{name:'Wstrzymaj wykorzystanie pomiarów'}).count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.close();console.log('PASS auth UI',engine,width);
 }
 for(const width of [360,1280])await accountRecovery(browser,engine,width);
}finally{await browser.close()}

async function accountRecovery(browser,engine,width){
 const page=await browser.newPage({viewport:{width,height:844}});
 const user={email:'fixture@example.invalid',display_name:'Fixture'};
 const errors=[],profilePosts=[],notificationPosts=[];
 let failProfile=true,failProfileSave=true,failNotifications=true,expired=false,profile={city:'Warszawa'};
 let rows=[{id:'1',order_id:'123',kind:'new',created_at:'2026-12-07T10:00:00Z',read_at:null},{id:'2',order_id:'124',kind:'paid',created_at:'2026-12-07T10:01:00Z',read_at:null}];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/api/auth/me',r=>r.fulfill({json:{user:expired?null:user}}));
  await page.route('**/api/auth/native',r=>r.fulfill({json:{enabled:true,mailReady:true}}));
  await page.route('**/api/account?*',r=>{
   const view=new URL(r.request().url()).searchParams.get('view');
   if(expired)return r.fulfill({status:401,json:{error:'Zaloguj się.'}});
   if(view==='profile'&&failProfile){failProfile=false;return r.fulfill({status:503,json:{error:'fixture outage'}})}
   return r.fulfill({json:{user,...(view==='orders'?{orders:[],hasMore:false,page:1}:view==='profile'?{profile}:{})}});
  });
  await page.route('**/api/account',r=>{
   assert.equal(r.request().method(),'POST');const body=r.request().postDataJSON();profilePosts.push(body);
   assert.equal(body.action,'profile');
   if(failProfileSave){failProfileSave=false;return r.fulfill({status:503,json:{error:'QA: nie udało się zapisać profilu'}})}
   profile={...body.profile};return r.fulfill({json:{ok:true}});
  });
  await page.route('**/api/account/notifications?*',r=>{
   const params=new URL(r.request().url()).searchParams;
   if(params.get('view')==='count')return r.fulfill({json:{authenticated:!expired,count:rows.filter(n=>!n.read_at).length}});
   if(expired)return r.fulfill({status:401,json:{error:'Zaloguj się.'}});
   if(failNotifications){failNotifications=false;return r.fulfill({status:503,json:{error:'fixture outage'}})}
   return r.fulfill({json:{notifications:rows,hasMore:false}});
  });
  await page.route('**/api/account/notifications',r=>{
   assert.equal(r.request().method(),'POST');
   const body=r.request().postDataJSON();notificationPosts.push(body);
   rows=rows.map(n=>body.action==='read_all'||n.id===body.id?{...n,read_at:'2026-12-07T11:00:00Z'}:n);
   return r.fulfill({json:{ok:true}});
  });
  await page.goto(base+'/account');
  await page.getByRole('heading',{name:'Brak zamówień'}).waitFor();
  await page.getByRole('button',{name:'Dane i adresy',exact:true}).click();
  const panel=page.locator('.rpm-account-panel');
  await panel.getByRole('alert').filter({hasText:'Nie udało się otworzyć konta'}).waitFor();
  await panel.getByRole('button',{name:'Spróbuj ponownie',exact:true}).click();
  const city=panel.getByLabel('Miejscowość',{exact:true});
  await city.waitFor();assert.equal(await city.inputValue(),'Warszawa');
  const email=panel.getByLabel('Zweryfikowany e-mail',{exact:true});
  assert.equal(await email.inputValue(),user.email);assert.equal(await email.getAttribute('readonly'),'');
  await city.fill('Pomiechówek');
  await panel.getByRole('button',{name:'Zapisz dane',exact:true}).click();
  await panel.getByRole('alert').filter({hasText:'QA: nie udało się zapisać profilu'}).waitFor();
  assert.equal(await city.inputValue(),'Pomiechówek');
  await panel.getByRole('button',{name:'Zapisz dane',exact:true}).click();
  await panel.getByText('Zapisano zmiany.',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.rpm-account-panel')?.getAttribute('aria-busy')==='false');
  assert.equal(profilePosts.length,2);assert.deepEqual(profilePosts[0],profilePosts[1]);assert.equal(profile.city,'Pomiechówek');
  await page.getByRole('button',{name:'Powiadomienia',exact:true}).click();
  const notifications=panel.locator('.rpm-account-notifications');
  await notifications.getByRole('alert').filter({hasText:'Nie udało się pobrać powiadomień'}).waitFor();
  await notifications.getByRole('button',{name:'Odśwież',exact:true}).click();
  const first=notifications.locator('article').filter({hasText:'Zamówienie #123'});
  await first.getByRole('button',{name:'Oznacz jako przeczytane',exact:true}).click();
  await first.getByRole('button',{name:'Oznacz jako przeczytane',exact:true}).waitFor({state:'detached'});
  assert.equal(await notifications.locator('.rpm-notification-unread').count(),1);
  await notifications.getByRole('button',{name:'Oznacz wszystkie jako przeczytane',exact:true}).click();
  await notifications.locator('.rpm-notification-unread').waitFor({state:'detached'});
  assert.deepEqual(notificationPosts.map(n=>n.action),['read','read_all']);
  assert.equal(notificationPosts[0].id,'1');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  expired=true;
  await notifications.getByRole('button',{name:'Odśwież',exact:true}).click();
  await page.waitForURL('**/login');
  await page.getByRole('heading',{name:'Witaj ponownie'}).waitFor();
  assert.equal(await page.locator('.rpm-my-account').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS account recovery, notifications and expired session',engine,width);
 }finally{await page.close()}
}
