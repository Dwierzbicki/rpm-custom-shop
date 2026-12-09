import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../app/lib/motolab-access.ts',import.meta.url),'utf8');
async function load(customer,enabled='1'){
 const code=source.replace("import {nativeCustomer} from './native-customer-db';","const nativeCustomer = "+customer+";").replace("process.env.CUSTOMER_ACCOUNTS_ENABLED",JSON.stringify(enabled));
 const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 return (await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))).resolveMotoLabAccess;
}
test('valid native session grants beta entitlement',async()=>{
 const resolve=await load("async token => token==='valid'?{id:'customer-1'}:null");
 for(const tool of ['power','cr','itb','hardware','tube','cam'])assert.deepEqual(await resolve('valid',tool),{allowed:true,customerId:'customer-1',plan:'beta'});
 assert.deepEqual(await resolve(undefined,'itb'),{allowed:false,reason:'authentication-required'});
 assert.deepEqual(await resolve('revoked','itb'),{allowed:false,reason:'authentication-required'});
});
test('disabled accounts and database failure fail closed',async()=>{
 const disabled=await load("async()=>{throw Error('must not call')}",'0');
 const failed=await load("async()=>{throw Error('database unavailable')}");
 for(const resolve of [disabled,failed])assert.deepEqual(await resolve('valid','itb'),{allowed:false,reason:'unavailable'});
});
