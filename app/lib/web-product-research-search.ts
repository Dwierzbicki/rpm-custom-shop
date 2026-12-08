import type {PoolClient} from 'pg';
export const TAVILY_MONTHLY_LIMIT=900;
export function researchSearchProvider(): 'tavily'|'brave'{
 return process.env.RPM_RESEARCH_PROVIDER==='brave'?'brave':'tavily';
}
export function researchSearchKeyConfigured(){
 return !!(researchSearchProvider()==='tavily'?process.env.TAVILY_API_KEY:process.env.BRAVE_SEARCH_API_KEY);
}
export function researchConfigured(){
 return process.env.RPM_RESEARCH_ENABLED==='1'&&researchSearchKeyConfigured()&&!!process.env.RPM_RESEARCH_ALLOWED_HOSTS?.trim();
}
export async function researchSearchUsage(client:Pick<PoolClient,'query'>){
 const result=await client.query("SELECT used FROM rpm_web_research_usage WHERE provider='tavily' AND month=(date_trunc('month',NOW() AT TIME ZONE 'UTC'))::date");
 return Number(result.rows[0]?.used??0);
}
/** Advisory preflight only. The atomic reservation remains the billing guard. */
export async function researchQuotaExhausted(client:Pick<PoolClient,'query'>){
 return researchSearchProvider()==='tavily'&&await researchSearchUsage(client)>=TAVILY_MONTHLY_LIMIT;
}
export class SearchQuotaReached extends Error{}
export class SearchProviderError extends Error{constructor(public status:number){super('Search HTTP '+status)}}
type Lead={url:string;title:string};
export async function searchResearchLeads(client:PoolClient,query:string,hosts:Set<string>):Promise<Lead[]>{
 const provider=researchSearchProvider();
 let response:Response;
 if(provider==='tavily'){
  const key=process.env.TAVILY_API_KEY;if(!key)throw Error('Missing TAVILY_API_KEY');
  // Count every attempt, including failures, before using the external API.
  const reservation=await client.query(`INSERT INTO rpm_web_research_usage(provider,month,used) VALUES('tavily',(date_trunc('month',NOW() AT TIME ZONE 'UTC'))::date,1)
  ON CONFLICT(provider,month) DO UPDATE SET used=rpm_web_research_usage.used+1 WHERE rpm_web_research_usage.used<$1 RETURNING used`,[TAVILY_MONTHLY_LIMIT]);
  if(!reservation.rowCount)throw new SearchQuotaReached('Monthly research budget exhausted');
  response=await fetch('https://api.tavily.com/search',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({query:query.slice(0,400),search_depth:'basic',auto_parameters:false,max_results:5,include_answer:false,include_raw_content:false,include_images:false,include_domains:[...hosts].slice(0,100)}),redirect:'error',signal:AbortSignal.timeout(20000)});
 }else{
  const key=process.env.BRAVE_SEARCH_API_KEY;if(!key)throw Error('Missing BRAVE_SEARCH_API_KEY');
  const url=new URL('https://api.search.brave.com/res/v1/web/search');url.searchParams.set('q',query);url.searchParams.set('count','5');
  response=await fetch(url,{headers:{Accept:'application/json','X-Subscription-Token':key},redirect:'error',signal:AbortSignal.timeout(20000)});
 }
 if(!response.ok)throw new SearchProviderError(response.status);
 const data=await response.json();
 const list=provider==='tavily'?data.results:data.web?.results;
 return (Array.isArray(list)?list:[]).slice(0,5).flatMap((x:unknown)=>{
  if(!x||typeof x!=='object')return [];
  const item=x as Record<string,unknown>;
  return typeof item.url==='string'&&typeof item.title==='string'?[{url:item.url.slice(0,2048),title:item.title.slice(0,300)}]:[];
 });
}
