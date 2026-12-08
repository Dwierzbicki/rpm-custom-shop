import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(path,deps,env)=>{const exports={};new Function('exports','require','process',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]},{env});return exports};
const env={NODE_ENV:'production',SITE_LOCK_ENABLED:'1',SITE_LOCK_USERNAME:'fixture',SITE_LOCK_PASSWORD:'fixture-pass',ADMIN_SESSION_SECRET:'x'.repeat(40)};
const security=load('app/lib/native-auth-security.ts',{'node:crypto':crypto},env);
const gate=load('app/lib/site-lock.ts',{},env);
class NextResponse extends Response{cookies={set:()=>{this.headers.set('x-test-cookie','yes')}}}
const route=load('app/site-access/route.ts',{'../lib/native-auth-security':security,'../lib/public-rate-limit':{allowPublicRequest:async()=>true},'next/server':{NextResponse},'../lib/social-metadata':{socialOrigin:'https://rpmcustom.pl',socialFallback:'https://rpmcustom.pl/card.jpg',siteTitle:'Fixture',siteDescription:'Fixture'},'../lib/site-lock':gate},env);
const req=(body,type='application/x-www-form-urlencoded',extra={})=>new Request('https://rpmcustom.pl/site-access',{method:'POST',headers:{origin:'https://rpmcustom.pl','content-type':type,...extra},body});
test('site login rejects unsupported content types, oversized UTF-8 and duplicate fields without issuing cookie',async()=>{
 for(const [request,status] of [[req('{}','application/json'),415],[req('username='+ 'ą'.repeat(5000)),413],[req('username=fixture','application/x-www-form-urlencoded',{'content-length':'8193'}),413],[req('username=fixture&username=other&password=fixture-pass'),400]]){
  const res=await route.POST(request);assert.equal(res.status,status);assert.equal(res.headers.get('x-test-cookie'),null);assert.match(res.headers.get('cache-control'),/no-store/);
 }
});
test('site login preserves form compatibility and rejects normalized external redirects',async()=>{
 for(const [next,expected] of [['/sklep?q=turbo','/sklep?q=turbo'],['/a/..//example.invalid','/']]){
  const res=await route.POST(req(new URLSearchParams({username:'fixture',password:'fixture-pass',next})));
  assert.equal(res.status,303);assert.equal(res.headers.get('location'),expected);assert.equal(res.headers.get('x-test-cookie'),'yes');assert.match(res.headers.get('x-robots-tag'),/noindex/);
 }
 const rejected=await route.POST(req('username=fixture&password=fixture-pass','application/x-www-form-urlencoded',{origin:'https://example.invalid'}));assert.equal(rejected.status,403);assert.equal(rejected.headers.get('x-test-cookie'),null);
});
