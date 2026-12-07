import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {getPaymentSettings} from '../../../lib/settings-db';
import {paymentState,workflowState,statusLabels} from '../../../lib/order-lifecycle';
import {paymentSettingsIssue} from '../../../lib/payment-settings';
import {orderMailPreview} from '../../../lib/order-email';
import type {OrderMailData} from '../../../lib/order-email';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const url=new URL(request.url);
  const id=url.searchParams.get('id')??'';
  const language=url.searchParams.get('language');
  if(!/^[1-9][0-9]{0,17}$/.test(id)||language!==null&&language!=='pl'&&language!=='en')return NextResponse.json({error:'Niepoprawne parametry'},{status:400});
  const result=await getDbPool().query<{id:string;customer:Record<string,unknown>;items:OrderMailData['items'];total:number;status:string}>('SELECT id::text,customer,items,total::float8 AS total,status FROM rpm_orders WHERE id=$1 LIMIT 1',[id]);
  const row=result.rows[0];
  if(!row)return NextResponse.json({error:'Nie znaleziono zamówienia'},{status:404});
  const c=row.customer;
  const shipping=c.shipping as {method?:string;cost?:number}|undefined;
  const payment=c.payment as {method?:string}|undefined;
  const shippingCost=Number(shipping?.cost??0);
  const method=payment?.method==='bank_transfer'?'bank_transfer':'pay_on_pickup';
  const settings=method==='bank_transfer'?await getPaymentSettings():null;
  const confirmed=['confirmed','processing','shipped','completed'].includes(row.status);
  const state=paymentState(c),life=workflowState(c);
  const paymentInstructions=row.status==='confirmed'&&state==='pending'&&method==='bank_transfer'&&settings?.bankTransferEnabled&&!paymentSettingsIssue(settings)?{recipient:settings.transferRecipient,account:settings.bankAccount,instructions:settings.transferInstructions,title:`RPM CUSTOM - Zamowienie #${id}`}:null;
  const order:OrderMailData={
   orderId:id,language:language??(c.language==='en'?'en':'pl'),
   customerName:String(c.name??''),customerEmail:String(c.email??''),
   items:row.items,subtotal:Math.round((row.total-shippingCost)*100)/100,shippingCost,total:row.total,
   shippingMethod:shipping?.method==='pickup'?'pickup':'courier',
   paymentMethod:method,paymentInstructions,requestOnly:!confirmed
  };
  const preview=orderMailPreview(order);
  if(row.status!=='new'&&(row.status!=='confirmed'||state!=='pending'||method==='bank_transfer'&&!paymentInstructions)){
   const en=order.language==='en';
   const escape=(v:string)=>v.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]??ch));
   const english:Record<string,string>={confirmed:'Confirmed',processing:'In progress',shipped:'Shipped',completed:'Completed',cancelled:'Cancelled'};
   const label=en?english[row.status]??row.status:statusLabels[row.status]??row.status;
   const paymentText=state==='paid'?(en?'Payment received.':'Wpłata została odnotowana.'):state==='refunded'?(en?'Full refund recorded.':'Odnotowano pełny zwrot.'):state==='pending'?(en?'Payment pending.':'Płatność oczekuje.'):''; 
   preview.subject='RPM Custom — #'+id+' · '+label;
   preview.text=[(en?'Hello ':'Dzień dobry ')+order.customerName+',', (en?'Order status: ':'Status zamówienia: ')+label,paymentText,life.leadTime&&(en?'Lead time: ':'Termin realizacji: ')+life.leadTime,life.tracking&&(en?'Shipment: ':'Przesyłka: ')+(life.carrier??'')+' · '+life.tracking,'RPM Custom'].filter(Boolean).join('\n');
   preview.html='<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>RPM CUSTOM</h2>'+preview.text.split('\n').map(line=>'<p>'+escape(line)+'</p>').join('')+'</div>';
  }
  return NextResponse.json({preview,mode:process.env.EMAIL_MODE??'mock',note:'Podgląd nie wysyła wiadomości. Dane przelewu pochodzą z aktualnych ustawień sklepu.'},{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  console.error('[order-email] admin preview error',error instanceof Error?error.name:'UnknownError');
  return NextResponse.json({error:'Nie udało się przygotować podglądu'},{status:500});
 }
}
