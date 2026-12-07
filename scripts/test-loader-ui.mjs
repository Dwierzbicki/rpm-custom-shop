import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const engine=process.env.RPM_UI_BROWSER??'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
  let release;const delay=new Promise(r=>{release=r});
  await page.route('**/api/catalog/fmic?**',async route=>{await delay;await route.fulfill({json:{items:[],total:0,page:1,size:24,path:['Układ paliwowy'],facets:[],includesManual:true}}).catch(()=>{})});
  try{
   await page.goto((process.env.RPM_BASE_URL??'http://127.0.0.1:3000')+'/sklep/uklad-paliwowy');
   const loader=page.locator('[data-rpm-loader="section"]').first();await loader.waitFor({timeout:15000});
   assert.equal(await loader.getAttribute('aria-busy'),'true');
   assert.equal(await loader.locator('.rpm-loader-track span').evaluate(e=>getComputedStyle(e).animationName),'none');
   assert.ok(await loader.evaluate(e=>e.getBoundingClientRect().right<=window.innerWidth+1));
   release();await loader.waitFor({state:'hidden',timeout:15000});
   console.log('PASS loader',engine,width);
  }finally{release();await page.close()}
  const fast=await browser.newPage({viewport:{width,height:800}});
  try{
   await fast.addInitScript(()=>{window.__rpmLoaderFlashes=0;new MutationObserver(()=>{if(document.querySelector('[data-rpm-loader]'))window.__rpmLoaderFlashes++}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-rpm-loader']})});
   await fast.route('**/api/catalog/fmic?**',route=>route.fulfill({json:{items:[],total:0,page:1,size:24,path:['Układ paliwowy'],facets:[],includesManual:true}}));
   await fast.goto((process.env.RPM_BASE_URL??'http://127.0.0.1:3000')+'/sklep/uklad-paliwowy');
   await fast.waitForTimeout(1000);
   assert.equal(await fast.evaluate(()=>window.__rpmLoaderFlashes),0,'fast catalog must not flash the branded loader');
  }finally{await fast.close()}
 }
}finally{await browser.close()}
