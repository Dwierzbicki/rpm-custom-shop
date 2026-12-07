import type {CartLine,Product} from '../data';
import {allowedConfigurationGroups,automaticWastegate,flangeType,egtMountingNoteLabel,normalizeEgtMountingNote} from './product-configuration';
type CatalogProduct=Product&{visible?:boolean;stockStatus?:string};
export type ManualLineInput={productId:number;qty:number;options?:Record<string,string>};
export type VerifiedManualLine={productId:number;sku:string;name:string;qty:number;unitPrice:number;options:Record<string,string>};
export type ManualLineResult={ok:true;item:VerifiedManualLine}|{ok:false;code:'INVALID'|'UNAVAILABLE'|'CONFIGURATION_CHANGED';error:string};
const fail=(code:'INVALID'|'UNAVAILABLE'|'CONFIGURATION_CHANGED',error:string):ManualLineResult=>({ok:false,code,error});
export function verifyManualLine(line:ManualLineInput,products:CatalogProduct[]):ManualLineResult{
 if(!line||!Number.isSafeInteger(line.productId)||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>50)return fail('INVALID','Niepoprawna ilość produktu.');
 const p=products.find(p=>p.id===line.productId&&p.visible!==false&&p.stockStatus!=='unavailable');
 if(!p||!Number.isFinite(p.price)||p.price<=0)return fail('UNAVAILABLE','Produkt jest obecnie niedostępny.');
 const supplied=line.options??{};
 if(typeof supplied!=='object'||Array.isArray(supplied)||Object.values(supplied).some(v=>typeof v!=='string'))return fail('INVALID','Niepoprawne opcje.');
 const rawGroups=(p.optionGroups??[]).filter(g=>g.id!=='rpm-wastegate');
 const flangeGroup=rawGroups.find(g=>g.id==='rpm-flange');
 const flangeId=flangeGroup?.options.find(o=>o.label===supplied[flangeGroup.name])?.id;
 const groups=allowedConfigurationGroups(rawGroups,flangeId);
 if(p.configurable&&!groups.length)return fail('CONFIGURATION_CHANGED','Konfiguracja produktu wymaga ponownego wyboru.');
 const known=new Set([...groups.map(g=>g.name),...(flangeGroup?['Wastegate']:[]),...(groups.some(g=>g.id==='rpm-egt')?[egtMountingNoteLabel]:[])]);
 if(Object.keys(supplied).some(k=>!known.has(k)))return fail('CONFIGURATION_CHANGED','Opcje produktu uległy zmianie. Skonfiguruj produkt ponownie.');
 const verified:Record<string,string>={};
 let extra=0;
 for(const group of groups){
  const value=supplied[group.name];
  const matches=group.options.filter(o=>o.label===value);
  if((group.required||value!==undefined)&&matches.length!==1)return fail('CONFIGURATION_CHANGED','Wybierz ponownie opcję: '+group.name);
  if(matches.length===1){const opt=matches[0];if(!Number.isFinite(opt.price)||opt.price<0)return fail('UNAVAILABLE','Cena opcji wymaga potwierdzenia.');verified[group.name]=opt.label;extra+=opt.price;}
 }
 const egt=groups.find(g=>g.id==='rpm-egt');
 const chosenEgt=egt?.options.find(o=>o.label===supplied[egt.name]);
 const note=normalizeEgtMountingNote(supplied[egtMountingNoteLabel]);
 if(note===null||note&&!chosenEgt?.id.startsWith('egt-count-'))return fail('CONFIGURATION_CHANGED','Niepoprawna notatka EGT.');
 if(note)verified[egtMountingNoteLabel]=note;
 if(flangeGroup&&flangeId){
  const selected=flangeGroup.options.find(o=>o.id===flangeId);
  const wg=groups.find(g=>g.id==='rpm-wg-diameter');
  const count=automaticWastegate(flangeType(flangeId,selected?.label),wg?.options.find(o=>o.label===supplied[wg.name])?.id);
  if(supplied.Wastegate!==undefined&&supplied.Wastegate!==count)return fail('CONFIGURATION_CHANGED','Liczba wyjść WG uległa zmianie. Skonfiguruj kolektor ponownie.');
  verified.Wastegate=count;
 }
 const unitPrice=Math.round((p.price+extra)*100)/100;
 if(!Number.isFinite(unitPrice)||unitPrice<=0)return fail('UNAVAILABLE','Cena produktu wymaga potwierdzenia.');
 return {ok:true,item:{productId:p.id,sku:p.sku,name:p.name,qty:line.qty,unitPrice,options:verified}};
}
export const cents=(value:number)=>Math.round(value*100);
export type ReviewIssue={key:string;name:string;error?:string;previous?:number;current?:number};
export function reviewManualCart(cart:CartLine[],products:CatalogProduct[]):ReviewIssue[]{
 return cart.filter(l=>!l.fmicSku).flatMap<ReviewIssue>(l=>{
  const checked=verifyManualLine(l,products);
  if(!checked.ok)return [{key:l.key,name:products.find(p=>p.id===l.productId)?.name??'ID '+l.productId,error:checked.error}];
  const previous=l.unitPrice;
  return typeof previous!=='number'||!Number.isFinite(previous)||cents(previous)!==cents(checked.item.unitPrice)?[{key:l.key,name:checked.item.name,previous,current:checked.item.unitPrice}]:[];
 });
}
export function acceptManualPrices(cart:CartLine[],products:CatalogProduct[]):CartLine[]{
 return cart.map(l=>{if(l.fmicSku)return l;const checked=verifyManualLine(l,products);return checked.ok?{...l,unitPrice:checked.item.unitPrice}:l});
}
export type ExpectedCheckout={unitPrices:number[];shippingCost:number;total:number};
export function checkoutMatches(expected:unknown,items:VerifiedManualLine[],shippingCost:number,total:number):boolean{
 if(!expected||typeof expected!=='object')return false;
 const e=expected as ExpectedCheckout;
 const same=(a:unknown,b:number)=>typeof a==='number'&&Number.isFinite(a)&&a>=0&&cents(a)===cents(b);
 return Array.isArray(e.unitPrices)&&e.unitPrices.length===items.length&&items.every((item,i)=>same(e.unitPrices[i],item.unitPrice))&&same(e.shippingCost,shippingCost)&&same(e.total,total);
}
