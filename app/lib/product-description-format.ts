// Presentation only: source descriptions remain intact. Never infer technical claims.
export type DescriptionBlock={kind:'paragraph';text:string}|{kind:'heading';text:string}|{kind:'list';items:string[]};
const normalize=(s:string)=>s.replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ').replace(/[\t ]+/g,' ').trim();
const escape=(s:string)=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
export function cleanProductDescription(raw:string,name='',sku=''){
 let text=normalize(raw);
 const title=normalize(name),code=normalize(sku);
 if(title&&code){
  const prefix=new RegExp('^'+escape(title)+'\\s*[-–—]\\s*'+escape(code)+'\\s*[-–—]\\s*','i');
  text=text.replace(prefix,'').trim();
 }
 return text;
}
const sectionPattern=/(?:^|(?<=[.!?])\s+|\n+)((?:Cechy techniczne|Najważniejsze cechy|Główne cechy|Cechy produktu|Specyfikacja(?: techniczna)?|Dane techniczne|Numery OE|Uwagi techniczne|Zawartość zestawu|W zestawie|Uwagi montażowe|Instrukcja montażu|Zastosowanie|Kompatybilność|Key features|Technical specifications|Specifications|Kit contents|Installation notes)(?: [^:\n.!?]{1,65})?):\s*/giu;
function prose(text:string):DescriptionBlock[]{
 const result:DescriptionBlock[]=[];
 for(const raw of text.split(/\n\s*\n|\n(?=\s*[-–•*]\s*[A-ZĄĆĘŁŃÓŚŹŻ])/u)){
  const part=raw.trim();if(!part)continue;
  // Only split prose on sentence boundaries, never on a decimal, SKU or hyphen.
  const sentences=part.split(/(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż])/u);
  let group='';
  for(const sentence of sentences){
   if(group&&group.length+sentence.length>340){result.push({kind:'paragraph',text:group});group=''}
   group+=(group?' ':'')+sentence;
  }
  if(group)result.push({kind:'paragraph',text:group});
 }
 return result;
}
function body(text:string,allowInlineList:boolean):DescriptionBlock[]{
 const value=text.trim();if(!value)return [];
 // Explicit bullets only. Inline compact FMIC lists begin with a dash after a
 // recognized heading; do not treat M12-1.5, 0-10 bar or H-Beam as bullets.
 const lineBullet=/^(?:[-–—•*])\s+/u;
 const startsBullet=/^[-–—•*]\s*(?=[A-ZĄĆĘŁŃÓŚŹŻ])/u.test(value)||lineBullet.test(value);
 if(allowInlineList&&startsBullet){
  const items=value.replace(/^[-–—•*]\s*/u,'').split(/\s+(?:[-–—•])\s*(?=[A-ZĄĆĘŁŃÓŚŹŻ])|\n\s*(?:[-–—•*])\s*/u).map(x=>x.trim()).filter(Boolean);
  if(items.length>1)return [{kind:'list',items}];
 }
 const lines=value.split('\n');const out:DescriptionBlock[]=[];let paragraphs:string[]=[],items:string[]=[];
 const flushText=()=>{if(paragraphs.length){out.push(...prose(paragraphs.join('\n')));paragraphs=[]}};
 const flushItems=()=>{if(items.length){out.push({kind:'list',items});items=[]}};
 for(const line of lines){
  const trimmed=line.trim();
  if(lineBullet.test(trimmed)){flushText();items.push(trimmed.replace(lineBullet,''));}
  else {flushItems();paragraphs.push(line)}
 }
 flushText();flushItems();return out;
}
export function formatProductDescription(raw:string,name='',sku=''):DescriptionBlock[]{
 const text=cleanProductDescription(raw,name,sku);
 if(!text)return [];
 const blocks:DescriptionBlock[]=[];
 let cursor=0,underHeading=false;
 for(const match of text.matchAll(sectionPattern)){
  const index=match.index??0;
  blocks.push(...body(text.slice(cursor,index),underHeading));
  blocks.push({kind:'heading',text:match[1].trim()});
  cursor=index+match[0].length;underHeading=true;
 }
 blocks.push(...body(text.slice(cursor),underHeading));
 return blocks;
}

