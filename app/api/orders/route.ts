import {shopSalesAllowed} from '../../lib/shop-availability-db';
import {closedShopApi} from '../../lib/shop-closed-page';
import {enqueueCustomerNotification} from '../../lib/customer-notifications';
import {accountFromRequest,customerSessionToken,ensureDashboard,lockCustomerMutation} from '../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin,normalizeEmail} from '../../lib/native-auth-security';
import {allowPublicRequest} from '../../lib/public-rate-limit';
import {initialOrderNotices} from '../../lib/order-email';
import {ensureOrderNotifications,enqueueOrderNotice,dispatchOrderNotice} from '../../lib/order-notifications';
import {availablePaymentMethods,PaymentMethod,publicPaymentSettings} from '../../lib/payment-settings';
import {getShippingSettings,getPaymentSettings} from '../../lib/settings-db';
import {isShippingMethod,shippingQuote} from '../../lib/shipping';
import {NextResponse,after} from 'next/server';
import {getDbPool} from '../../lib/db';
import {getCatalog} from '../../lib/catalog-db';
import {verifyManualLine,checkoutMatches,type VerifiedManualLine} from '../../lib/manual-cart-review';
import {isValidIdempotencyKey,orderRequestHash} from '../../lib/order-idempotency';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type IncomingLine={productId:number;qty:number;options?:Record<string,string>};
function validText(value:unknown,max:number){return typeof value==='string'&&value.trim().length>0&&value.trim().length<=max;}
let schemaSetup:Promise<void>|undefined;
async function ensureOrderSchema(){
 schemaSetup??=(async()=>{
  await getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_orders (id BIGSERIAL PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  // Claims are inserted and finalized in the SAME transaction as the order.
  await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_order_requests (
   request_key UUID PRIMARY KEY,
   request_hash TEXT NOT NULL,
   order_id BIGINT REFERENCES rpm_orders(id),
   response JSONB,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
 })();
 try{await schemaSetup;}catch(error){schemaSetup=undefined;throw error}
}
type StoredOrderRequest={request_hash:string;response:Record<string,unknown>};
function replayOrder(row:StoredOrderRequest,hash:string){
 if(row.request_hash!==hash)return NextResponse.json({error:'Ten identyfikator żądania został już wykorzystany dla innego zamówienia'},{status:409});
 if(!row.response)return NextResponse.json({error:'Zamówienie jest chwilowo przetwarzane'},{status:409});
 return NextResponse.json(row.response,{status:200,headers:{'Cache-Control':'no-store'}});
}
const sessionChanged=()=>NextResponse.json({error:'Sesja My RPM wygasła lub zmieniło się konto. Zaloguj się ponownie lub odśwież formularz przed wysłaniem jako gość. Koszyk pozostaje zapisany.',code:'SESSION_CHANGED'},{status:401,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 if(!await shopSalesAllowed())return closedShopApi();
 try{
  if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Wymagany JSON'},{status:415});
  const raw=await boundedAuthBody(request,64000);if(raw===null)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413});
  let body;try{body=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400})}
  const keyHeader=request.headers.get('Idempotency-Key');
  if(!isValidIdempotencyKey(keyHeader))return NextResponse.json({error:'Niepoprawny identyfikator żądania'},{status:400});
  const requestKey=keyHeader;
  const customer=body?.customer;
  const language=body?.language==='en'?'en':'pl';
  if(!customer||!validText(customer.name,120)||!validText(customer.email,200)||!normalizeEmail(customer.email)||!validText(customer.city,120)||!validText(customer.postalCode,20)||!validText(customer.address,240))return NextResponse.json({error:'Sprawdź dane kontaktowe'},{status:400});
  const type=customer.type==='company'?'company':'private';
  if(customer.type!==undefined&&customer.type!=='company'&&customer.type!=='private')return NextResponse.json({error:'Niepoprawny typ klienta'},{status:400});
  if(customer.phone!==undefined&&(typeof customer.phone!=='string'||customer.phone.length>30||!/^\+[1-9][0-9]{0,3} [0-9 ()-]{6,24}$/.test(customer.phone.trim())))return NextResponse.json({error:'Niepoprawny telefon'},{status:400});
  if(type==='company'&&(!validText(customer.company,160)||typeof customer.nip!=='string'||!/^[0-9]{10}$/.test(customer.nip)))return NextResponse.json({error:'Podaj nazwę firmy i 10-cyfrowy NIP'},{status:400});
  if(customer.notes!==undefined&&(typeof customer.notes!=='string'||customer.notes.length>1000))return NextResponse.json({error:'Uwagi są zbyt długie'},{status:400});
  const shippingMethod=body?.shippingMethod??'courier';
  if(!isShippingMethod(shippingMethod))return NextResponse.json({error:'Wybierz poprawny sposób dostawy'},{status:400});
  const paymentMethod=body?.paymentMethod as PaymentMethod;
  const lines=body?.lines as IncomingLine[];
  if(!Array.isArray(lines)||lines.length<1||lines.length>30)return NextResponse.json({error:'Niepoprawny koszyk'},{status:400});
  const token=customerSessionToken(request),account=await accountFromRequest(request);
  const expectedEmail=body.expectedAccountEmail;
  if(expectedEmail!==undefined&&!normalizeEmail(expectedEmail))return NextResponse.json({error:'Niepoprawna identyfikacja sesji.'},{status:400});
  if((token!==undefined&&!account)||(expectedEmail!==undefined&&(!account||normalizeEmail(account.email)!==normalizeEmail(expectedEmail))))return sessionChanged();
  const requestHash=orderRequestHash({customer,language,shippingMethod,paymentMethod,lines,expected:body.expected,...(account?{accountId:account.id}:{})});
  {
   await ensureOrderSchema();
   const existing=await getDbPool().query<StoredOrderRequest>('SELECT request_hash,response FROM rpm_order_requests WHERE request_key=$1',[requestKey]);
   if(existing.rows[0]){
    if(account){const client=await getDbPool().connect();try{await client.query('BEGIN');if(!await lockCustomerMutation(client,account.id,token)){await client.query('ROLLBACK');return sessionChanged()}const response=replayOrder(existing.rows[0],requestHash);await client.query('COMMIT');return response}catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}}
    return replayOrder(existing.rows[0],requestHash);
   }
  }
  // Existing matching receipts remain replayable; only creation requires explicit confirmation.
  if(body.requestConfirmed!==true)return NextResponse.json({error:'Potwierdź dane i prośbę o kontakt przed wysłaniem zgłoszenia.'},{status:400,headers:{'Cache-Control':'private, no-store'}});
  if(!await allowPublicRequest(request,'order',12,600))return NextResponse.json({error:'Za dużo zgłoszeń. Spróbuj ponownie później.'},{status:429,headers:{'Retry-After':'600'}});
  const payments=publicPaymentSettings(await getPaymentSettings());
  if(!availablePaymentMethods(payments,shippingMethod).includes(paymentMethod))return NextResponse.json({error:'Wybierz dostępną metodę płatności'},{status:400});
  const catalog=await getCatalog();
  const items:VerifiedManualLine[]=[];
  for(const line of lines){
   const checked=verifyManualLine(line,catalog);
   if(!checked.ok)return NextResponse.json({error:checked.error,code:checked.code},{status:checked.code==='INVALID'?400:409});
   items.push(checked.item);
  }
  const total=Math.round(items.reduce((sum,item)=>sum+item.unitPrice*item.qty,0)*100)/100;
  const shippingSettings=await getShippingSettings();
  if(shippingMethod==='pickup'&&!shippingSettings.pickupEnabled||shippingMethod==='courier'&&!shippingSettings.courierEnabled)return NextResponse.json({error:'Wybrany sposób dostawy jest niedostępny'},{status:400});
  const shipping=shippingQuote(shippingMethod,total,shippingSettings);
  const grandTotal=Math.round((total+shipping.cost)*100)/100;
  if(!Number.isFinite(grandTotal)||grandTotal<=0||grandTotal>9999999999.99)return NextResponse.json({error:'Wartość zgłoszenia poza dopuszczalnym zakresem.'},{status:400});
  if(!checkoutMatches(body.expected,items,shipping.cost,grandTotal))return NextResponse.json({error:'Cena produktów lub dostawy uległa zmianie. Sprawdź aktualne podsumowanie przed ponownym wysłaniem.',code:'PRICE_CHANGED'},{status:409,headers:{'Cache-Control':'no-store'}});
  await ensureOrderSchema();
  if(account)await ensureDashboard();
  await ensureOrderNotifications();
  const customerData={...(account?{accountId:account.id}:{}),requestConfirmedAt:new Date().toISOString(),language,type,name:customer.name.trim(),email:customer.email.trim(),phone:customer.phone?.trim()??'',company:type==='company'?customer.company.trim():'',nip:type==='company'?customer.nip.trim():'',city:customer.city.trim(),postalCode:customer.postalCode.trim(),address:customer.address.trim(),notes:customer.notes?.trim()??'',shipping,payment:{method:paymentMethod,status:'pending'}};
  const params=[JSON.stringify(customerData),JSON.stringify(items),grandTotal];
  const makeReceipt=(id:string)=>({
   orderId:id,total:grandTotal,subtotal:total,shipping,items,
   payment:{method:paymentMethod,status:'pending' as const},
   requestOnly:true as const,
   // A newly submitted request is not yet a binding order. Do not request money before confirmation.
   paymentInstructions:null,
   status:'new' as const,
  });
  let orderId:string;
  let receipt:ReturnType<typeof makeReceipt>;
  const queued:string[]=[];
  {
   const client=await getDbPool().connect();
   try{
    await client.query('BEGIN');
    if(account&&!await lockCustomerMutation(client,account.id,token)){await client.query('ROLLBACK');return sessionChanged()}
    // Unique index serializes concurrent requests with the same key.
    const claim=await client.query('INSERT INTO rpm_order_requests(request_key,request_hash) VALUES($1,$2) ON CONFLICT(request_key) DO NOTHING RETURNING request_key',[requestKey,requestHash]);
    if(!claim.rowCount){
     const existing=await client.query<StoredOrderRequest>('SELECT request_hash,response FROM rpm_order_requests WHERE request_key=$1',[requestKey]);
     if(!existing.rows[0])throw new Error('Idempotency claim missing');
     const response=replayOrder(existing.rows[0],requestHash);await client.query('COMMIT');return response;
    }
    const inserted=await client.query<{id:string}>('INSERT INTO rpm_orders(customer,items,total) VALUES($1::jsonb,$2::jsonb,$3) RETURNING id',params);
    orderId=inserted.rows[0].id;
    receipt=makeReceipt(orderId);
    if(account)await enqueueCustomerNotification(client,account.id,orderId,0,'new');
    const mode=process.env.EMAIL_MODE??'mock';
    for(const entry of initialOrderNotices({orderId,language,customerName:customerData.name,customerEmail:customerData.email,items,subtotal:total,shippingCost:shipping.cost,total:grandTotal,shippingMethod,paymentMethod,requestOnly:true,paymentInstructions:null},mode)){
     const id=await enqueueOrderNotice(client,entry.notice,entry.revision);if(id)queued.push(id);
    }
    await client.query('UPDATE rpm_order_requests SET order_id=$2,response=$3::jsonb WHERE request_key=$1',[requestKey,orderId,JSON.stringify(receipt)]);
    await client.query('COMMIT');
   }catch(error){
    await client.query('ROLLBACK').catch(()=>{});
    throw error;
   }finally{client.release()}
  }
  // The committed outbox remains recoverable if scheduling or delivery fails.
  if(queued.length)try{after(async()=>{for(const id of queued){try{await dispatchOrderNotice(id)}catch{console.warn('[order-notification] initial dispatch failed',{id})}}})}catch{console.warn('[order-notification] initial scheduling failed',{orderId})}
  return NextResponse.json(receipt,{status:201,headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Nie udało się zapisać zgłoszenia. Spróbuj ponownie.'},{status:500});}
}
