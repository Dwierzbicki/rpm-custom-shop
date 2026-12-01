// Technical data is independent from marketing copy. Only explicitly sourced
// candidates are retained; human approval is still required before publication.
export type EvidenceField={key:string;label:string;value:string;sourceUrl:string};
export type ProductIntelligence={fields:EvidenceField[];oe:EvidenceField[];fitment:EvidenceField[];contents:EvidenceField[];notes:EvidenceField[]};
export const emptyIntelligence=():ProductIntelligence=>({fields:[],oe:[],fitment:[],contents:[],notes:[]});
const labels:Record<string,string>={
 ar:'A/R',model:'Model',power:'Deklarowana moc',turbine_inlet:'Flansza wlotowa turbiny',turbine_outlet:'Wylot turbiny',compressor_wheel:'Wirnik kompresora',turbine_wheel:'Wirnik turbiny',bearing:'Łożyskowanie',compressor_inlet:'Wlot kompresora',compressor_outlet:'Wylot kompresora',oil_feed:'Zasilanie olejem',oil_drain:'Spływ oleju',
 rod_length:'Długość korbowodu',rod_type:'Profil korbowodu',pin_diameter:'Średnica sworznia',big_end:'Średnica stopy',bolt_type:'Śruby korbowodowe',piston_bore:'Średnica tłoka',compression_height:'Wysokość kompresyjna',compression:'Stopień sprężania',
 core_dimensions:'Wymiary rdzenia',overall_dimensions:'Wymiary całkowite',pipe_size:'Wymiary przyłączy',bend:'Kąt',wall_thickness:'Grubość ścianki',material:'Materiał',hardness:'Twardość',color:'Kolor',mount_position:'Pozycja montażowa',diagram:'Schemat montażowy',package_quantity:'Liczba sztuk w opakowaniu',vehicle_quantity:'Liczba sztuk na samochód',
 voltage:'Napięcie',connector:'Złącze',mpn:'Numer producenta',ean:'EAN',flow:'Wydajność wtryskiwacza',pump_flow:'Wydajność pompy',reference_pressure:'Ciśnienie referencyjne',impedance:'Impedancja',fuel:'Rodzaj paliwa',pressure:'Ciśnienie',temperature:'Temperatura',oil_rows:'Liczba rzędów',wastegate_mm:'Średnica zaworu wastegate',pcd:'Rozstaw śrub',center_bore:'Otwór centrujący',spacer_thickness:'Grubość dystansu',
 diameter:'Średnica',length:'Długość',thread:'Gwint',weight:'Masa',volume:'Pojemność',viscosity:'Lepkość',manufacturer:'Producent',brake_disc_dimensions:'Wymiary tarczy',disc_thickness:'Grubość tarczy',tooth_count:'Liczba zębów',size:'Rozmiar',
 sensor_type:'Typ czujnika',sensor_position:'Pozycja czujnika',pin_count:'Liczba pinów',wire_count:'Liczba przewodów',cable_length:'Długość przewodu',signal_type:'Typ sygnału',mounting_type:'Typ mocowania',pad_diameter:'Średnica pada',pad_thickness:'Grubość pada',pad_attachment:'Mocowanie pada',cut_rating:'Siła cięcia (skala producenta)',gloss_rating:'Poziom połysku (skala producenta)',polishing_stage:'Etap polerowania',recommended_pad:'Zalecany pad',surface_type:'Rodzaj powierzchni',application_method:'Metoda aplikacji',density:'Gęstość',fiber_material:'Materiał włókna',fabric_weight:'Gramatura',pad_material:'Materiał pada',spacer_type:'Typ dystansu',bolt_pattern:'Rozstaw mocowania',bolt_length:'Długość śruby',bolt_quantity:'Liczba śrub',drive_type:'Typ napędu',axle:'Oś',side:'Strona montażu'
};
export const specificationKeys=Object.keys(labels);
const clean=(x:unknown,max:number)=>typeof x==='string'&&x.trim().length<=max&&!/[\u0000-\u001f<>]/.test(x)?x.trim():'';
function normalizedUrl(value:unknown){
 try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
// Input format: one JSON object with arrays. Source URLs must exactly match
// real API citation annotations. This is provenance validation, not factual proof.
export function parseIntelligence(raw:unknown,sourceUrls:readonly string[]):ProductIntelligence|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const input=raw as Record<string,unknown>,allowed=new Set(sourceUrls.map(normalizedUrl).filter(Boolean));
 const out=emptyIntelligence();
 const groups=Object.keys(out) as (keyof ProductIntelligence)[];
 for(const group of groups){
  const list=input[group];
  if(!Array.isArray(list)||list.length>60)return null;
  const seen=new Set<string>();
  for(const entry of list){
   if(!entry||typeof entry!=='object')return null;
   const key=group==='fields'?clean(entry.key,64):group;
   const label=group==='fields'?(Object.hasOwn(labels,key)?labels[key]:''):({oe:'Numer OE',fitment:'Kompatybilność',contents:'Zawartość zestawu',notes:'Uwaga techniczna'} as const)[group];
   const value=clean(entry.value,group==='notes'?1000:350),sourceUrl=normalizedUrl(entry.sourceUrl);
   if(!key||!label||!value||!allowed.has(sourceUrl))return null;
   const identity=group==='fields'?key:value.toLocaleLowerCase('pl-PL');
   if(seen.has(identity))return null; // conflicting/repeated field: review outside this structured block
   seen.add(identity);out[group].push({key,label,value,sourceUrl});
  }
 }
 if(intelligenceCount(out)>100||intelligenceText(out).length>24000)return null;
 return out;
}
export function intelligenceCount(data:ProductIntelligence){return Object.values(data).reduce((sum,group)=>sum+group.length,0)}
export function intelligenceText(data:ProductIntelligence){
 const blocks:[string,EvidenceField[]][]=[['Dane techniczne',data.fields],['Numery OE',data.oe],['Kompatybilność',data.fitment],['Zawartość zestawu',data.contents],['Uwagi techniczne',data.notes]];
 return blocks.filter(([,rows])=>rows.length).map(([title,rows])=>title+':\n'+rows.map(row=>'- '+(title==='Dane techniczne'?row.label+': ':'')+row.value).join('\n')).join('\n\n');
}

