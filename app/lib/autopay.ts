import {createHash,timingSafeEqual} from 'node:crypto';
import {xml2js} from 'xml-js';

export type AutopaySandbox = {serviceId:string; key:string; hash:'sha256'|'sha512'};
export const autopayFormAction = 'https://testpay.autopay.eu/payment';
const signaturePattern = /^(?:[a-f0-9]{64}|[a-f0-9]{128})$/i;
export const autopayReferencePattern = /^[a-f0-9]{32}$/;

export function getAutopaySandbox():AutopaySandbox|null{
 if(process.env.AUTOPAY_SANDBOX_ENABLED!=='1')return null;
 const serviceId=process.env.AUTOPAY_SANDBOX_SERVICE_ID??'';
 const key=process.env.AUTOPAY_SANDBOX_KEY??'';
 if(!/^\d{1,10}$/.test(serviceId)||!key||key.includes('|'))return null;
 const hash=process.env.AUTOPAY_SANDBOX_HASH??'sha256';
 return hash==='sha256'||hash==='sha512'?{serviceId,key,hash}:null;
}

export function autopayHash(config:AutopaySandbox,fields:string[]){
 return createHash(config.hash).update([...fields.filter(Boolean),config.key].join('|'),'utf8').digest('hex');
}

function signatureMatches(signature:unknown,expected:string){
 return typeof signature==='string'&&signaturePattern.test(signature)&&signature.length===expected.length&&
  timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(expected,'hex'));
}

export function autopayStart(config:AutopaySandbox,reference:string,amount:string,email:string){
 const fields={ServiceID:config.serviceId,OrderID:reference,Amount:amount,GatewayID:'0',Currency:'PLN',CustomerEmail:email};
 return {...fields,Hash:autopayHash(config,Object.values(fields))};
}

export function verifyAutopayReturn(config:AutopaySandbox,serviceId:unknown,reference:unknown,hash:unknown):reference is string{
 return serviceId===config.serviceId&&typeof reference==='string'&&autopayReferencePattern.test(reference)&&
  signatureMatches(hash,autopayHash(config,[config.serviceId,reference]));
}

type XmlNode = Record<string,unknown>;
function object(value:unknown):XmlNode|null{
 return value!==null&&typeof value==='object'&&!Array.isArray(value)?value as XmlNode:null;
}
function hasOnly(node:XmlNode,keys:string[]){
 return Object.keys(node).every(key=>keys.includes(key));
}
function xmlText(value:unknown):string|null{
 if(value===undefined)return '';
 const node=object(value);
 return node&&hasOnly(node,['_text'])?(typeof node._text==='string'?node._text:''):null;
}

const notificationFields=['orderID','remoteID','amount','currency','gatewayID','paymentDate','paymentStatus','paymentStatusDetails'] as const;
export type AutopayNotification={reference:string;remoteId:string;amount:string;status:'PENDING'|'SUCCESS'|'FAILURE'};

export function parseAutopayNotification(config:AutopaySandbox,value:string):AutopayNotification|null{
 if(value.length>16000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value)||value.length%4!==0)return null;
 try{
  const xml=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.from(value,'base64'));
  if(xml.includes('<!'))return null;
  const doc=object(xml2js(xml,{compact:true,ignoreDeclaration:true}));
  if(!doc||!hasOnly(doc,['transactionList']))return null;
  const list=object(doc.transactionList);
  if(!list||!hasOnly(list,['serviceID','transactions','hash']))return null;
  const transactions=object(list.transactions);
  if(!transactions||!hasOnly(transactions,['transaction']))return null;
  const row=object(transactions.transaction);
  if(!row||!hasOnly(row,[...notificationFields]))return null;
  const values=notificationFields.map(field=>xmlText(row[field]));
  if(values.some(value=>value===null||value.includes('|')))return null;
  const [reference,remoteId,amount,currency,gateway,date,status]=values as string[];
  if(!autopayReferencePattern.test(reference)||!/^[a-z0-9]{1,20}$/i.test(remoteId)||
     !/^\d{1,10}\.\d{2}$/.test(amount)||currency!=='PLN'||!/^(?:\d{1,5})?$/.test(gateway)||
     !/^\d{14}$/.test(date)||(status!=='PENDING'&&status!=='SUCCESS'&&status!=='FAILURE'))return null;
  if(xmlText(list.serviceID)!==config.serviceId||
     !signatureMatches(xmlText(list.hash),autopayHash(config,[config.serviceId,...values as string[]])))return null;
  return {reference,remoteId,amount,status};
 }catch{return null;}
}

export function autopayAcknowledgment(config:AutopaySandbox,reference:string,accepted:boolean){
 const confirmation=accepted?'CONFIRMED':'NOTCONFIRMED';
 const hash=autopayHash(config,[config.serviceId,reference,confirmation]);
 return `<?xml version="1.0" encoding="UTF-8"?><confirmationList><serviceID>${config.serviceId}</serviceID><transactionsConfirmations><transactionConfirmed><orderID>${reference}</orderID><confirmation>${confirmation}</confirmation></transactionConfirmed></transactionsConfirmations><hash>${hash}</hash></confirmationList>`;
}
