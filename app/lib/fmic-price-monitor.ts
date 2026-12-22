export function parseOffers(raw:string){
 const lines=raw.trim().split(/\r?\n/);
 if(lines.length>500)throw Error('Maksymalnie 500 ofert.');
 return lines.map((line,i)=>{
  const fields=line.split(';').map(v=>v.trim());
  const [sku,shop,price]=fields;
  if(fields.length!==3||!sku||sku.length>120||!shop||shop.length>100||
     !/^\d{1,10}([.,]\d{1,2})?$/.test(price)||Number(price.replace(',','.'))<=0)
   throw Error('Sprawdź wiersz '+(i+1)+' (SKU;sklep;cena brutto).');
  return {sku,shop,cents:Math.round(Number(price.replace(',','.'))*100)};
 });
}

export type Product={sku:string;proposed_gross:string;available:boolean;source_price:string};
export function compareOffers(offers:ReturnType<typeof parseOffers>,products:Product[]){
 const index=new Map(products.map(p=>[p.sku,p]));
 return offers.map(offer=>{
  const product=index.get(offer.sku);
  const delta=product?Math.round(Number(product.proposed_gross)*100)-offer.cents:null;
  return {...offer,product,delta};
 });
}
