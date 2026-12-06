import type {Product} from '../data';
import {automaticWastegate,allowedConfigurationGroups} from './product-configuration';

type OrderConfigurationResult=
 | {ok:true;unitPrice:number;options:Record<string,string>}
 | {ok:false;status:400|409;error:string};

/** Validate the existing checkout payload, which stores option labels rather than IDs. */
export function verifyOrderConfiguration(product:Product,requested:unknown):OrderConfigurationResult{
 const supplied=requested??{};
 if(typeof supplied!=='object'||Array.isArray(supplied)){
  return {ok:false,status:400,error:'Niepoprawne opcje'};
 }
 const submitted=supplied as Record<string,unknown>;
 const rawGroups=(product.optionGroups??[]).filter(group=>group.id!=='rpm-wastegate');
 const flange=rawGroups.find(group=>group.id==='rpm-flange');
 const flangeChoice=flange?.options.find(option=>option.label===submitted[flange.name]);
 const groups=allowedConfigurationGroups(rawGroups,flangeChoice?.id);
 if(!groups.length&&product.configurable){
  return {ok:false,status:409,error:'Konfiguracja produktu wymaga potwierdzenia'};
 }
 const options:Record<string,string>={};
 let extra=0;
 for(const group of groups){
  const value=submitted[group.name];
  const option=group.options.find(candidate=>candidate.label===value);
  if(!option){
   if(group.required||group.id==='rpm-thermal-insulation'&&value!==undefined){
    return {ok:false,status:400,error:'Wybierz wymagane opcje: '+group.name};
   }
   continue;
  }
  options[group.name]=option.label;
  extra+=option.price;
 }
 if(flangeChoice){
  const wastegate=groups.find(group=>group.id==='rpm-wg-diameter');
  const choice=wastegate?.options.find(option=>option.label===submitted[wastegate.name]);
  options.Wastegate=automaticWastegate(flangeChoice.id,choice?.id);
 }
 return {ok:true,unitPrice:Math.round((product.price+extra)*100)/100,options};
}
