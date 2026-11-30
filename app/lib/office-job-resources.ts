export const materialStatuses=['Do kupienia','Zamówione','Dostępne'] as const;
export type ResourceKind='material'|'cost'|'photo';
export const photoLimit=12,photoBytes=500_000,photoBudget=250_000_000;
export function resourceId(value:unknown){
 const n=typeof value==='string'&&/^\d+$/.test(value)?Number(value):value;
 if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>2147483647)throw Error('Nieprawidłowy identyfikator');return n;
}
function str(value:unknown,max:number,required=false){
 if(value==null)value='';
 if(typeof value!=='string'||value.length>max||required&&!value.trim())throw Error('Uzupełnij poprawnie wymagane pola');return value.trim();
}
export function costCents(value:unknown){
 const s=str(value,14,true).replace(',','.');
 if(!/^\d{1,8}(\.\d{1,2})?$/.test(s)||Number(s)<=0)throw Error('Podaj dodatnią kwotę kosztu');
 return Math.round(Number(s)*100);
}
export function cleanResource(kind:unknown,data:unknown):Record<string,string|number>{
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Nieprawidłowe dane');
 const d=data as Record<string,unknown>,title=str(d.title,200,true);
 if(kind==='material'){
  const status=str(d.status,30,true),quantity=str(d.quantity,30,true);
  if(!materialStatuses.some(s=>s===status)||!/^\d{1,8}([.,]\d{1,3})?$/.test(quantity)||Number(quantity.replace(',','.'))<=0)throw Error('Nieprawidłowa ilość lub status');
  return {title,quantity:quantity.replace(',','.'),unit:str(d.unit,30)||'szt.',status};
 }
 if(kind==='cost'){const category=str(d.category,30,true);if(!['Materiał','Usługa zewnętrzna'].includes(category))throw Error('Nieprawidłowa kategoria kosztu');return {title,cents:costCents(d.amount),category}}
 throw Error('Nieprawidłowy rodzaj wpisu');
}
