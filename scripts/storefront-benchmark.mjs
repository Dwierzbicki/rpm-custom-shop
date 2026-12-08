import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';

export const scenarios=[
 {name:'home',path:'/',ready:'#rpm-home-title'},
 {name:'catalog',path:'/sklep',ready:'.fplp-grid'},
 {name:'search',path:'/sklep?q=E46',ready:'.fplp-grid'},
 {name:'cart',path:'/koszyk',ready:'.rpm-cart-page'}
];
export const profiles=[
 {name:'mobile',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2},
 {name:'desktop',viewport:{width:1440,height:900},isMobile:false,hasTouch:false,deviceScaleFactor:1}
];
export function approvedOrigin(value){
 const url=new URL(value);
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Use an origin without credentials or path');
 if(!['https://rpmcustom.pl','https://www.rpmcustom.pl','https://rpm-custom-shop.onrender.com'].includes(url.origin)
  &&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw Error('Unapproved benchmark origin');
 return url.origin;
}
export function clsSessionMax(entries){
 let max=0,total=0,start=null,last=null;
 for(const entry of [...entries].sort((a,b)=>a.startTime-b.startTime)){
  if(entry.hadRecentInput||!Number.isFinite(entry.value)||entry.value<0||!Number.isFinite(entry.startTime))continue;
  if(start===null||entry.startTime-last>=1000||entry.startTime-start>=5000){start=entry.startTime;total=0}
  total+=entry.value;last=entry.startTime;max=Math.max(max,total);
 }
 return max;
}
export function resourceTotals(entries,origin){
 const totals={js:{requests:0,transferBytes:0,decodedBytes:0},css:{requests:0,transferBytes:0,decodedBytes:0},image:{requests:0,transferBytes:0,decodedBytes:0}};
 for(const entry of entries){
  let url;try{url=new URL(entry.name)}catch{continue}
  if(url.origin!==origin)continue;
  const kind=entry.initiatorType==='img'||/\.(webp|png|jpe?g|avif|gif|svg)$/i.test(url.pathname)?'image':/\.css$/i.test(url.pathname)?'css':/\.m?js$/i.test(url.pathname)?'js':null;
  if(!kind)continue;
  const t=totals[kind];t.requests++;
  t.transferBytes+=Math.max(0,entry.transferSize||0);
  t.decodedBytes+=Math.max(0,entry.decodedBodySize||0);
 }
 return totals;
}
export function median(values){
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!sorted.length)return null;
 const i=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
}
async function run(){
 const origin=approvedOrigin(process.env.RPM_BASE_URL??'http://127.0.0.1:3000');
 const repeat=Number(process.env.RPM_BENCH_REPEATS??3);
 assert.ok(Number.isInteger(repeat)&&repeat>=1&&repeat<=5,'Repeat must be 1–5');
 const {chromium}=await import('playwright');
 const browser=await chromium.launch();
 const samples=[];
 try{
  for(const profile of profiles)for(const scenario of scenarios)for(let attempt=1;attempt<=repeat;attempt++){
   const {name,...settings}=profile;
   const context=await browser.newContext({...settings,serviceWorkers:'block',...(process.env.RPM_STORAGE_STATE?{storageState:process.env.RPM_STORAGE_STATE}:{})});
   try{
    // Do not submit orders, log in, trigger mail or mutate data.
    await context.route('**/*',route=>['GET','HEAD','OPTIONS'].includes(route.request().method())?route.continue():route.abort());
    await context.addInitScript(()=>{
     performance.setResourceTimingBufferSize(3000);
     const data={lcp:null,shifts:[],supported:PerformanceObserver.supportedEntryTypes??[]};
     window.__rpmBenchmark=data;
     for(const type of ['largest-contentful-paint','layout-shift']){
      if(!data.supported.includes(type))continue;
      new PerformanceObserver(list=>{
       for(const entry of list.getEntries()){
        if(type==='largest-contentful-paint')data.lcp=entry.startTime;
        else data.shifts.push({startTime:entry.startTime,value:entry.value,hadRecentInput:entry.hadRecentInput});
       }
      }).observe({type,buffered:true});
     }
    });
    const page=await context.newPage();
    const response=await page.goto(origin+scenario.path,{waitUntil:'load',timeout:45000});
    assert.ok(response?.ok(),scenario.name+' HTTP failure');
    assert.equal(new URL(page.url()).origin,origin,'Unexpected origin');
    const target=new URL(scenario.path,origin),actual=new URL(page.url());
    assert.equal(actual.pathname+actual.search,target.pathname+target.search,'Unexpected redirect (site gate requires authorized storage state)');
    await page.locator(scenario.ready).first().waitFor({timeout:15000});
    const readyMs=await page.evaluate(()=>performance.now());
    await page.waitForTimeout(2000); // Fixed observation window; not a field metric.
    const raw=await page.evaluate(()=>{
     const nav=performance.getEntriesByType('navigation')[0];
     const data=window.__rpmBenchmark;
     return {ttfb:nav?.responseStart??null,domContentLoaded:nav?.domContentLoadedEventEnd??null,load:nav?.loadEventEnd??null,lcp:data.lcp,shifts:data.shifts,clsSupported:data.supported.includes('layout-shift'),resources:performance.getEntriesByType('resource').map(e=>({name:e.name,initiatorType:e.initiatorType,transferSize:e.transferSize,decodedBodySize:e.decodedBodySize}))};
    });
    const sample={profile:name,scenario:scenario.name,attempt,readyMs,ttfbMs:raw.ttfb,dclMs:raw.domContentLoaded,loadMs:raw.load,lcpMs:raw.lcp,cls:raw.clsSupported?clsSessionMax(raw.shifts):null,resources:resourceTotals(raw.resources,origin)};
    samples.push(sample);console.log(JSON.stringify(sample));
   }finally{await context.close()}
  }
 }finally{await browser.close()}
 const summary=profiles.flatMap(p=>scenarios.map(s=>{
  const rows=samples.filter(r=>r.profile===p.name&&r.scenario===s.name);
  return {profile:p.name,scenario:s.name,samples:rows.length,...Object.fromEntries(['readyMs','ttfbMs','dclMs','loadMs','lcpMs','cls'].map(k=>[k,median(rows.map(r=>r[k]))])),jsTransferBytes:median(rows.map(r=>r.resources.js.transferBytes)),cssTransferBytes:median(rows.map(r=>r.resources.css.transferBytes)),imageTransferBytes:median(rows.map(r=>r.resources.image.transferBytes))};
 }));
 const report={origin,createdAt:new Date().toISOString(),commit:process.env.RPM_BENCH_COMMIT??null,method:'Chromium fresh browser context; no network or CPU throttling; catalog/search wait for rendered result grid; fixed 2s observation after load and readiness; same-origin resources only; no INP',samples,summary};
 if(process.env.RPM_BENCH_OUTPUT)await writeFile(process.env.RPM_BENCH_OUTPUT,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({type:'summary',...report, samples:undefined}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(e=>{console.error('Benchmark failed:',e.message);process.exitCode=1});
