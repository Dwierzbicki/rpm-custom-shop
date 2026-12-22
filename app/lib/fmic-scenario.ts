// Gross PLN inputs on the same basis. No persistence or pricing writes.
export function priceScenario(cost:string, target:string, rpm:number, competitor:number){
 const decimal=/^\d{1,7}(?:[.,]\d{1,2})?$/;
 if(!decimal.test(cost.trim())||!decimal.test(target.trim()))return null;
 const cents=Math.round(Number(cost.replace(',','.'))*100);
 const bp=Math.round(Number(target.replace(',','.'))*100);
 if(cents<=0||bp>=10000||![rpm,competitor].every(n=>Number.isSafeInteger(n)&&n>0))return null;
 const floor=Math.ceil(cents*10000/(10000-bp));
 return {floor,atRpm:rpm-cents,atMarket:competitor-cents,margin:100*(rpm-cents)/rpm,
  suggested:Math.max(floor,Math.min(rpm,competitor))};
}
export function shopStats(rows:readonly {shop:string;checked:string;cents:number|null;rpm:number|null}[]){
 const shops=new Map<string,{shop:string;pending:number;verified:number;unknown:number;alerts:number}>();
 for(const r of rows){
  const s=shops.get(r.shop)??{shop:r.shop,pending:0,verified:0,unknown:0,alerts:0};
  if(!r.checked)s.pending++;
  else if(r.cents===null)s.unknown++;
  else {s.verified++;if(r.rpm!==null&&r.cents<r.rpm)s.alerts++}
  shops.set(r.shop,s);
 }
 return [...shops.values()];
}
