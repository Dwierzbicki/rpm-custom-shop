export type PaymentMethod='bank_transfer'|'pay_on_pickup';
export type PaymentSettings={bankTransferEnabled:boolean;payOnPickupEnabled:boolean;bankAccount:string;transferRecipient:string;transferInstructions:string};
export const DEFAULT_PAYMENT_SETTINGS:PaymentSettings={bankTransferEnabled:false,payOnPickupEnabled:true,bankAccount:'',transferRecipient:'',transferInstructions:''};
export function validPaymentSettings(value:unknown):value is PaymentSettings{
 if(!value||typeof value!=='object')return false;
 const v=value as Record<string,unknown>;
 return typeof v.bankTransferEnabled==='boolean'&&typeof v.payOnPickupEnabled==='boolean'&&typeof v.bankAccount==='string'&&v.bankAccount.length<=64&&typeof v.transferRecipient==='string'&&v.transferRecipient.length<=160&&typeof v.transferInstructions==='string'&&v.transferInstructions.length<=500&&(!v.bankTransferEnabled||Boolean(v.bankAccount.trim()&&v.transferRecipient.trim()));
}
export function availablePaymentMethods(settings:PaymentSettings,shippingMethod:'courier'|'pickup'):PaymentMethod[]{
 const methods:PaymentMethod[]=[];
 if(settings.bankTransferEnabled)methods.push('bank_transfer');
 if(shippingMethod==='pickup'&&settings.payOnPickupEnabled)methods.push('pay_on_pickup');
 return methods;
}

// Polish NRB/IBAN: format and ISO 13616 checksum. No ownership claim.
export function validPolishAccount(value:string):boolean{
 const compact=value.replace(/\s/g,'').toUpperCase();
 const iban=compact.startsWith('PL')?compact:'PL'+compact;
 if(!/^PL[0-9]{26}$/.test(iban))return false;
 const digits=iban.slice(4)+'2521'+iban.slice(2,4);
 let remainder=0;for(const digit of digits)remainder=(remainder*10+Number(digit))%97;
 return remainder===1;
}
export function paymentSettingsIssue(value:PaymentSettings):string{
 if(!value.bankTransferEnabled)return '';
 if(!validPolishAccount(value.bankAccount))return 'Wpisz poprawny polski NRB (26 cyfr) lub IBAN PL z prawidłową sumą kontrolną.';
 if(!value.transferRecipient.trim())return 'Uzupełnij odbiorcę przelewu.';
 if(/\btest(?:\s+test)+\b/i.test(value.transferInstructions)||/^\s*test\s*$/i.test(value.transferInstructions))return 'Usuń testową treść z instrukcji płatności.';
 return '';
}
export function publicPaymentSettings(value:PaymentSettings):PaymentSettings{
 return {...value,bankTransferEnabled:value.bankTransferEnabled&&!paymentSettingsIssue(value),bankAccount:'',transferRecipient:'',transferInstructions:''};
}

type Delivery='courier'|'pickup';
export function selectDelivery(preferred:Delivery,shipping:{courierEnabled:boolean;pickupEnabled:boolean},payments:PaymentSettings):Delivery{
 const enabled=(method:Delivery)=>method==='courier'?shipping.courierEnabled:shipping.pickupEnabled;
 const alternative=preferred==='courier'?'pickup':'courier';
 for(const method of [preferred,alternative] as const){
  if(enabled(method)&&availablePaymentMethods(payments,method).length)return method;
 }
 // Keep the no-method error visible and submission disabled if neither works.
 return enabled(preferred)?preferred:alternative;
}