/** A short excerpt and explicitly labelled source features, not generated claims. */
export function productDescriptionPreview(blocks:DescriptionBlock[]){
 const first=blocks[0];
 const preview:DescriptionBlock[]=[];
 if(first?.kind==='paragraph'){
  // Keep complete sentences where possible; an ellipsis always marks a cut.
  const text=first.text;
  let end=text.length;
  if(text.length>260){
   const stops=[...text.slice(0,300).matchAll(/[.!?](?=\s|$)/g)].map(m=>(m.index??0)+1);
   end=stops.filter(n=>n>=80).at(-1)??text.lastIndexOf(' ',240);
   if(end<=0)end=240;
  }
  preview.push({kind:'paragraph',text:text.slice(0,end).trim()+(end<text.length?'…':'')});
 }
 const featureIndex=blocks.findIndex((b,i)=>b.kind==='heading'&&/^(cechy|najważniejsze cechy|główne cechy|key features)/i.test(b.text)&&blocks[i+1]?.kind==='list');
 if(featureIndex>=0){
  const list=blocks[featureIndex+1];
  if(list.kind==='list')preview.push(blocks[featureIndex],{kind:'list',items:list.items.slice(0,6)});
 }
 if(!preview.length)return {blocks,expandable:false};
 const expandable=JSON.stringify(preview)!==JSON.stringify(blocks);
 return {blocks:preview,expandable};
}


export type DescriptionSection={kind:'specs'|'oe'|'fitment'|'contents'|'notes';title:string;items:string[]};
/** Separate explicitly labelled lists only. Preserve unstructured source text in the narrative. */
export function splitDescriptionSections(blocks:DescriptionBlock[]){
 const narrative:DescriptionBlock[]=[],sections:DescriptionSection[]=[];
 const kinds:Record<string,DescriptionSection['kind']>={'dane techniczne':'specs','specyfikacja techniczna':'specs','specyfikacja':'specs','numery oe':'oe','kompatybilność':'fitment','zawartość zestawu':'contents','w zestawie':'contents','uwagi techniczne':'notes','uwagi montażowe':'notes'};
 for(let i=0;i<blocks.length;i++){
  const block=blocks[i],next=blocks[i+1];
  const kind=block.kind==='heading'?kinds[block.text.toLocaleLowerCase('pl-PL')]:undefined;
  if(kind&&block.kind==='heading'&&next?.kind==='list'&&next.items.length){
   sections.push({kind,title:block.text,items:next.items});i++;continue;
  }
  narrative.push(block);
 }
 return {narrative,sections};
}
/** A table is appropriate only when all rows have explicit labels and values. */
export function specificationRows(items:string[]){
 const rows=items.map(item=>{
  const match=/^([^:\n]{1,80}):\s+(.+)$/u.exec(item);
  return match&&/[a-ząćęłńóśźż]/iu.test(match[1])?{label:match[1].trim(),value:match[2].trim()}:null;
 });
 return rows.every(row=>row!==null)?rows as {label:string;value:string}[]:null;
}


// Compare only the same labelled fact and the same value. Different values must
// remain visible for verification, rather than silently selecting one.
export type DisplayFact={label:string;value:string;key?:string};
function factLabel(fact:DisplayFact){
 const label=fact.label.trim().toLocaleLowerCase('pl-PL');
 if(fact.key==='ean'||/^(ean|kod ean)$/.test(label))return 'ean';
 if(fact.key==='mpn'||fact.key==='manufacturer_part_number'||/^(numer producenta|numer katalogowy \(mpn\)|mpn)$/.test(label))return 'mpn';
 if(fact.key==='manufacturer'||label==='producent')return 'manufacturer';
 return label;
}
export function sameDisplayFact(a:DisplayFact,b:DisplayFact){
 return factLabel(a)===factLabel(b)&&normalize(a.value)===normalize(b.value);
}
export function sectionSpecificationFacts(sections:DescriptionSection[]):DisplayFact[]{
 return sections.filter(s=>s.kind==='specs').flatMap(s=>specificationRows(s.items)??[]);
}
export function withoutDisplayedSpecifications(sections:DescriptionSection[],shown:DisplayFact[]){
 const seen=[...shown];
 return sections.map(section=>{
  if(section.kind!=='specs')return section;
  const items=section.items.filter(item=>{
   const row=specificationRows([item])?.[0];
   if(!row)return true;
   if(seen.some(f=>sameDisplayFact(f,row)))return false;
   seen.push(row);return true;
  });
  return {...section,items};
 }).filter(section=>section.items.length);
}
export function isCautionNote(value:string){
 return /(?:^|\s)(?:uwaga\b|ostrzeżenie\b|nie\s+stosowa(?:ć|c)|niebezpieczeństwo\b|ryzyko\b|zagrożenie\b|nie\s+montowa(?:ć|c)|wyłącznie\b)/iu.test(value);
}
export function storefrontDescriptionPreview(blocks:DescriptionBlock[]){
 const length=blocks.reduce((sum,b)=>sum+(b.kind==='list'?b.items.join(' ').length:b.text.length),0);
 return length<=700?{blocks,expandable:false}:productDescriptionPreview(blocks);
}
