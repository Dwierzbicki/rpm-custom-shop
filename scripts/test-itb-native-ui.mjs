import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash,scryptSync} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer,get as requireHttpsGet} from 'node:https';
import {request} from 'node:http';
import {Pool} from 'pg';
import {chromium} from 'playwright';
const base=process.env.RPM_BASE_URL;
assert.equal(base,'http://127.0.0.1:3004');
assert.equal(process.env.RPM_ITB_UI_FIXTURE,'1');
assert.equal(process.env.DATABASE_URL,'postgres://rpm_test:test_password@127.0.0.1:5432/rpm_admin_ui_test');
const cookieName='__Host-rpm_native_session',token=randomBytes(32).toString('base64url'),hash=createHash('sha256').update(token).digest('hex');
const email='itb-ui-'+randomUUID()+'@example.invalid';
const password='ITB CI '+randomUUID(),salt=randomBytes(16),passwordHash='scrypt-v1:'+salt.toString('hex')+':'+scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:160*1024*1024}).toString('hex');
const db=new Pool({connectionString:process.env.DATABASE_URL});
const req=(path,session,method='GET')=>fetch(base+path,{method,redirect:'manual',headers:session?{cookie:cookieName+'='+session}:{}});
const privateHeaders=r=>{assert.match(r.headers.get('cache-control')??'',/no-store/i);assert.match(r.headers.get('x-robots-tag')??'',/noindex/i)};
// Use a real TLS loopback origin for the browser: __Host- cookies must have
// Secure, Path=/ and no Domain. The upstream Next server remains loopback-only.
const browserBase='https://127.0.0.1:3443';
let browser,id,tls,certDir;
try{
 for(const path of ['/itb-designer','/itb-designer/cfd','/power-guides','/cr-calculator','/engine-hardware','/tube-cut-designer','/cam-studio']){
  const r=await req(path);assert.equal(r.status,303,path);assert.equal(new URL(r.headers.get('location'),base).pathname,'/login');privateHeaders(r);
 }
 for(const path of ['/api/power-guides','/api/cr-reference-model','/api/motolab-dyno','/api/catalog/fmic/build-discovery','/api/catalog/fmic/build-quote']){
  const r=await req(path,undefined,path.endsWith('build-quote')?'POST':'GET');assert.equal(r.status,401,path);privateHeaders(r);
 }
 const alias=await req('/?power-guides=1&engine=m52');assert.equal(alias.status,307);assert.equal(new URL(alias.headers.get('location'),base).pathname,'/power-guides');
 // A valid-format but unknown token initializes the same account schema used by the app.
 assert.equal((await req('/itb-designer',token)).status,303);
 id=(await db.query("INSERT INTO rpm_native_customers(email,password_hash,display_name) VALUES($1,$2,'ITB Fixture') RETURNING id::text",[email,passwordHash])).rows[0].id;
 await db.query("INSERT INTO rpm_native_sessions(token_hash,customer_id,expires_at) VALUES($1,$2,NOW()+interval '10 minutes')",[hash,id]);
 const quotePath='/api/account/motolab/checkout';
 assert.equal((await req(quotePath)).status,401);
 const anonymousCheckout=await req('/motolab/access');assert.equal(anonymousCheckout.status,307);assert.equal(new URL(anonymousCheckout.headers.get('location'),base).searchParams.get('next'),'/motolab/access');
 await db.query('CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY,data JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
 const commercial={revision:1,price30:3999,price365:29999,codes:[{code:'FIXTURE10',percent:10,scope:30,enabled:true,validThrough:null}]};
 await db.query("INSERT INTO rpm_shop_settings(key,data) VALUES('motolab-commercial-v1',$1::jsonb) ON CONFLICT(key) DO UPDATE SET data=EXCLUDED.data",[JSON.stringify(commercial)]);
 const prices=await req(quotePath,token);assert.equal(prices.status,200);privateHeaders(prices);assert.deepEqual(await prices.json(),{offers:[{period:30,grossMinor:3999},{period:365,grossMinor:29999}],currency:'PLN',preview:true,draftPilot:true});
 const allowed=await req('/itb-designer',token);assert.equal(allowed.status,200);privateHeaders(allowed);
 const html=await allowed.text();assert.match(html,/ITB Designer/);
 const asset=await req('/itb-designer/fusion/README.txt',token);assert.equal(asset.status,200);assert.match(await asset.text(),/Fusion/i);
 certDir=await mkdtemp(join(tmpdir(),'rpm-itb-tls-'));
 const keyPath=join(certDir,'key.pem'),certPath=join(certDir,'cert.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
 tls=createServer({key:await readFile(keyPath),cert:await readFile(certPath)},(incoming,outgoing)=>{
  // Fixture only: simulate the canonical public Origin for genuine same-origin
  // requests to the isolated local auth endpoint. No production trust changes.
  const headers={...incoming.headers,host:new URL(base).host,'x-forwarded-host':new URL(browserBase).host,'x-forwarded-proto':'https'};
  if(['/api/auth/native','/api/account/motolab/checkout','/api/account/motolab/orders'].includes(incoming.url)&&incoming.headers.origin===browserBase&&incoming.headers['sec-fetch-site']==='same-origin')headers.origin='https://rpmcustom.pl';
  const upstream=request(base+incoming.url,{method:incoming.method,headers},response=>{
   const headers={...response.headers};
   if(headers.location){
    const target=new URL(headers.location,browserBase);
    // Next can canonicalize loopback to localhost or use X-Forwarded-Proto
    // with the upstream port. Both ports belong only to this CI fixture.
    if(['localhost','127.0.0.1','[::1]'].includes(target.hostname)&&['3004','3443'].includes(target.port)&&['http:','https:'].includes(target.protocol)){
     headers.location=browserBase+target.pathname+target.search+target.hash;
    }
    console.log('fixture redirect',incoming.url,response.statusCode,headers.location);
   }
   outgoing.writeHead(response.statusCode,headers);response.pipe(outgoing);
  });
  upstream.on('error',()=>{if(!outgoing.headersSent)outgoing.writeHead(502);outgoing.end()});
  incoming.pipe(upstream);
 });
 await new Promise((resolve,reject)=>{tls.once('error',reject);tls.listen(3443,'127.0.0.1',resolve)});
 // Check the actual TLS redirect before starting the browser, with certificate
 // verification disabled only for this generated local certificate.
 const tlsProbe=await new Promise((resolve,reject)=>{
  const probe=requireHttpsGet(browserBase+'/itb-designer?view=front',{rejectUnauthorized:false},res=>{res.resume();resolve({status:res.statusCode,location:res.headers.location});});
  probe.on('error',reject);
 });
 assert.equal(tlsProbe.status,303);
 const loginTarget=new URL(tlsProbe.location,browserBase);
 assert.equal(loginTarget.origin,browserBase,'redirect must stay on TLS fixture');
 assert.equal(loginTarget.pathname,'/login');
 assert.equal(loginTarget.searchParams.get('next'),'/itb-designer?view=front');
 browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 await mkdir('test-artifacts/itb-native',{recursive:true});
 // Real sign-in from an anonymous tool visit; the old seeded-cookie tests did
 // not exercise the login form or its post-authentication destination.
 const guest=await browser.newContext({viewport:{width:1440,height:1000},ignoreHTTPSErrors:true});
 try{
  const page=await guest.newPage();page.setDefaultTimeout(30000);
  await page.goto(browserBase+'/itb-designer?view=front');
  await page.waitForURL(u=>u.pathname==='/login'&&u.searchParams.get('next')==='/itb-designer?view=front');
  await page.getByText('Po zalogowaniu wrócisz do:',{exact:false}).waitFor();
  await page.locator('.rpm-auth-nav a[href^="/register"]').click();
  await page.waitForURL(u=>u.pathname==='/register'&&u.searchParams.get('next')==='/itb-designer?view=front');
  await page.locator('.rpm-auth-nav a[href^="/login"]').click();
  await page.waitForURL(u=>u.pathname==='/login'&&u.searchParams.get('next')==='/itb-designer?view=front');
  await page.locator('#rpm-auth-email').fill(email);
  await page.locator('#rpm-auth-password').fill(password);
  const result=page.waitForResponse(r=>r.url().endsWith('/api/auth/native')&&r.request().method()==='POST');
  await page.locator('.rpm-auth-submit').click();
  assert.equal((await result).status(),200);
  await page.waitForURL(u=>u.pathname==='/itb-designer'&&u.searchParams.get('view')==='front');
  await page.getByRole('heading',{name:'ITB Designer',exact:true}).waitFor();
  console.log('PASS guest tool click, auth tab navigation and actual password login return to ITB');
 }finally{await guest.close();}

 for(const [width,height] of [[390,844],[1440,1000]]){
  const context=await browser.newContext({viewport:{width,height},acceptDownloads:true,ignoreHTTPSErrors:true});
  await context.addCookies([{name:cookieName,value:token,url:browserBase+'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const stored=(await context.cookies(browserBase)).find(c=>c.name===cookieName);assert.ok(stored?.secure&&stored.httpOnly&&stored.path==='/', 'real secure host-only browser cookie');
  const page=await context.newPage();page.setDefaultTimeout(30000);
  try{
   const response=await page.goto(browserBase+'/itb-designer');assert.equal(response.status(),200);
   await page.getByRole('heading',{name:'ITB Designer',exact:true}).waitFor();
   await page.locator('.rpm-itb-workspace canvas').waitFor();
   const toolbar=page.getByRole('toolbar',{name:'Narzędzia podglądu 3D'});
   await toolbar.getByRole('button',{name:'Miarka',exact:true}).click();
   await page.getByText('Wskaż punkt 1 z 2',{exact:true}).waitFor();
   if(width===1440){
    // Default straight ITB: 74 mm ID / 80 mm OD at z=35. Select opposite
    // points in the middle of the annular lip using the same fitted camera.
    await toolbar.getByRole('combobox',{name:'Widok modelu 3D'}).selectOption('front');
    const canvas=page.locator('.rpm-itb-workspace canvas');await canvas.scrollIntoViewIfNeeded();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const b=await canvas.boundingBox();assert.ok(b&&b.width>100&&b.height>100);
    const fov=Math.tan(42*Math.PI/360),distance=Math.max(25,Math.hypot(40,35)/Math.max(.08,Math.min(fov,fov*b.width/b.height))*1.85);
    const offset=b.height/2*38.5/((distance-35)*fov);
    await page.mouse.click(b.x+b.width/2-offset,b.y+b.height/2);
    await page.getByText('Wskaż punkt 2 z 2',{exact:true}).waitFor();
    const next=await canvas.boundingBox();assert.ok(next);
    await page.mouse.click(next.x+next.width/2+offset,next.y+next.height/2);
    const readout=page.getByText(/^L = [0-9.]+ mm$/);await readout.waitFor();
    const measured=Number((await readout.innerText()).match(/[0-9.]+/)[0]);assert.ok(Math.abs(measured-77)<3,'measured lip chord: '+measured);
    await page.getByRole('button',{name:'Wyczyść',exact:true}).click();await page.getByText('Wskaż punkt 1 z 2',{exact:true}).waitFor();
   }
   await toolbar.getByRole('button',{name:'Ø z 3 pkt',exact:true}).click();
   await page.getByText('Wskaż punkt 1 z 3',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Zakończ',exact:true}).click();
   const display=await page.locator('.rpm-itb-workspace main').evaluate(el=>getComputedStyle(el).backgroundColor);
   assert.equal(display,'rgb(9, 10, 13)','scoped Tailwind utilities must be compiled');
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(overflow<=3,'horizontal overflow '+overflow+' at '+width);
   const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'↓ PDF',exact:true}).click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/\.pdf$/);assert.equal(await download.failure(),null);
   await page.screenshot({path:'test-artifacts/itb-native/itb-'+width+'.png',fullPage:true});
   if(width===1440){
    // Round-trip a real RPM export through the import workspace, change dimensions,
    // undo, and export the edited geometry. No external files or account data.
    const exported=page.waitForEvent('download');await page.getByRole('button',{name:'↓ 3MF',exact:true}).click();const original=await exported;const sourcePath=await original.path();
    await page.getByRole('button',{name:'Import 3MF / STL',exact:true}).click();
    await page.getByLabel('Wybierz plik 3MF lub STL').setInputFiles({name:'fixture.3mf',mimeType:'model/3mf',buffer:await (await import('node:fs/promises')).readFile(sourcePath)});
    await page.getByText('Model wczytany.',{exact:false}).waitFor();
    const x=page.getByRole('spinbutton',{name:'Wymiar X mm'});const old=Number(await x.inputValue());assert.ok(Math.abs(old-80)<.1);
    await x.fill('100');await x.press('Enter');await page.getByText('Gabaryt po edycji: 100.00', {exact:false}).waitFor();
    await page.getByRole('button',{name:'Cofnij',exact:true}).click();assert.ok(Math.abs(Number(await x.inputValue())-80)<.1);
    await page.getByRole('button',{name:'Ponów',exact:true}).click();assert.equal(Number(await x.inputValue()),100);
    const edited=page.waitForEvent('download');await page.getByRole('button',{name:'↓ 3MF',exact:true}).click();assert.match((await edited).suggestedFilename(),/fixture-RPM\.3mf$/);
    await page.screenshot({path:'test-artifacts/itb-native/import-1440.png',fullPage:true});
   }
   await page.goto(browserBase+'/motolab/access');
   await page.getByRole('heading',{name:'MotoLab Access',exact:true}).waitFor();
   const total=page.getByTestId('motolab-quote-total');await total.waitFor();assert.match(await total.innerText(),/39,99/);
   await page.getByLabel('Kod rabatowy (opcjonalny)',{exact:true}).fill('fixture10');
   await page.getByRole('button',{name:'Przelicz cenę',exact:true}).click();
   await page.getByText('Kod uwzględniony w wycenie.',{exact:true}).waitFor();assert.match(await total.innerText(),/35,99/);
   const draftsBefore=(await db.query('SELECT count(*)::int AS n FROM rpm_motolab_order_drafts WHERE customer_id=$1',[id])).rows[0].n;
   const saveDraft=page.getByRole('button',{name:'Zapisz testowe zamówienie',exact:true});
   const savedDraft=page.waitForResponse(r=>r.url().endsWith('/api/account/motolab/orders')&&r.request().method()==='POST');
   await saveDraft.click();assert.equal((await savedDraft).status(),201);
   await page.getByText('Zapisano szkic testowy.',{exact:true}).waitFor();
   await page.locator('.rpm-access-order-list article').first().waitFor();
   const replay=page.waitForResponse(r=>r.url().endsWith('/api/account/motolab/orders')&&r.request().method()==='POST');
   await saveDraft.click();assert.equal((await replay).status(),200);
   assert.equal((await db.query('SELECT count(*)::int AS n FROM rpm_motolab_order_drafts WHERE customer_id=$1',[id])).rows[0].n,draftsBefore+1);
   console.log('PASS MotoLab test order snapshot and idempotent retry',width);
   await page.locator('input[name=duration]').nth(1).check();assert.match(await total.innerText(),/299,99/);
   await page.getByRole('button',{name:'Przelicz cenę',exact:true}).click();
   await page.getByText('Kod niedostępny dla tego okresu.',{exact:true}).waitFor();assert.match(await total.innerText(),/299,99/);
   assert.equal(await page.getByRole('button',{name:'Płatności jeszcze niedostępne',exact:true}).isDisabled(),true);
   assert.ok(await page.locator('.rpm-access-preview').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
   assert.equal((await db.query('SELECT count(*)::int AS n FROM rpm_motolab_grants WHERE customer_id=$1',[id])).rows[0].n,0);
   assert.equal((await db.query("SELECT count(*)::int AS n FROM rpm_orders WHERE customer->>'accountId'=$1",[id])).rows[0].n,0);
   await page.screenshot({path:'test-artifacts/itb-native/motolab-checkout-'+width+'.png',fullPage:true});
   console.log('PASS MotoLab checkout preview real session, server quote and no entitlement or order',width);
  }finally{await context.close()}
 }
 await db.query("UPDATE rpm_native_sessions SET expires_at=NOW()-interval '1 second' WHERE token_hash=$1",[hash]);
 assert.equal((await req('/itb-designer',token)).status,303,'expired session');
 await db.query("UPDATE rpm_native_sessions SET expires_at=NOW()+interval '10 minutes' WHERE token_hash=$1",[hash]);
 await db.query('UPDATE rpm_native_customers SET blocked_at=NOW() WHERE id=$1',[id]);
 assert.equal((await req('/itb-designer',token)).status,303,'blocked account');
 await db.query('UPDATE rpm_native_customers SET blocked_at=NULL WHERE id=$1',[id]);
 await db.query('DELETE FROM rpm_native_sessions WHERE token_hash=$1',[hash]);
 const revoked=await req('/itb-designer',token);assert.equal(revoked.status,303);privateHeaders(revoked);
 assert.equal((await req('/api/power-guides',token)).status,401);
 console.log('PASS native MotoLab authentication, revocation, protected asset, responsive ITB and PDF download');
}finally{if(browser)await browser.close();if(tls)await new Promise(resolve=>tls.close(resolve));if(certDir)await rm(certDir,{recursive:true,force:true});if(id){await db.query('DELETE FROM rpm_native_customers WHERE id=$1',[id]);await db.query("DELETE FROM rpm_shop_settings WHERE key='motolab-commercial-v1'").catch(()=>{})}await db.end()}
