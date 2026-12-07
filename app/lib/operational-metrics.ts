/** Process-local, bounded operational counters; no raw SQL, URLs, request bodies or customer data. */
export type Operation='catalog_sql'|'catalog_listing';
type Metric={count:number;errors:number;slow:number;totalMs:number;maxMs:number;buckets:number[]};
const bounds=[50,100,250,500,1000,2000,5000,10000,30000];
const runtime=globalThis as typeof globalThis & {rpmOps?:{startedAt:string;metrics:Record<Operation,Metric>}};
const empty=():Metric=>({count:0,errors:0,slow:0,totalMs:0,maxMs:0,buckets:Array(bounds.length+1).fill(0)});
const ops=runtime.rpmOps??={startedAt:new Date().toISOString(),metrics:{catalog_sql:empty(),catalog_listing:empty()}};
export function recordOperation(name:Operation,ms:number,failed:boolean){
 if(!Number.isFinite(ms)||ms<0)return;
 const m=ops.metrics[name];m.count++;m.totalMs+=ms;m.maxMs=Math.max(m.maxMs,ms);if(failed)m.errors++;
 const slow=ms>=2000;if(slow)m.slow++;
 const index=bounds.findIndex(b=>ms<=b);m.buckets[index<0?bounds.length:index]++;
 // Sample repeated slow/error events to avoid log flooding during overload.
 if((failed||slow)&&(m.errors+m.slow<=10||(m.errors+m.slow)%50===0))console.warn('[ops]',{operation:name,durationMs:Math.round(ms),failed});
}
export async function observeOperation<T>(name:Operation,work:()=>Promise<T>):Promise<T>{
 const start=performance.now();try{const result=await work();recordOperation(name,performance.now()-start,false);return result}catch(error){recordOperation(name,performance.now()-start,true);throw error}
}
export function operationalSnapshot(){
 const percentile=(m:Metric)=>{if(!m.count)return null;let sum=0;for(let i=0;i<m.buckets.length;i++){sum+=m.buckets[i];if(sum>=Math.ceil(m.count*.95))return bounds[i]??Math.ceil(m.maxMs)}return null};
 return {startedAt:ops.startedAt,operations:Object.entries(ops.metrics).map(([name,m])=>({name,count:m.count,errors:m.errors,slow:m.slow,avgMs:m.count?Math.round(m.totalMs/m.count):null,p95UpperMs:percentile(m),maxMs:m.count?Math.round(m.maxMs):null}))};
}
