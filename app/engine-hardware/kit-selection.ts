import type {Diagram,Part} from './catalog';
import {m54Breakdown,groupSections} from './m54-breakdown';

export const kitCategoryIds=m54Breakdown.map(g=>g.id);
export function parseKitCategories(value:string|undefined){
 if(value===undefined)return [...kitCategoryIds];
 const ids=value.split(',');
 if(!ids.length||ids.some(id=>!kitCategoryIds.includes(id))||new Set(ids).size!==ids.length)return null;
 return kitCategoryIds.filter(id=>ids.includes(id));
}
export function kitSections(diagrams:Diagram[],parts:Part[]){
 const byKey=new Map(parts.map(p=>[p.key??p.oem,p]));
 return m54Breakdown.map(group=>({id:group.id,title:group.title,sections:groupSections(group,diagrams).map(s=>({...s,rows:s.rows.map(usage=>({usage,part:byKey.get(usage.partKey??usage.oem)}))}))}));
}
export function kitInquiryHref(ids:string[],language:'pl'|'en'){
 const chosen=parseKitCategories(ids.join(','));
 if(!chosen)return null;
 const titles=m54Breakdown.filter(g=>chosen.includes(g.id)).map(g=>g.title[language]);
 const subject='RPM Custom – BMW M54B30 Hardware Kit';
 const body=language==='pl'?['Dzień dobry,','Proszę o wycenę nowych elementów montażowych do BMW M54B30 dla następujących kategorii:',...titles.map(t=>'• '+t),'','Samochód / rocznik / VIN (jeśli dostępny): ','Proszę o potwierdzenie składu, dopasowania, ceny i terminu.']:['Hello,','Please quote new BMW M54B30 engine hardware for these categories:',...titles.map(t=>'• '+t),'','Vehicle / production date / VIN (if available): ','Please confirm contents, fitment, price and lead time.'];
 return 'mailto:info@rpmcustom.pl?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.join('\n'));
}
