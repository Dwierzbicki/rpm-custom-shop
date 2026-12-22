import {searchTokens} from './header-search';

// Immutable expression, identical in query and index. Preserve concat_ws null semantics.
export const searchExpression="lower(name || ' ' || sku || CASE WHEN data->>'ean' IS NULL THEN '' ELSE ' ' || (data->>'ean') END || CASE WHEN data->>'mpn' IS NULL THEN '' ELSE ' ' || (data->>'mpn') END)";
// Search hints only. An OE reference is not proof of fitment.
const oeCodes=new Set(["07C906262Q","YM219F472DA","030906262G","030906262J","036906262A","036906262C","06A906262BE","06C906265H","077906265M"]);
const plugCodes=new Map(Object.entries({
 "R74379": "R7437-9-NGK",
 "BKR6E11": "BKR6E-11-NGK",
 "PZFR5J11": "PZFR5J-11-NGK",
 "BKR7EIX11": "BKR7EIX-11-NGK",
 "PFR6TG": "PFR6T-G-NGK",
 "RE8CL": "RE8C-L-NGK",
 "R252510": "R2525-10-NGK",
 "R74348": "R7434-8-NGK",
 "PFR6G9": "PFR6G-9-NGK",
 "BKR6EIX11": "BKR6EIX-11-NGK",
 "PLTR6A10G": "PLTR6A-10G-NGK",
 "BCPR5ES11": "BCPR5ES-11-NGK"
}));
export function searchPatterns(q:string){
 const compact=q.trim().toUpperCase().replace(/[\s.\u2010-\u2015/-]/g,'');
 const unlabelled=compact.replace(/^(?:OE|OEM|NR|SKU|MPN):/, '');
 const key=unlabelled.endsWith('NGK')&&plugCodes.has(unlabelled.slice(0,-3))?unlabelled.slice(0,-3):unlabelled;
 const tokens=oeCodes.has(key)||plugCodes.has(key)||/^TS[0-9]{8}$/.test(key)||/^[0-9]{10}(BOS)?$/.test(key)?[key.toLowerCase()]:searchTokens(q);
 return tokens.map(t=>'%'+t.replace(/[\\%_]/g,c=>'\\'+c)+'%')}
