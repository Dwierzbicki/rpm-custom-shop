export type RecentPart={sku:string;name:string};
export const recentKey='rpm-recent-parts-v1';
export function readRecent(raw:string|null):RecentPart[]|null{
 if(!raw)return null;
 try{
  const list:unknown=JSON.parse(raw);
  if(!Array.isArray(list)||list.length>4)return null;
  if(!list.every(p=>p&&typeof p.sku==='string'&&p.sku.trim()&&p.sku.length<=256&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=500))return null;
  return list.map(({sku,name})=>({sku,name}));
 }catch{return null}
}
export function viewed(parts:RecentPart[],part:RecentPart){
 return [{sku:part.sku,name:part.name},...parts.filter(p=>p.sku!==part.sku)].slice(0,4);
}
