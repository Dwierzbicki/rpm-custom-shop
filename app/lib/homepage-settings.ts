// Public homepage presentation only. No HTML, credentials, price or access rules.
export const HOMEPAGE_SECTIONS=[
 {id:'brands',label:'Marki w naszej ofercie',required:false},
 {id:'categories',label:'Przeglądaj kategorie',required:false},
 {id:'manifolds',label:'Kolektory turbo RPM Custom',required:true},
 {id:'motolab',label:'MotoLab',required:true},
 {id:'featured',label:'Polecane produkty',required:false},
 {id:'catcams',label:'Cat Cams',required:false},
 {id:'custom',label:'Projekty indywidualne',required:true},
 {id:'partners',label:'Turbo Familia',required:false},
 {id:'community',label:'RPM Community',required:false}
] as const;
export type HomepageSectionId=typeof HOMEPAGE_SECTIONS[number]['id'];
export type HomepageSection={id:HomepageSectionId;enabled:boolean};
export type HomepageSettings={revision:number;sections:HomepageSection[];hero:{titlePl:string;titleEn:string;descriptionPl:string;descriptionEn:string}};
export const DEFAULT_HOMEPAGE:HomepageSettings={
 revision:0,sections:HOMEPAGE_SECTIONS.map(s=>({id:s.id,enabled:true})),
 hero:{titlePl:'Zbuduj więcej niż moc.',titleEn:'Build more than power.',descriptionPl:'Części do tuningu i motorsportu, własna produkcja kolektorów turbo oraz narzędzia inżynierskie. Zbuduj swój kolejny projekt z RPM Custom.',descriptionEn:'Performance parts, custom-built turbo manifolds and engineering tools. Build your next motorsport project with RPM Custom.'}
};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const plain=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(v);
export function parseHomepage(value:unknown):HomepageSettings|null{
 if(!object(value)||!Number.isSafeInteger(value.revision)||Number(value.revision)<0||Number(value.revision)>=Number.MAX_SAFE_INTEGER||!Array.isArray(value.sections)||value.sections.length!==HOMEPAGE_SECTIONS.length||!object(value.hero))return null;
 const sections:HomepageSection[]=[];const seen=new Set<string>();
 for(const entry of value.sections){
  if(!object(entry)||typeof entry.enabled!=='boolean')return null;
  const section=HOMEPAGE_SECTIONS.find(s=>s.id===entry.id);
  if(!section||seen.has(section.id)||(section.required&&!entry.enabled))return null;
  seen.add(section.id);sections.push({id:section.id,enabled:entry.enabled});
 }
 const {titlePl,titleEn,descriptionPl,descriptionEn}=value.hero;
 if(!plain(titlePl,75)||!plain(titleEn,75)||!plain(descriptionPl,260)||!plain(descriptionEn,260))return null;
 return {revision:Number(value.revision),sections,hero:{titlePl:titlePl.trim(),titleEn:titleEn.trim(),descriptionPl:descriptionPl.trim(),descriptionEn:descriptionEn.trim()}};
}
