// Public, reviewed single-item pages only. No account, cookies, user URLs or catalogue uploads.
export const watchList=[
 {
  "sku": "TS-0203-1041",
  "url": "https://tomson.com.pl/product-pol-3414-Zawor-upustowy-Turbosmart-BOV-V2-Dual-Port-VW-Audi-1-8T-2-0T.html"
 },
 {
  "sku": "TS-0203-1061",
  "url": "https://tomson.com.pl/product-pol-3892-Zawor-upustowy-Turbosmart-TS-0203-1061-BOV-Kompact-Shortie-Dual-Port-Ford-Focus-Mk1-RS-Mk2-ST-RS-Mk3-ST-Porsche-911-Turbo-GT2-997-Volvo-C30-C70-S40-S60-V50-V70-T5-czarny.html"
 }
] as const;

export function publicPrice(html:string,sku:string){
 const visible=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
  .replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/\s+/g,' ');
 const codes=[...visible.matchAll(/Kod produktu\s*:?\s*TUR\s+(TS-\d{4}-\d{4})(?=\s|$)/gi)];
 if(!codes.length||codes.some(c=>c[1]!==sku))return null;
 const prices=[...visible.matchAll(/Nasza cena\s*:\s*([\d ]{1,14}[,.]\d{2})\s*PLN\s*\/\s*1\s*szt\.?\s*\/\s*brutto/gi)];
 if(prices.length!==1)return null;
 const cents=Number(prices[0][1].replace(/[ ,.]/g,''));
 return Number.isSafeInteger(cents)&&cents>0?cents:null;
}

export function permitted(text:string,path:string){
 // Conservative: honour restrictions even for other agents and reject unknown patterns.
 if(!/^\s*user-agent\s*:/im.test(text))return false;
 for(const line of text.split(/\r?\n/)){
  const rule=/^\s*disallow\s*:\s*(\S*)/i.exec(line.split('#')[0]);
  if(!rule?.[1])continue;
  const prefix=rule[1].split('*')[0].replace(/\$$/,'');
  if(path.startsWith(prefix))return false;
 }
 return true;
}
async function read(url:string){
 const response=await fetch(url,{headers:{'User-Agent':'RPMCustomPriceMonitor/1.0 (+https://rpmcustom.pl)'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(9000)});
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
type Snapshot={sku:string;url:string;cents:number|null;checked:string;reason:string};
const state=globalThis as typeof globalThis & {rpmWatch?:Snapshot[];rpmWatchJob?:Promise<Snapshot[]>;rpmWatchTimer?:ReturnType<typeof setInterval>};
async function scan(){
 const rows:Snapshot[]=[];
 const policy=await read('https://tomson.com.pl/robots.txt').catch(()=>'');
 for(const {sku,url} of watchList){
  let cents:number|null=null,reason='Brak potwierdzenia zasad odczytu';
  if(permitted(policy,new URL(url).pathname)){
   try{
    const body=await read(url);
    cents=publicPrice(body,sku);reason=cents?'':'Nie potwierdzono SKU i ceny brutto za sztukę';
   }catch{reason='Brak odpowiedzi sklepu'}
  }
  rows.push({sku,url,cents,checked:new Date().toISOString(),reason});
 }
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
