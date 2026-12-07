import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const engine=process.env.RPM_UI_BROWSER??'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
const base=process.env.RPM_BASE_URL??'http://127.0.0.1:3000';
try{
 for(const width of [360,768,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const posts=[];let enabled=true,mailReady=true;
  await page.route('**/api/auth/native',async route=>{
   if(route.request().method()==='GET')return route.fulfill({json:{enabled,mailReady}});
   const body=route.request().postDataJSON();posts.push(body);
   return route.fulfill({status:body.action==='login'?401:200,json:body.action==='login'?{error:'Nieprawidłowy e-mail lub hasło.'}:{ok:true}});
  });
  await page.route('**/api/auth/me',route=>route.fulfill({json:{user:null}}));
  await page.goto(base+'/account');await page.waitForURL('**/login');
  await page.getByRole('heading',{name:'Witaj ponownie'}).waitFor();
  const email=page.getByLabel('Adres e-mail',{exact:true}),pass=page.getByLabel('Hasło',{exact:true});
  await email.fill('fixture@example.invalid');await pass.fill('fixture-only-password');
  await page.getByRole('button',{name:'Pokaż hasło',exact:true}).click();assert.equal(await pass.getAttribute('type'),'text');
  await page.getByRole('button',{name:'Ukryj hasło',exact:true}).click();assert.equal(await pass.getAttribute('type'),'password');
  await page.getByRole('button',{name:'Zaloguj się',exact:true}).click();await page.getByRole('alert').waitFor();
  assert.equal(posts[0].action,'login');
  assert.equal(await page.locator('.rpm-auth-shell').evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.getBoundingClientRect().width<=461),true);
  await page.getByRole('link',{name:'Załóż konto',exact:true}).click();await page.getByRole('heading',{name:'Dołącz do My RPM'}).waitFor();
  await page.getByLabel('Adres e-mail',{exact:true}).fill('fixture@example.invalid');await page.getByRole('button',{name:'Wyślij link e-mail'}).click();await page.getByText('Sprawdź skrzynkę pocztową',{exact:false}).waitFor();assert.equal(posts.at(-1).purpose,'register');
  await page.goto(base+'/forgot-password');await page.getByLabel('Adres e-mail',{exact:true}).fill('fixture@example.invalid');await page.getByRole('button',{name:'Wyślij link e-mail'}).click();await page.getByText('Sprawdź skrzynkę pocztową',{exact:false}).waitFor();assert.equal(posts.at(-1).purpose,'reset');
  await page.goto(base+'/login#setup='+'x'.repeat(43));await page.getByRole('heading',{name:'Ustaw nowe hasło'}).waitFor();assert.equal(new URL(page.url()).hash,'');
  await page.getByLabel('Hasło',{exact:true}).fill('fixture long password');await page.getByLabel('Powtórz hasło',{exact:true}).fill('different long password');await page.getByRole('button',{name:'Zapisz hasło'}).click();await page.getByRole('alert').waitFor();assert.notEqual(posts.at(-1).action,'setup');
  await page.getByLabel('Powtórz hasło',{exact:true}).fill('fixture long password');await page.getByRole('button',{name:'Zapisz hasło'}).click();await page.getByText('Hasło zostało ustawione.',{exact:false}).waitFor();assert.equal(posts.at(-1).action,'setup');
  enabled=false;mailReady=false;await page.goto(base+'/register');await page.getByText('Konta jeszcze nieaktywne',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Wyślij link e-mail'}).isDisabled(),true);
  assert.equal(await page.locator('a[href*="/api/auth/google"]').count(),0);
  await page.close();console.log('PASS auth UI',engine,width);
 }
}finally{await browser.close()}
