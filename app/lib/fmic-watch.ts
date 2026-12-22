// Public, reviewed single-item pages only. No account, cookies, user URLs or catalogue uploads.
export const watchList=[
 {
  "sku": "TS-0203-1041",
  "url": "https://tomson.com.pl/product-pol-3414-Zawor-upustowy-Turbosmart-BOV-V2-Dual-Port-VW-Audi-1-8T-2-0T.html"
 },
 {
  "sku": "TS-0203-1061",
  "url": "https://tomson.com.pl/product-pol-3892-Zawor-upustowy-Turbosmart-TS-0203-1061-BOV-Kompact-Shortie-Dual-Port-Ford-Focus-Mk1-RS-Mk2-ST-RS-Mk3-ST-Porsche-911-Turbo-GT2-997-Volvo-C30-C70-S40-S60-V50-V70-T5-czarny.html"
 },
 {"sku":"TS-0205-1131","url":"https://tomson.com.pl/product-pol-2569-Zawor-upustowy-Turbosmart-BOV-Vee-Port-Pro-38-mm-czarny.html"},
 {"sku":"TS-0205-1271","url":"https://tomson.com.pl/product-pol-2577-Zawor-upustowy-Turbosmart-DV-Plumb-Back-Uni-38mm-Niebieski.html"},
 {"sku":"TS-0205-1272","url":"https://tomson.com.pl/product-pol-2578-Zawor-upustowy-Turbosmart-DV-Plumb-Back-Uni-38mm-Czarny.html"},
 {"sku":"TS-0203-1221","url":"https://tomson.com.pl/product-pol-2566-Zawor-upustowy-Turbosmart-DV-Kompact-Plumb-Back-20mm.html"},
 {"sku":"TS-0203-1041","url":"https://inter-rally.pl/product-pol-225536-Zawor-upustowy-Blow-Off-Turbosmart-BOV-Kompact-Dual-Port-2-0T-VAG-V2.html"},
 {"sku":"TS-0205-1272","url":"https://inter-rally.pl/product-pol-225395-Zawor-upustowy-Blow-Off-Turbosmart-BOV-Plumb-Back-Uni-38mm-Black.html"},
 {"sku":"TS-0205-1131","url":"https://www.4turbo.pl/pl/zawor-upustowy-turbosmart-veeport-uniwersalny-c%2C3%2C51526%2C15881"}
] as const;

export function publicPrice(html:string,sku:string,shop='TOMSON'){
 const visible=html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<select\b[^>]*>[\s\S]*?<\/select\s*>/gi,' ').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/\s+/g,' ');
 if(shop!=='TOMSON'){
  const rally=shop==='Inter-Rally';
  if(!rally&&shop!=='4Turbo')return null;
  const codes=rally?[...visible.matchAll(/Kod produktu\s*:\s*(TS-\d{4}-\d{4})(?=\s|$)/gi)]:[...visible.matchAll(/Numer części\s*:\s*(TS-\d{4}-\d{4})(?=\s|$)/gi)];
  if(!codes.length||codes.some(c=>c[1]!==sku))return null;
  const pattern=rally
   ? /Kod produktu\s*:\s*TS-\d{4}-\d{4}\s+(?:SKU:\s*)?(?:Rozmiar\s*)?(\d{1,3}(?: \d{3})*|\d+)[,.](\d{2})\s*zł\s*(?:\(Zniżka[^)]{0,30}\)\s*)?brutto\s*\/\s*1\s*szt\b/gi
   : /Cena brutto\s*:?\s*(\d{1,3}(?: \d{3})*|\d+)[,.](\d{2})\s*PLN\b/gi;
  const matches=[...(rally?visible:visible.slice(codes[0].index)).matchAll(pattern)];
  if(matches.length!==1)return null;
  const cents=Number(matches[0][1].replace(/ /g,'')+matches[0][2]);
  return Number.isSafeInteger(cents)&&cents>0?cents:null;
 }
 const codes=[...visible.matchAll(/Kod produktu\s*:?\s*TUR\s+(TS-\d{4}-\d{4})(?=\s|$)/gi)];
 if(!codes.length||codes.some(c=>c[1]!==sku))return null;
 const prices=[...visible.matchAll(/Nasza cena\s*:\s*([\d ]{1,14}[,.]\d{2})\s*PLN\s*\/\s*1\s*szt\.?\s*\/\s*brutto/gi)];
 if(prices.length!==1)return null;
 const cents=Number(prices[0][1].replace(/[ ,.]/g,''));
 return Number.isSafeInteger(cents)&&cents>0?cents:null;
}

const agent='RPMCustomPriceMonitor';
type Group={agents:string[];denied:string[];delay:number;invalid:boolean};

