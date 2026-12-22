type Line={productId:number;sku:string;name:string;qty:number;options:Record<string,string>};
type WorkshopInput={id:string;status:string;revision:number;acceptedAt?:string;items:Line[]};
export function workshopSheet(order:WorkshopInput){
 if(!['confirmed','processing'].includes(order.status)||!order.acceptedAt||!Number.isFinite(Date.parse(order.acceptedAt))||!Number.isSafeInteger(order.revision)||order.revision<1)return null;
 const lines=order.items.filter(item=>(item.sku==='RPM-00032'&&item.productId===32)||(item.sku==='RPM-00033'&&item.productId===33));
 if(!lines.length||lines.some(item=>!Number.isSafeInteger(item.qty)||item.qty<1||item.qty>50||!item.options||!Object.keys(item.options).length))return null;
 return lines.map(item=>({
  reference:'#'+order.id+' / rew. '+order.revision,
  title:item.name,sku:item.sku,qty:item.qty,
  options:Object.entries(item.options).map(([key,value])=>[key,key==='Miejsce montażu EGT'?'Sprawdź notatkę w panelu przed wykonaniem':value]),
 }));
}
