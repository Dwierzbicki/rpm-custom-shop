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
 if(!/^https:\/\/fmic\.pl\/media\/catalog\/product\//i.test(p.image)||!variantImage(p.image))reasons.push('brak sprawdzonego zdjęcia');
 if(!/^https:\/\/rpmcustom\.pl\/produkt\/[a-z0-9-]+(?:\/[A-Za-z0-9_.-]+|\?sku=[^#&\s]+)$/i.test(p.link))reasons.push('adres produktu');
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

// FMIC serves the same illustration across multiple HEL colour variants.
export function variantImage(url:string){
 return !/placeholder|no.image|HEL_Brakeline(?:[-_]\d+)?\./i.test(url);
}

type ReviewRow={sku:string;draft:string|null;mpn:string|null};
export function draftChecks(rows:ReviewRow[]){
 const counts=new Map<string,number>();
 const keys=rows.map(({sku,draft,mpn})=>{
  if(!draft?.trim())return '';
  let key=draft.trim().toLowerCase().replaceAll(sku.toLowerCase(),'#');
  for(const code of [mpn,sku.replace(/-BOS$/i,'')]){
   if(code&&code.trim().length>=5)key=key.replaceAll(code.trim().toLowerCase(),'#');
  }
  key=key.replace(/\s+/g,' ');
  counts.set(key,(counts.get(key)??0)+1);
  return key;
 });
 return rows.map(({sku,draft},i)=>{
  if(!draft?.trim())return undefined;
  const notes:string[]=[];
  if(!draft.includes(sku))notes.push('sprawdź SKU');
  if(draft.trim().length<120||draft.trim().length>5000)notes.push('sprawdź długość');
  if((counts.get(keys[i])??0)>1)notes.push('powtarzalny tekst w paczce po pominięciu numerów części');
  return notes;
 });
}

export function merchantBrand(brand:string,sku:string,title:string){
 if(brand.trim())return brand.trim();
 if(/^(?:250|1000)(?:CFP|PF2500|FG500|S300|SF4000)$/.test(sku)&&/^MENZERNA\b/i.test(title))return 'Menzerna';
 if(/^ECU-SET[45]-PRO-(?:8|16)$/.test(sku)&&/^Ecumaster EMU Pro\b/i.test(title))return 'ECUMaster';
 if(/^(?:FP-|FMICPRO-)/.test(sku)&&/\bFMIC\.Pro\b/i.test(title))return 'FMIC.Pro';
 if(/^TS-\d{4}-\d{4}$/.test(sku)&&/\bTurbosmart\b/i.test(title))return 'Turbosmart';
 if(/^\d{10}-BOS$/.test(sku)&&/\bBosch\b/i.test(title))return 'Bosch';
 return '';
}
