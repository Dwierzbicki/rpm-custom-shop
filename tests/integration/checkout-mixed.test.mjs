import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

if(!/^postgres(?:ql)?:\/\/rpm_test:test_password@(?:localhost|127\.0\.0\.1):5432\/rpm_test$/.test(process.env.DATABASE_URL??'')){
 throw new Error('Mixed checkout needs the disposable local rpm_test PostgreSQL database');
}
const require=createRequire(import.meta.url);
require.extensions['.ts']=(module,filename)=>{
 const js=ts.transpileModule(readFileSync(filename,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
 }).outputText;
 module._compile(js,filename);
};
const {POST}=require('../../app/api/orders/route.ts');
const {POST:notifyAutopay}=require('../../app/api/payments/autopay/itn/route.ts');
const {autopayHash,getAutopaySandbox,verifyAutopayReturn}=require('../../app/lib/autopay.ts');
const {getAutopayOrder}=require('../../app/lib/autopay-orders.ts');
const {getDbPool}=require('../../app/lib/db.ts');
const {setupFmicCatalog}=require('../../app/lib/fmic-catalog-db.ts');
const {saveCatalog}=require('../../app/lib/catalog-db.ts');
const {planProcurement}=require('../../app/lib/procurement-plan.ts');
const {Client}=require('pg');

