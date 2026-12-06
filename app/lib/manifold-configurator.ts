import type {ProductOptionGroup} from '../data';
import {isManifoldCategory} from './manifold-options';
import {allowedConfigurationGroups} from './product-configuration';

export const manifoldConfiguratorPath='/konfigurator-kolektora';

export const manifoldFamilies=[
 {id:'bmw',sku:'RPM-00032',label:'BMW M50 / M52 / M54'},
 {id:'2jz-ge',sku:'RPM-00033',label:'Toyota 2JZ GE'},
] as const;

export function isRpmManifold(brand:string,category:string){
 return brand.trim().toLowerCase()==='rpm custom'&&isManifoldCategory(category);
}

export const manifoldFields=[
 ['silnik','rpm-engine'],
 ['nadwozie','rpm-chassis'],
 ['flansza','rpm-flange'],
 ['wg','rpm-wg-diameter'],
 ['egt','rpm-egt'],
 ['izolacja','rpm-thermal-insulation'],
] as const;

export function manifoldParam(groupId:string){
 return manifoldFields.find(([,id])=>id===groupId)?.[0]??'op-'+groupId;
}

export function manifoldSelection(groups:ProductOptionGroup[],query:URLSearchParams){
 const flanges=query.getAll('flansza');
 const flange=flanges.length===1?groups.find(group=>group.id==='rpm-flange')?.options.find(option=>option.id===flanges[0])?.id:undefined;
 const allowedGroups=allowedConfigurationGroups(groups.filter(group=>group.id!=='rpm-wastegate'),flange);
 const entries:[string,string][]=[];
 let invalid=false;
 for(const group of allowedGroups){
  const values=query.getAll(manifoldParam(group.id));
  if(!values.length||values.length===1&&!values[0])continue;
  const [value]=values;
  if(values.length===1&&group.options.some(option=>option.id===value))entries.push([group.id,value]);
  else invalid=true;
 }
 return {options:Object.fromEntries(entries),allowedGroups,invalid};
}

export function manifoldOptionQuery(options:Record<string,string>){
 return new URLSearchParams(Object.entries(options).map(([id,value])=>[manifoldParam(id),value]));
}
