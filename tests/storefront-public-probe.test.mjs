import test from 'node:test';
import assert from 'node:assert/strict';
import {probe,routes,browserEligible} from '../scripts/storefront-public-probe.mjs';
test('public probe uses only explicit GET routes, never follows login redirects or sends credentials',async()=>{
 const sample=await probe('https://rpmcustom.pl',routes[2],async(url,options)=>{
  assert.equal(url.href,'https://rpmcustom.pl/sklep');assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(options.credentials,'omit');assert.ok(options.signal);assert.equal(options.headers.Cookie,undefined);
  return new Response('',{status:307,headers:{Location:'/site-access?next=%2Fsklep'}});
 });
 assert.equal(sample.status,307);assert.equal(sample.gate,true);assert.ok(Number.isFinite(sample.headersMs));assert.equal(browserEligible([sample]),false);
 await assert.rejects(probe('https://rpmcustom.pl',{name:'admin',path:'/admin',type:'html'},()=>assert.fail()));
});
test('public probe reports network failures and caps response bodies',async()=>{
 const failed=await probe('https://rpmcustom.pl',routes[0],()=>{throw Error('fixture')});
 assert.equal(failed.status,null);assert.equal(failed.error,'network_or_timeout');
 const large=await probe('https://rpmcustom.pl',routes[1],async()=>new Response(new Uint8Array(2*1024*1024+1)));
 assert.equal(large.limited,true);assert.equal(large.decodedBytes,null);
});
test('browser eligibility excludes gates, errors, incomplete data and nonmatching content type',()=>{
 const rows=routes.map(r=>({route:r.name,status:200,gate:false,limited:false,contentType:r.type==='json'?'application/json':'text/html'}));
 assert.equal(browserEligible(rows),true);
 assert.equal(browserEligible(rows.slice(1)),false);
 for(const patch of [{status:401,gate:true},{status:503},{limited:true},{contentType:'text/plain'}])assert.equal(browserEligible([...rows,{...rows[2],...patch}]),false);
});