test('mixed checkout prices an exact SKU, stores both sources and replays one receipt',async()=>{
 process.env.SITE_LOCK_ENABLED='1';
 process.env.EMAIL_MODE='mock';
 const schema='checkout_test_'+randomUUID().replaceAll('-','');
 const admin=new Client({connectionString:process.env.DATABASE_URL});
 await admin.connect();
 await admin.query('CREATE SCHEMA '+schema);
 process.env.PGOPTIONS='-c search_path='+schema;
 const pool=getDbPool();
 const productId=32032,productSku='QA-RPM-32032',fmicSku='QA-FMIC-'+randomUUID();
 const lines=[{productId,qty:1},{fmicSku,qty:2,expectedUnitPrice:79.99}];
 const customer={name:'Local Fixture',email:'order@example.test',address:'Testowa 1',city:'Warszawa',postalCode:'00-000'};
 const request=(items=lines,key=randomUUID(),paymentMethod='pay_on_pickup')=>new Request('http://127.0.0.1/api/orders',{
  method:'POST',
  headers:{'Content-Type':'application/json','Idempotency-Key':key},
  body:JSON.stringify({customer,lines:items,shippingMethod:'pickup',paymentMethod}),
 });
 const key=randomUUID();
 try{
  await setupFmicCatalog();
  await saveCatalog({id:productId,sku:productSku,name:'QA RPM',price:100,stockStatus:'available',visible:true,optionGroups:[]});
  await pool.query("INSERT INTO rpm_fmic_catalog(sku,name,source_price,proposed_gross,available,source_category,target_category,mapping_status,data) VALUES ($1,'QA FMIC',85,79.99,true,'Test',ARRAY['Test'],'manual','{}')",[fmicSku]);
  process.env.FMIC_CHECKOUT_ENABLED='0';
  assert.equal((await POST(request())).status,503);
  process.env.FMIC_CHECKOUT_ENABLED='1';
  const unavailable=async()=>{const r=await POST(request());assert.equal(r.status,409);assert.equal((await r.json()).sku,fmicSku)};
  await pool.query('UPDATE rpm_fmic_catalog SET available=false WHERE sku=$1',[fmicSku]);
  await unavailable();
  await pool.query('UPDATE rpm_fmic_catalog SET available=true WHERE sku=$1',[fmicSku]);
  const stale=await POST(request([lines[0],{...lines[1],expectedUnitPrice:70}]));
  assert.equal(stale.status,409);
  assert.equal((await stale.json()).code,'CATALOG_CHANGED');
  assert.equal((await POST(request([...lines,lines[1]]))).status,400);
  const responses=await Promise.all([POST(request(lines,key)),POST(request(lines,key))]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,201]);
  const [a,b]=await Promise.all(responses.map(r=>r.json()));
  assert.deepEqual(a,b);
  assert.equal(a.total,259.98);
  assert.equal(a.items[0].sku,productSku);
  assert.equal(a.items[1].fmicSku,fmicSku);
  const persisted=await pool.query('SELECT o.items FROM rpm_orders o JOIN rpm_order_requests r ON r.order_id=o.id WHERE r.request_key=$1',[key]);
  assert.equal(persisted.rowCount,1);
  assert.deepEqual(persisted.rows[0].items,a.items);
  const plan=planProcurement({id:a.orderId,status:'confirmed',total:a.total,items:a.items},[],15);
  assert.equal(plan.lines[1].supplierSku,fmicSku);
  assert.equal(plan.lines[1].purchaseNet,null);
  assert.equal(plan.canDraft,false);
  await pool.query('UPDATE rpm_fmic_catalog SET available=false WHERE sku=$1',[fmicSku]);
  const replay=await POST(request(lines,key));
  assert.equal(replay.status,200);
  assert.deepEqual(await replay.json(),a);

  // Autopay technical documentation, example "Rozpoczęcie transakcji".
  assert.equal(autopayHash({serviceId:'2',key:'2test2',hash:'sha256'},['2','100','1.50']),
   '2ab52e6918c6ad3b69a8228a2ab815f11ad58533eeed963dd990df8d8c3709d1');
  // Sandbox protocol only: no traffic is sent to the payment provider.
  await pool.query('UPDATE rpm_fmic_catalog SET available=true WHERE sku=$1',[fmicSku]);
  const onlineKey=randomUUID();
  assert.equal((await POST(request(lines,onlineKey,'autopay'))).status,400);
  process.env.AUTOPAY_SANDBOX_ENABLED='1';
  process.env.AUTOPAY_SANDBOX_SERVICE_ID='12345';
  process.env.AUTOPAY_SANDBOX_KEY='fixture-only-key';
  const config=getAutopaySandbox();
  assert.ok(config);
  const online=await POST(request(lines,onlineKey,'autopay'));
  assert.equal(online.status,201);
  const receipt=await online.json();
  const {OrderID:reference,Amount:amount}=receipt.autopayForm.fields;
  assert.equal(receipt.autopayForm.action,'https://testpay.autopay.eu/payment');
  assert.equal(amount,'259.98');
  assert.equal((await getAutopayOrder(reference)).status,'pending');

  const notify=(status,notificationAmount=amount,validSignature=true,remoteId='QA12345')=>{
   const date='20261206143000';
   const hash=validSignature?autopayHash(config,[config.serviceId,reference,remoteId,notificationAmount,'PLN','1',date,status]):'0'.repeat(64);
   const xml='<transactionList><serviceID>'+config.serviceId+'</serviceID><transactions><transaction>'+
    '<orderID>'+reference+'</orderID><remoteID>'+remoteId+'</remoteID><amount>'+notificationAmount+
    '</amount><currency>PLN</currency><gatewayID>1</gatewayID><paymentDate>'+date+'</paymentDate><paymentStatus>'+
    status+'</paymentStatus></transaction></transactions><hash>'+hash+'</hash></transactionList>';
   return notifyAutopay(new Request('http://127.0.0.1/api/payments/autopay/itn',{
    method:'POST',body:new URLSearchParams({transactions:Buffer.from(xml).toString('base64')})
   }));
  };
  assert.equal((await notify('SUCCESS',amount,false)).status,400);
  assert.match(await (await notify('SUCCESS','299.99')).text(),/<confirmation>NOTCONFIRMED<\/confirmation>/);
  assert.equal((await getAutopayOrder(reference)).status,'pending');
  assert.equal((await notify('FAILURE')).status,200);
  assert.equal((await getAutopayOrder(reference)).status,'failed');
  const ack=await Promise.all([notify('SUCCESS'),notify('SUCCESS')]);
  for(const response of ack)assert.match(await response.text(),/<confirmation>CONFIRMED<\/confirmation>/);
  assert.match(await (await notify('SUCCESS',amount,true,'OTHER12')).text(),/<confirmation>NOTCONFIRMED<\/confirmation>/);
  assert.equal((await notify('PENDING')).status,200);
  assert.equal((await getAutopayOrder(reference)).status,'paid');
  const paidReplay=await (await POST(request(lines,onlineKey,'autopay'))).json();
  assert.equal(paidReplay.payment.status,'paid');
  assert.equal(paidReplay.autopayForm,null);
  assert.equal(verifyAutopayReturn(config,config.serviceId,reference,autopayHash(config,[config.serviceId,reference])),true);
 }finally{
  await pool.end();
  await admin.query('DROP SCHEMA '+schema+' CASCADE');
  await admin.end();
 }
});