/** Projection for the existing storefront technical-data renderer. Evidence URLs stay in the admin-only data. */
export function intelligenceTechnical(intro:string,data:ProductIntelligence){
 const extra=intelligenceText({...data,fields:[]});
 return {intro:extra?intro+'\n\n'+extra:intro,fields:data.fields.map(({key,label,value})=>({key,label,value})),warranty:''};
}


/** Keep individually valid rows, never pick a winner among conflicting values.
 * Invalid or unrecognized rows remain in the private diagnostic report. */
export function recoverIntelligence(raw:unknown,sourceUrls:readonly string[]){
 const data=emptyIntelligence(),issues:string[]=[];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {data,issues:['Nieprawidłowy obiekt specyfikacji']};
 const groups=Object.keys(data) as (keyof ProductIntelligence)[];
 for(const group of groups){
  const list=(raw as Record<string,unknown>)[group];
  if(list===undefined&&group!=='fields')continue; // optional groups may be absent
  if(!Array.isArray(list)){issues.push('Brak lub nieprawidłowa tablica: '+group);continue}
  const candidates=new Map<string,EvidenceField>(),conflicts=new Set<string>();
  for(const entry of list.slice(0,60)){
   const single={...emptyIntelligence(),[group]:[entry]};
   const parsed=parseIntelligence(single,sourceUrls);
   if(!parsed){const key=group==='fields'&&entry&&typeof entry==='object'?clean(entry.key,64):'';issues.push('Pominięto nieprawidłowe pole: '+group+(key?' / '+key:'')+' (nieobsługiwany klucz, wartość lub brak zgodnego cytowania)');continue}
   const field=parsed[group][0],id=group==='fields'?field.key:field.value.toLocaleLowerCase('pl-PL');
   const previous=candidates.get(id);
   if(previous&&previous.value.toLocaleLowerCase('pl-PL')!==field.value.toLocaleLowerCase('pl-PL')){conflicts.add(id);continue}
   if(!previous)candidates.set(id,field);
  }
  for(const [id,field] of candidates){
   if(conflicts.has(id)){issues.push('Sprzeczne wartości: '+field.label);continue}
   data[group].push(field);
   if(intelligenceCount(data)>100||intelligenceText(data).length>24000){data[group].pop();issues.push('Limit rozmiaru specyfikacji');break}
  }
 }
 return {data,issues:issues.slice(0,100)};
}


// Operational review messages must not become customer-facing copy. This is
// a conservative language-based guard, not a proof of product compatibility.
const internalReviewPattern=/(?:KONFLIKT_NIEROZSTRZYGNIETY|przed publikacj(?:ą|a)|źródło porównawcze|wymaga(?:ją)?\s+(?:ręcznej|ponownej)\s+weryfikacji|nierozstrzygnięt[ayoe]\s+(?:konflikt|rozbieżność))/iu;
export function internalReviewLines(text:unknown):string[]{
 if(typeof text!=='string')return [];
 return text.split(/\r?\n/).map(x=>x.trim()).filter(x=>internalReviewPattern.test(x)).slice(0,20).map(x=>x.slice(0,1000));
}
export function researchReviewIssues(data:unknown,report?:unknown):string[]{
 const notes=data&&typeof data==='object'&&'notes' in data&&Array.isArray(data.notes)?data.notes:[];
 return [...new Set([...notes.flatMap(n=>internalReviewLines(n?.value)),...internalReviewLines(report)])].slice(0,20);
}
