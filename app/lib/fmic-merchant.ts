export function validGtin(value:string){
 if(!/^(?:\d{8}|\d{12,14})$/.test(value)||/^0+$/.test(value))return false;
 return [...value].reverse().reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10===0;
}
export type Draft={sku:string;name:string;description:string;link:string;image:string;brand:string;ean:string;price:string;category:string;collision:boolean};
export function issues(p:Draft){
 const reasons:string[]=[];
 if(p.collision)reasons.push('konflikt SKU');
 if(!p.sku.trim()||p.sku.length>50)reasons.push('identyfikator');
 if(!p.name.trim()||p.name.length>150)reasons.push('tytuł');
 if(p.description.length<120||p.description.length>5000||p.description===p.name)reasons.push('opis');
 if(!/^https:\/\/fmic\.pl\/media\/catalog\/product\//i.test(p.image)||/placeholder|HEL_Brakeline-1\./i.test(p.image))reasons.push('brak sprawdzonego zdjęcia');
 if(!p.brand.trim())reasons.push('brak marki');
 if(!validGtin(p.ean))reasons.push('brak potwierdzonego GTIN');
 if(!p.category)reasons.push('kategoria');
 if(!/^\d+\.\d{2}$/.test(p.price)||Number(p.price)<=0)reasons.push('cena');
 return reasons;
}
const escapeXml=(s:string)=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function draftXml(rows:Draft[]){
 const tag=(key:string,value:string)=>'<g:'+key+'>'+escapeXml(value)+'</g:'+key+'>';
 const counts=new Map<string,number>();
 for(const p of rows)counts.set(p.ean,(counts.get(p.ean)??0)+1);
 const items=rows.filter(p=>counts.get(p.ean)===1&&!issues(p).length).map(p=>'<item>'+[
  ['id',p.sku],['title',p.name],['description',p.description],['link',p.link],['image_link',p.image],
  ['availability','in_stock'],['price',p.price+' PLN'],['brand',p.brand],['gtin',p.ean],['product_type',p.category],
  ['excluded_destination','Shopping_ads'],['excluded_destination','Free_listings']
 ].map(([k,v])=>tag(k,v)).join('')+'</item>');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>RPM Custom · kontrola FMIC</title><link>https://rpmcustom.pl/</link><description>Wersja do kontroli. Wyłącznie wycena.</description>\n'+items.join('\n')+'\n</channel></rss>';
}

export function descriptionStatus(published:string,draft:boolean){
 if(published.trim())return 'opublikowany';
 return draft?'szkic':'brak';
}
