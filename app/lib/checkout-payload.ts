import type {CartLine} from '../data';
import type {ShippingMethod} from './shipping';
import type {PaymentMethod} from './payment-settings';
type PayloadOptions={cart:CartLine[];lang:'pl'|'en';phonePrefix:string;shippingMethod:ShippingMethod;paymentMethod:PaymentMethod;expected?:{unitPrices:number[];shippingCost:number;total:number}};
export function checkoutPayload(data:FormData,{cart,lang,phonePrefix,shippingMethod,paymentMethod,expected}:PayloadOptions){
 if(cart.some(l=>l.fmicSku))throw Error('Zakup produktów FMIC online nie jest jeszcze dostępny.');
 const customer={type:String(data.get('type')??'private'),name:String(data.get('name')??''),email:String(data.get('email')??''),phone:phonePrefix+' '+String(data.get('phone')??'').trim(),company:String(data.get('company')??''),nip:String(data.get('nip')??''),city:String(data.get('city')??''),postalCode:String(data.get('postalCode')??''),address:String(data.get('address')??''),notes:String(data.get('notes')??'')};
 const expectedAccountEmail=String(data.get('expectedAccountEmail')??'');
 return JSON.stringify({customer,requestConfirmed:data.get('requestConfirmed')==='yes',language:lang,shippingMethod,paymentMethod,...(expectedAccountEmail?{expectedAccountEmail}:{}),...(expected?{expected}:{}),lines:cart.map(l=>({productId:l.productId,qty:l.qty,options:l.options}))});
}