// Only the fixed ASCII product URLs are fetched. Ignore Allow exceptions
// conservatively. Never treat a wildcard query restriction as a site-wide ban.
function matches(pattern:string,path:string){
 const anchored=pattern.endsWith('$');
 const parts=(anchored?pattern.slice(0,-1):pattern).split('*');
 const first=parts.shift()!;
 if(!path.startsWith(first))return false;
 let pos=first.length;
 if(!parts.length)return !anchored||path.length===pos;
 const last=anchored?parts.pop()!:'';
 for(const part of parts){
  const next=path.indexOf(part,pos);
  if(next<0)return false;
  pos=next+part.length;
 }
 return path.endsWith(last)&&pos<=path.length-last.length;
}

export function policyDelay(text:string,path:string):number|null{
 const groups:Group[]=[];
 let current:Group|undefined,started=false;
 for(const raw of text.split(/\r\n?|\n/)){
  const line=raw.split('#')[0].trim();
  if(!line)continue;
  const sep=line.indexOf(':');
  if(sep<1)return null;
  const key=line.slice(0,sep).trim().toLowerCase(),value=line.slice(sep+1).trim();
  if(key==='user-agent'){
   if(!value)return null;
   if(!current||started){
    current={agents:[],denied:[],delay:0,invalid:false};
    groups.push(current);
    started=false;
   }
   current.agents.push(value.toLowerCase());
   continue;
  }
  if(!current)continue;
  started=true;
  if(key==='disallow'&&value){
   if(!/^[/\*]/.test(value)||/\s|%(?![0-9a-f]{2})/i.test(value))current.invalid=true;
   current.denied.push(value.replace(/%([0-9a-f]{2})/gi,(v,h)=>{
    const c=String.fromCharCode(parseInt(h,16));
    return /[a-z0-9._~-]/i.test(c)?c:v;
   }));
  }
  if(key==='crawl-delay'){
   if(!/^\d+(\.\d+)?$/.test(value)||Number(value)>30)current.invalid=true;
   else current.delay=Math.max(current.delay,Math.ceil(Number(value)*1000));
  }
 }
 const exact=groups.filter(g=>g.agents.includes(agent.toLowerCase()));
 const selected=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 if(!selected.length||selected.some(g=>g.invalid||g.denied.some(rule=>matches(rule,path))))return null;
 return selected.reduce((delay,g)=>Math.max(delay,g.delay),1000);
}
export function permitted(text:string,path:string){
 return policyDelay(text,path)!==null;
}
async function read(url:string){
 const response=await fetch(url,{headers:{'User-Agent':agent+'/1.0 (+https://rpmcustom.pl)'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
 if(response.status===404&&url==='https://tomson.com.pl/robots.txt')return 'User-agent: *';
 if(!response.ok||!response.body)throw Error('HTTP '+response.status);
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let text='',size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.length;if(size>3000000)throw Error('Size limit');
   text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
 }finally{await reader.cancel().catch(()=>{})}
}
type Snapshot={shop:string;sku:string;url:string;cents:number|null;checked:string;reason:string};
const state=globalThis as typeof globalThis & {rpmWatch?:Snapshot[];rpmWatchJob?:Promise<Snapshot[]>;rpmWatchTimer?:ReturnType<typeof setInterval>};
const stores=[
 {shop:'TOMSON',origin:'https://tomson.com.pl'},
 {shop:'Inter-Rally',origin:'https://inter-rally.pl'},
 {shop:'4Turbo',origin:'https://www.4turbo.pl'}
] as const;
async function scanStore({shop,origin}:typeof stores[number]){
 const rows:Snapshot[]=[];
 const policy=await read(origin+'/robots.txt').catch(()=>'');
 for(const {sku,url} of watchList){
  const target=new URL(url);
  if(target.origin!==origin)continue;
  let cents:number|null=null,reason='Brak potwierdzenia zasad odczytu';
  const delay=policyDelay(policy,target.pathname+target.search);
  if(delay!==null){
   await new Promise(resolve=>setTimeout(resolve,delay));
   try{
    const body=await read(url);
    cents=publicPrice(body,sku,shop);reason=cents?'':'Nie potwierdzono SKU i ceny brutto za sztukę';
   }catch{reason='Brak odpowiedzi sklepu'}
  }
  rows.push({shop,sku,url,cents,checked:new Date().toISOString(),reason});
 }
 return rows;
}
async function scan(){
 const rows=(await Promise.all(stores.map(scanStore))).flat();
 state.rpmWatch=rows;
 return rows;
}
export async function watchPrices(){
 if(state.rpmWatch?.length&&Date.now()-Date.parse(state.rpmWatch[0].checked)<86400000)return state.rpmWatch;
 if(!state.rpmWatchJob)state.rpmWatchJob=scan().finally(()=>{delete state.rpmWatchJob});
 return state.rpmWatchJob;
}
export function startPriceWatch(){
 if(state.rpmWatchTimer)return;
 const tick=()=>void watchPrices().catch(()=>console.warn('Price monitor unavailable'));
 setTimeout(tick,120000).unref();
 state.rpmWatchTimer=setInterval(tick,3600000);
 state.rpmWatchTimer.unref();
}