export function searchConditions(patterns:string[],start:number){
 return patterns.map((pattern,i)=>{
  const param='$'+(start+i);
  const words=searchExpression+' LIKE '+param;
  const code=pattern.slice(1,-1).toUpperCase();
  if(oeCodes.has(code))return "("+words+" OR sku='0258007353-BOS')";
  const plug=plugCodes.get(code);
  if(plug)return "("+words+" OR sku='"+plug+"')";
  if(/^%ts[0-9]{8}%$/.test(pattern))
   return "("+words+" OR sku='TS-'||substr("+param+"::text,4,4)||'-'||substr("+param+"::text,8,4))";
  if(/^%[0-9]{10}(bos)?%$/.test(pattern))
   return "("+words+" OR sku=substr("+param+"::text,2,10)||'-BOS')";
  // HEL codes have a 2–4 letter prefix, a 1–2 digit count and a three-digit
  // model. Keep the original text match and add an exact, indexable SKU lookup.
  // Only the bound parameter is transformed, never the SKU column.
  const compact=/^%[a-z]{2,4}[0-9]{4,5}(?:inj|r|x)?(?:b|r|n|w|tr|rtr|ctr|ntr|ftr|g|y|p|pi)1?%$/.test(pattern);
  if(!compact)return words;
  // Try both parses: HON4134RTR can denote HON-4-134-RTR or HON-4-134-R-TR.
  // Regexes and replacements are fixed; a non-matching expression yields NULL.
  const base='^%([a-z]{2,4})([0-9]{1,2})([0-9]{3})';
  const finish='(b|r|n|w|tr|rtr|ctr|ntr|ftr|g|y|p|pi)';
  const suffix=pattern.endsWith('1%')?'1%$':'%$';
  const alias=(extra:boolean)=>{
   const re=base+(extra?'(inj|r|x)':'')+finish+suffix;
   const replacement='\\1-\\2-\\3-\\4'+(extra?'-\\5':'')+(pattern.endsWith('1%')?'-1':'');
   return "upper(NULLIF(regexp_replace("+param+"::text,'"+re+"','"+replacement+"'),"+param+"::text))";
  };
  return '('+words+' OR sku IN ('+alias(false)+','+alias(true)+'))';
 }).join(' AND ')||'TRUE';
}
type Entry={expires:number;value:unknown;bytes:number};
/** Bounded process-local LRU. Byte limits estimate serialized payload size, not heap usage. */
export function createSearchCache({maxEntries=200,maxBytes=8*1024*1024,maxEntryBytes=256*1024,maxPending=32,now=Date.now}={}){
 const cache=new Map<string,Entry>();
 const pending=new Map<string,Promise<unknown>>();
 let bytes=0,generation=0,inFlight=0;
 const remove=(key:string)=>{const entry=cache.get(key);if(entry){bytes-=entry.bytes;cache.delete(key)}};
 function clear(){generation++;cache.clear();pending.clear();bytes=0}
 async function get<T>(key:string,ttl:number,load:()=>Promise<T>):Promise<T>{
  const hit=cache.get(key);
  if(hit&&hit.expires>now()){cache.delete(key);cache.set(key,hit);return hit.value as T}
  if(hit)remove(key);
  const active=pending.get(key);if(active)return active as Promise<T>;
  // Same-key requests share existing work; distinct cache misses have a hard cap.
  // Invalidation does not cancel already running loaders or release their slots.
  if(inFlight>=maxPending)throw Object.assign(new Error('Katalog jest chwilowo obciążony.'),{code:'RPM_CATALOG_BUSY'});
  inFlight++;
  const started=generation;
  const work=Promise.resolve().then(load).then(value=>{
   if(started!==generation||ttl<=0)return value;
   let size:number;
   try{size=Buffer.byteLength(JSON.stringify(value)??'')+Buffer.byteLength(key)}catch{return value}
   if(size>maxEntryBytes||size>maxBytes||maxEntries<=0)return value;
   const time=now();
   for(const [k,e] of cache)if(e.expires<=time)remove(k);
   remove(key);
   while(cache.size&&(cache.size>=maxEntries||bytes+size>maxBytes))remove(cache.keys().next().value!);
   cache.set(key,{expires:time+ttl,value,bytes:size});bytes+=size;
   return value;
  }).finally(()=>{inFlight--;if(pending.get(key)===work)pending.delete(key)});
  pending.set(key,work);return work;
 }
 return {get,clear};
}
// Next.js route bundles may load separate module copies; share within one Node process.
const processCache=globalThis as typeof globalThis & {__rpmFmicSearchCacheV2?:ReturnType<typeof createSearchCache>};
const sharedCache=processCache.__rpmFmicSearchCacheV2??=createSearchCache();
export const cachedSearch=sharedCache.get;
export const invalidateFmicSearchCache=sharedCache.clear;

/** Count/facets depend on filters, not page or sort. Search category counts use only global criteria. */
export function listingCacheKeys(input:{path:string[];q:string;stock:string;sort:string|null;page:number;min:number|null;max:number|null;selected:string[]}){
 const {path,q,stock,sort,page,min,max,selected}=input;
 const criteria=[path,q,stock,min,max,selected];
 const normalizedSort=sort==='priceAsc'||sort==='priceDesc'?sort:'default';
 return {
  count:'listing-count:'+JSON.stringify(criteria),
  facets:'listing-facets:'+JSON.stringify([path,q,stock,min,max,selected.length===1?['']:selected]),
  items:'listing-items:'+JSON.stringify([...criteria,normalizedSort,page]),
  categories:'listing-categories:'+JSON.stringify([q,stock,min,max])
 };
}
