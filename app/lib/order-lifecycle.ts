/** Manual order operations. Never infer payment or customer acceptance from a fulfilment status. */
export const orderStatuses=['new','confirmed','processing','shipped','completed','cancelled'] as const;
export type OrderStatus=typeof orderStatuses[number];
export type PaymentState='pending'|'paid'|'refunded'|'unknown';
export type OrderEvent={at:string;action:string;from:string;to:string;note:string};
export type OrderLifecycle={revision:number;acceptedAt?:string;acceptanceNote?:string;leadTime?:string;carrier?:string;tracking?:string;history:OrderEvent[]};
export type WorkflowCustomer=Record<string,unknown>&{payment?:{method?:string;status?:string;[key:string]:unknown};shipping?:{method?:string};lifecycle?:OrderLifecycle};
export type WorkflowOrder={status:string;customer:WorkflowCustomer;total:number};
export const statusLabels:Record<string,string>={new:'Nowe zgłoszenie',confirmed:'Potwierdzone',processing:'W realizacji',shipped:'Wysłane',completed:'Zakończone',cancelled:'Anulowane'};
export const paymentLabels:Record<PaymentState,string>={pending:'Oczekuje na wpłatę',paid:'Opłacone',refunded:'Zwrócono płatność',unknown:'Nie ustalono'};
export function workflowState(customer:WorkflowCustomer):OrderLifecycle{
 const value=customer.lifecycle;
 return value&&Number.isSafeInteger(value.revision)&&Array.isArray(value.history)?value:{revision:0,history:[]};
}
export function paymentState(customer:WorkflowCustomer):PaymentState{
 const status=customer.payment?.status;
 return status==='pending'||status==='paid'||status==='refunded'?status:'unknown';
}
export function nextStatuses(order:WorkflowOrder):OrderStatus[]{
 const pay=paymentState(order.customer),pickup=order.customer.shipping?.method==='pickup';
 switch(order.status){
 case 'new':return [...(pay!=='refunded'?['confirmed' as const]:[]),...(pay!=='paid'?['cancelled' as const]:[])];
 case 'confirmed':return [...(pay==='paid'||pickup&&pay!=='refunded'?['processing' as const]:[]),...(pay!=='paid'?['cancelled' as const]:[])];
 case 'processing':return [...(pay==='paid'?(pickup?['completed' as const]:['shipped' as const]):[]),...(pay!=='paid'?['cancelled' as const]:[])];
 case 'shipped':return pay==='paid'?['completed']:[];
 default:return [];
 }
}
function text(value:unknown,max:number):string|null{
 return typeof value==='string'&&value.trim().length>0&&value.trim().length<=max?value.trim():null;
}
export function canRecordPayment(order:WorkflowOrder){return ['confirmed','processing','shipped'].includes(order.status)&&['pending','unknown'].includes(paymentState(order.customer))}
export function canRecordRefund(order:WorkflowOrder){return orderStatuses.includes(order.status as OrderStatus)&&paymentState(order.customer)==='paid'&&Number.isFinite(order.total)&&order.total>0}
export function exactFullAmount(value:unknown,total:number){return typeof value==='number'&&Number.isFinite(value)&&Number.isFinite(total)&&total>0&&value===Math.round(total*100)/100&&value>0}
export function applyOrderAction(order:WorkflowOrder,input:unknown,now:string):{ok:true;status:string;customer:WorkflowCustomer}|{ok:false;error:string;conflict?:boolean}{
 const fail=(error:string,conflict=false)=>({ok:false as const,error,conflict});
 if(!input||typeof input!=='object')return fail('Niepoprawna operacja.');
 const body=input as Record<string,unknown>,old=workflowState(order.customer),pay=paymentState(order.customer);
 if(body.revision!==old.revision||body.expectedStatus!==order.status)return fail('Zamówienie zostało zmienione. Odśwież dane.',true);
 const lifecycle:OrderLifecycle={...old,revision:old.revision+1,history:[...old.history]};
 let status=order.status,customer={...order.customer},event:OrderEvent;
 if(body.action==='status'){
  const target=body.target as OrderStatus;
  if(!nextStatuses(order).includes(target))return fail('Niedozwolona zmiana statusu. Sprawdź płatność i dostawę.');
  let note='';
  if(target==='confirmed'){
   const acceptance=text(body.note,1000),lead=text(body.leadTime,120);
   if(body.accepted!==true||!acceptance||!lead)return fail('Potwierdź akceptację warunków przez klienta, zapisz jej źródło i termin realizacji.');
   lifecycle.acceptedAt=now;lifecycle.acceptanceNote=acceptance;lifecycle.leadTime=lead;
   note='Akceptacja klienta: '+acceptance+' · Termin: '+lead;
  }else if(target==='shipped'){
   const carrier=text(body.carrier,120),tracking=text(body.tracking,160);
   if(!carrier||!tracking)return fail('Podaj przewoźnika i numer przesyłki.');
   lifecycle.carrier=carrier;lifecycle.tracking=tracking;note=carrier+' · '+tracking;
  }else if(target==='cancelled'){
   const reason=text(body.note,1000);if(!reason)return fail('Podaj przyczynę anulowania.');note=reason;
  }
  status=target;event={at:now,action:'status',from:order.status,to:status,note};
 }else if(body.action==='payment'){
  const target=body.target;
  const note=text(body.note,1000);
  if(!note||body.verified!==true)return fail('Potwierdź rzeczywistą operację i podaj odniesienie do wpłaty lub zwrotu.');
  if(target==='paid'){
   if(!canRecordPayment(order))return fail('Nie można oznaczyć tej płatności jako otrzymanej.');
   if(!exactFullAmount(body.amount,order.total))return fail('Kwota musi odpowiadać pełnej wartości zamówienia. Częściowe płatności nie są obsługiwane.');
  }else if(target==='refunded'){
   if(!canRecordRefund(order))return fail('Zwrot można odnotować wyłącznie dla opłaconego zamówienia.');
   if(!exactFullAmount(body.amount,order.total))return fail('Podaj rzeczywistą kwotę pełnego zwrotu. Częściowe zwroty nie są jeszcze obsługiwane.');
  }else return fail('Niepoprawny status płatności.');
  customer={...customer,payment:{...customer.payment,status:target}};
  event={at:now,action:'payment',from:pay,to:target,note:(target==='paid'?'Wpłata ':'Zwrot ')+order.total.toFixed(2)+' PLN · '+note};
 }else return fail('Nieznana operacja.');
 lifecycle.history.push(event);
 return {ok:true,status,customer:{...customer,lifecycle}};
}
