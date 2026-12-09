// Public, credential-free HTTP smoke benchmark. Not a load test.
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {approvedOrigin,median} from './storefront-benchmark.mjs';

export const routes=[
 {name:'health',path:'/api/health',type:'json'},
 {name:'home',path:'/',type:'html'},
 {name:'catalog',path:'/sklep',type:'html'},
 {name:'cart',path:'/koszyk',type:'html'},
 {name:'catalog-api',path:'/api/catalog/fmic?category=%2Fsklep&page=1',type:'json'},
 {name:'suggest-api',path:'/api/catalog/fmic/suggest?q=E46',type:'json'}
];
export async function probe(origin,route,fetcher=fetch){
 origin=approvedOrigin(origin);
 if(!routes.some(r=>r.path===route.path&&r.name===route.name&&r.type===route.type))throw Error('Unapproved route');
 const started=performance.now();
 try{
  const response=await fetcher(new URL(route.path,origin),{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Accept:route.type==='json'?'application/json':'text/html'}});
  const headersMs=Math.round(performance.now()-started);
  let bytes=0,limited=false;
  const reader=response.body?.getReader();
  if(reader)try{
   for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2*1024*1024){limited=true;await reader.cancel();break}}
  }finally{reader.releaseLock()}
  const contentType=(response.headers.get('content-type')??'').split(';')[0].trim();
  let gate=false;
  const location=response.headers.get('location');
  if(location)try{const u=new URL(location,origin);gate=u.origin===origin&&u.pathname==='/site-access'}catch{}
  return {route:route.name,status:response.status,headersMs,totalMs:Math.round(performance.now()-started),decodedBytes:limited?null:bytes,limited,contentType,gate:gate||response.status===401||response.status===403};
 }catch{return {route:route.name,status:null,error:'network_or_timeout'};}
}
export function browserEligible(samples){
 return routes.every(route=>samples.some(s=>s.route===route.name)&&samples.filter(s=>s.route===route.name).every(s=>s.status===200&&!s.gate&&!s.limited&&s.contentType===(route.type==='json'?'application/json':'text/html')));
}
async function run(){
 const origin=approvedOrigin(process.env.RPM_BASE_URL??'https://rpmcustom.pl');
 const samples=[];
 // Three serial sweeps, no login, no cookies, no redirects and no parallel requests.
 for(let attempt=1;attempt<=3;attempt++)for(const route of routes){
  const sample={attempt,...await probe(origin,route)};samples.push(sample);console.log(JSON.stringify(sample));
  await new Promise(resolve=>setTimeout(resolve,300));
 }
 const summary=routes.map(route=>{
  const rows=samples.filter(s=>s.route===route.name);
  return {route:route.name,statuses:rows.map(r=>r.status),medianHeadersMs:median(rows.map(r=>r.headersMs)),medianTotalMs:median(rows.map(r=>r.totalMs)),gate:rows.some(r=>r.gate)};
 });
 const report={origin,createdAt:new Date().toISOString(),method:'18 serial public GETs; no credentials; redirects not followed; header latency and full response time from runner, not browser TTFB; gated responses are not storefront measurements',browserEligible:browserEligible(samples),samples,summary};
 if(process.env.RPM_HTTP_PROBE_OUTPUT)await writeFile(process.env.RPM_HTTP_PROBE_OUTPUT,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({type:'summary',...report,samples:undefined}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run().catch(()=>{console.error('Public HTTP probe failed');process.exitCode=1});
