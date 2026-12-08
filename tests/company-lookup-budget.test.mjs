import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {normalizeNip,validNip} from '../app/company-utils.mjs';
function fixture({quota=true,down=false,hold=false}={}){
 const calls=[];let release;
 const wait=new Promise(resolve=>{release=resolve});
 const fetch=async()=>{calls.push('VAT');if(hold)await wait;return Response.json({result:{subject:{name:'Fixture',workingAddress:'Fixture 1',statusVat:'Czynny'}}})};
 const deps={'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../company-utils.mjs':{normalizeNip,validNip},'../../lib/public-rate-limit':{allowPublicRequest:async(_req,...args)=>{calls.push(args);if(down)throw Error('db unavailable');return quota}},'../../lib/gus-regon':{lookupGus:async()=>{calls.push('GUS');return null}}};
 const exports={};
 new Function('exports','require','fetch',ts.transpileModule(readFileSync(new URL('../app/api/company/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},fetch);
 return {get:nip=>exports.GET(new Request('https://rpmcustom.pl/api/company?nip='+encodeURIComponent(nip))),raw:q=>exports.GET(new Request('https://rpmcustom.pl/api/company?'+q)),calls,release};
}
const nip='5260250274';
test('company lookup validates input before external or DB calls',async()=>{
 const f=fixture();
 for(const r of [await f.get('123'),await f.get(' '.repeat(41)+nip),await f.raw('nip='+nip+'&nip='+nip),await f.raw('')])assert.equal(r.status,400);
 assert.deepEqual(f.calls,[]);
});
test('company lookup fails closed when quota or its DB is unavailable',async()=>{
 for(const [options,status] of [[{quota:false},429],[{down:true},503]]){
  const f=fixture(options),r=await f.get(nip);
  assert.equal(r.status,status);assert.match(r.headers.get('cache-control'),/no-store/);
  assert.ok(r.headers.get('retry-after'));assert.deepEqual(f.calls,[['company-lookup',10,3600]]);
 }
});
test('only three uncached lookups can run, capacity recovers, cache hits skip upstream',async()=>{
 const f=fixture({hold:true});
 const running=[f.get(nip),f.get(nip),f.get(nip)];
 try{const busy=await f.get(nip);assert.equal(busy.status,503);assert.equal(busy.headers.get('retry-after'),'5');}
 finally{f.release();await Promise.all(running)}
 assert.deepEqual((await Promise.all(running)).map(r=>r.status),[200,200,200]);
 const count=f.calls.length;assert.equal((await f.get(nip)).status,200);assert.equal(f.calls.length,count);
 // An additional valid, uncached NIP must be accepted after release.
 const next=Array.from({length:10},(_,i)=>'123456788'+i).find(validNip);
 assert.ok(next);assert.equal((await f.get(next)).status,200);
});
