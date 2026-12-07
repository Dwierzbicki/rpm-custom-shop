import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const base=process.env.RPM_BASE_URL??'',engine=process.env.RPM_UI_BROWSER??'chromium';
assert.equal(process.env.RPM_ADMIN_UI_FIXTURE,'1','explicit isolated fixture required');
assert.equal(base,'http://127.0.0.1:3003','never run against production');
assert.equal(process.env.DATABASE_URL,'postgres://rpm_test:test_password@127.0.0.1:5432/rpm_admin_ui_test');
assert.equal(process.env.ADMIN_USERNAME,'fixture-admin');assert.equal(process.env.ADMIN_PASSWORD,'fixture-password');
const out='test-artifacts/admin-partner';await mkdir(out,{recursive:true});
const browser=await ({chromium,firefox,webkit})[engine].launch();
let cookie='';
const origin='https://rpmcustom.pl',secret='PRIVATE_MARGIN_FIXTURE_'+engine;
const call=(path,body,options={})=>fetch(base+path,{redirect:'manual',method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{'content-type':'application/json',origin,'sec-fetch-site':'same-origin'}),...options},...(body===undefined?{}:{body:JSON.stringify(body)})});
const api=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+await r.clone().text());return r.json()};
const jobsPath='/api/admin/partner-jobs',resultPath=jobsPath+'/result';
const checkBounds=async(page,selector)=>{const metrics=await page.locator(selector).evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));assert.ok(metrics.width>0&&metrics.scroll<=metrics.width+2,JSON.stringify({selector,...metrics}));};
try{
 // HTTP login tests use the production allowlisted Origin only against the isolated loopback fixture.
 assert.equal((await call(jobsPath)).status,401);
 const login={username:'fixture-admin',password:'fixture-password',otp:''};
 assert.equal((await call('/api/admin/login',login,{origin:'https://invalid.example'})).status,403);
 assert.equal((await call('/api/admin/login',{...login,password:'bad'})).status,401);
 const auth=await call('/api/admin/login',login);assert.equal(auth.status,200,await auth.clone().text());
 const raw=auth.headers.get('set-cookie')??'';assert.match(raw,/HttpOnly/i);assert.match(raw,/Secure/i);assert.match(raw,/SameSite=Strict/i);
 cookie=raw.split(';')[0];assert.match(cookie,/^rpm_admin_session=[A-Za-z0-9_-]{43}$/);
 const technical=Array.from({length:48},(_,i)=>'TEST '+(i+1)+' · GTX3076 / EMU Black / fixture technical parameters').join('\n')+'\nKONIEC-OPISU-FIXTURE';
 const input={partner:'Turbo Familia fixture',service:'package',vehicle:'BMW E46 '+engine,engine:'M54B30',setupVersion:'V1',technical,scope:'Strojenie i pomiar kontrolny',targetPower:550,appointment:null,internalNotes:secret};
 const {job}=await api(jobsPath,{action:'create',job:input,reviewed:true});
 const id=job.id;
 assert.equal((await call(jobsPath,{action:'status',id,status:'completed',expected:'draft',reason:'invalid'})).status,409);
 await api(jobsPath,{action:'status',id,status:'ready',expected:'draft',reason:''});
 await api(jobsPath,{action:'status',id,status:'sent',expected:'ready',reason:''});
 await api(jobsPath,{action:'appointment',id,appointment:'2026-12-20',expected:'sent'});
 await api(jobsPath,{action:'status',id,status:'scheduled',expected:'sent',reason:''});
 for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
  const context=await browser.newContext({viewport:{width,height}});
  // Loopback HTTP transport only: verify production Secure header above, then install
  // the same real server-issued token in the fixture context without Secure.
  await context.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);
  const page=await context.newPage();page.setDefaultTimeout(15000);
  try{
   await page.goto(base+'/admin/partner-jobs');
   await page.getByRole('heading',{name:'Zlecenia partnerskie',exact:true}).waitFor();
   const card=page.locator('.rpm-partner-list article').filter({has:page.getByRole('heading',{name:input.vehicle+' · M54B30',exact:true})});
   await card.waitFor();assert.equal(await card.getByRole('button',{name:'Usuń',exact:true}).count(),0);
   await checkBounds(page,'.rpm-admin-workspace');await checkBounds(page,'.rpm-partner-list');
   await card.getByRole('button',{name:'Historia',exact:true}).click();
   await card.getByText(/Status · sent → scheduled/).waitFor();
   await page.screenshot({path:out+'/'+engine+'-'+width+'-jobs.png'});
   await page.getByRole('button',{name:'Nowe zlecenie'}).click();
   await page.getByRole('heading',{name:'Nowe zlecenie partnerskie'}).waitFor();
   await page.getByLabel('Usługa',{exact:true}).selectOption('dyno');
   assert.equal(await page.getByRole('button',{name:'Zapisz zlecenie'}).isDisabled(),true);
   await checkBounds(page,'.rpm-admin-workspace');
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Anuluj',exact:true}).click();
   await card.getByRole('link',{name:'Podgląd / PDF'}).click();
   await page.locator('.rpm-partner-paper').getByRole('heading',{name:'TF-'+id,exact:true}).waitFor();
   assert.ok(!(await page.locator('.rpm-partner-paper').innerText()).includes(secret));
   const print=await api(jobsPath+'?printId='+id);assert.ok(!JSON.stringify(print).includes(secret));assert.ok(!('setupId' in print.job));
   await page.screenshot({path:out+'/'+engine+'-'+width+'-print.png'});
   await page.emulateMedia({media:'print'});
   assert.equal(await page.locator('.rpm-admin-nav').isVisible(),false);
   assert.equal(await page.locator('.rpm-partner-print-actions').isVisible(),false);
   assert.equal(await page.locator('.rpm-partner-paper').isVisible(),true);
   if(engine==='chromium'&&width===1280){
    const path=out+'/partner-long-a4.pdf';await page.pdf({path,format:'A4',preferCSSPageSize:true,printBackground:true});
    const text=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'}),info=execFileSync('pdfinfo',[path],{encoding:'utf8'});
    assert.match(info,/Page size:.*A4/);assert.match(text,/KONIEC-OPISU-FIXTURE/);assert.match(text,/TF-/);assert.match(text,/Wynik prac/);assert.doesNotMatch(text,/PRIVATE_MARGIN_FIXTURE|PANEL ADMINISTRATORA|Drukuj \/ zapisz PDF/);
    const pages=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);assert.ok(pages>=2&&pages<=5,'unexpected PDF page count '+pages);
   }
   await page.emulateMedia({media:'screen'});
   await page.goto(base+'/admin/partner-jobs/result?id='+id);
   if(width===360){
    await page.getByRole('heading',{name:'Wprowadź zwrócony wynik'}).waitFor();
    await page.getByLabel('Podstawa pomiaru',{exact:true}).selectOption('wheel');
    await page.getByLabel('Źródło danych',{exact:true}).selectOption('csv');
    await page.getByLabel('CSV: rpm,power_ps,torque_nm',{exact:true}).fill('rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300');
    assert.equal(await page.getByRole('button',{name:'Zapisz wynik i zakończ zlecenie'}).isDisabled(),true);
    await checkBounds(page,'.rpm-admin-workspace');
    // Actual write via HTTP fixture, not a browser mock. Browser validates the form separately.
    await api(resultPath,{id,run:{title:'Fixture CSV',source:'csv',basis:'wheel',csv:'rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300',fuel:'E50'},reviewed:true,shareWithCustomer:false});
    await page.reload();
   }
   await page.getByRole('heading',{name:'Zapisany wynik · V1'}).waitFor();
   await page.getByRole('button',{name:'Skoryguj wynik'}).click();
   await page.getByLabel('Powód korekty',{exact:true}).fill('Fixture correction');
   assert.equal(await page.getByRole('button',{name:'Zapisz korektę',exact:true}).isDisabled(),true);
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Anuluj korektę'}).click();
   await checkBounds(page,'.rpm-admin-workspace');
   await page.getByRole('link',{name:'Zgłoś do katalogu / sprawdź status'}).click();
   await page.getByRole('heading',{name:'Katalog pomiarów'}).waitFor();await page.getByRole('heading',{name:'Zgłoszenie TF-'+id}).waitFor();
   await page.getByLabel('Udokumentowana podstawa',{exact:true}).selectOption('consent');
   assert.equal(await page.getByRole('button',{name:'Zgłoś do weryfikacji'}).isDisabled(),true);
   await checkBounds(page,'.rpm-admin-workspace');
   await page.screenshot({path:out+'/'+engine+'-'+width+'-review.png'});
   console.log('PASS admin partner UI',engine,width,height);
  }catch(e){await page.screenshot({path:out+'/'+engine+'-'+width+'-failure.png'}).catch(()=>{});throw e}finally{await context.close()}
 }
 const logoutContext=await browser.newContext({viewport:{width:1280,height:800}});try{await logoutContext.addCookies([{name:'rpm_admin_session',value:cookie.split('=')[1],url:base,httpOnly:true,secure:false,sameSite:'Strict'}]);const logoutPage=await logoutContext.newPage();await logoutPage.goto(base+'/admin/partner-jobs');await logoutPage.route('**/api/admin/logout',route=>route.fulfill({status:503,json:{error:'fixture failure'}}));await logoutPage.getByRole('button',{name:'Wyloguj',exact:true}).click();await logoutPage.getByRole('alert').filter({hasText:'Nie udało się zakończyć sesji. Spróbuj ponownie.'}).waitFor();assert.match(logoutPage.url(),/\/admin\/partner-jobs/);assert.equal(await logoutPage.getByRole('button',{name:'Wyloguj',exact:true}).isEnabled(),true)}finally{await logoutContext.close()}
 const loggedOut=await call('/api/admin/logout',{});assert.equal(loggedOut.status,200);
 assert.equal((await call(jobsPath)).status,401,'revoked cookie must fail');
}finally{await browser.close()}
