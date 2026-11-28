'use client';
import {useEffect,useState} from 'react';
import {Activity,Database,Globe,Pause,Play,RefreshCw,ExternalLink} from 'lucide-react';
import './technical-research.css';
type Field={key:string;label:string;value:string};
type Source={label:string;url:string;scope:string};
type Snapshot={provider:'tavily'|'brave';monthlyUsed:number;monthlyLimit:number;configured:boolean;searchKeyConfigured:boolean;hostsConfigured:boolean;control:{enabled:boolean;heartbeat:string|null;active_sku:string|null;active_name:string|null;stage:string|null;last_error:string|null;processed:number;server_time:string};counts:{total:number;published:number;no_match:number;errors:number;manufacturer:number};recent:{sku:string;catalog_name:string;status:string;checked_at:string;fields:Field[]|null;manufacturer_fields:Field[]|null;sources:Source[]|null;conflicts:string[]|null;leads:{url:string;title:string}[]|null}[];fmic:{enabled:boolean;heartbeat:string|null;last_error:string|null;next_request_at:string|null}|null};
const date=(v:string|null|undefined)=>v?new Date(v).toLocaleString('pl-PL'):'—';
const statuses:Record<string,string>={published:'Opublikowano',no_match:'Brak dopasowania',error:'Błąd',queue:'Kolejka',paused:'Pauza',search:'Wyszukiwanie',quota:'Limit miesięczny wykorzystany'};
function safeLink(value:string){try{return new URL(value).protocol==='https:'}catch{return false}}
export default function TechnicalResearchPage(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[last,setLast]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{
  let stopped=false;let timer:ReturnType<typeof setTimeout>;let controller:AbortController;
  const poll=async()=>{controller=new AbortController();try{
   const r=await fetch('/api/admin/technical-research',{cache:'no-store',signal:controller.signal});
   if(!r.ok)throw Error('Nie udało się odczytać statusu ('+r.status+').');
   const data=await r.json();if(!stopped){setSnapshot(data);setLast(new Date().toLocaleTimeString('pl-PL'));setError('')}
  }catch(e){if(!stopped)setError(e instanceof Error?e.message:'Błąd odczytu')}
  finally{if(!stopped)timer=setTimeout(poll,5000)}};
  void poll();return()=>{stopped=true;clearTimeout(timer);controller?.abort()}
 },[refresh]);
 async function command(action:'start'|'pause'){
  setBusy(true);try{const r=await fetch('/api/admin/technical-research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});const data=await r.json();if(!r.ok)throw Error(data.error??'Błąd');setRefresh(n=>n+1)}catch(e){setError(e instanceof Error?e.message:'Błąd')}finally{setBusy(false)}
 }
 const c=snapshot?.control,f=snapshot?.fmic,n=snapshot?.counts;
 const live=!!c?.heartbeat&&Date.parse(c.server_time)-Date.parse(c.heartbeat)<180000;
 const state=!snapshot?'Ładowanie':!snapshot.configured?'Brak konfiguracji':!c?.enabled?'Pauza':live?'Aktywny':'Oczekiwanie na worker';
 return <main className="admin-page rpm-settings-page rpm-research-admin">
 <header className="admin-top"><div><span className="eyebrow">RPM CUSTOM / CENTRUM JAKOŚCI</span><h1><Globe size={27}/> Technical Research</h1><p>Dwa niezależne źródła danych produktowych. Oficjalny producent ma pierwszeństwo przy zgodnym numerze i wariancie.</p></div><div className="rpm-research-sync"><Activity size={16}/> Podgląd co 5 s · {last||'—'} <button className="outline" type="button" aria-label="Odśwież" onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={16}/></button></div></header>
 {error&&<p role="alert" className="rpm-research-error">{error}</p>}
 <div className="rpm-research-workers">
 <section className="rpm-research-panel"><h2><Database size={20}/> FMIC Scraper</h2><div className="rpm-research-status" data-live={!!f?.enabled}>{f?.enabled?'Włączony':f?'Zatrzymany':'Brak danych'}</div><p>Ostatni sygnał: {date(f?.heartbeat)}</p><p>Następne zapytanie: {date(f?.next_request_at)}</p>{f?.last_error&&<p className="rpm-research-error">{f.last_error}</p>}<a href="/admin/product-descriptions">Sterowanie FMIC</a></section>
 <section className="rpm-research-panel"><h2><Globe size={20}/> Web Research</h2><div className="rpm-research-status" data-live={live&&!!c?.enabled&&!!snapshot?.configured}>{state}</div><p>Ostatni sygnał: {date(c?.heartbeat)}</p><p>Etap: {statuses[c?.stage??'']??c?.stage??'—'}</p>{snapshot&&<p>Wyszukiwarka: {snapshot.provider==='brave'?'Brave (opcja płatna)':'Tavily (darmowy limit)'}{snapshot.provider==='tavily'?' · '+snapshot.monthlyUsed+' / '+snapshot.monthlyLimit+' zapytań w miesiącu UTC':''}</p>}<div className="rpm-research-actions"><button className="primary" type="button" disabled={busy||!snapshot?.configured||!!c?.enabled&&live} onClick={()=>void command('start')}><Play size={15}/> Start</button><button className="outline" type="button" disabled={busy||!c?.enabled} onClick={()=>void command('pause')}><Pause size={15}/> Pauza</button></div>{c?.last_error&&<p className="rpm-research-error">{c.last_error}</p>}{snapshot&&!snapshot.configured&&<p className="rpm-research-error">Wymagana konfiguracja Render: {snapshot.searchKeyConfigured?'':(snapshot.provider==='brave'?'BRAVE_SEARCH_API_KEY':'TAVILY_API_KEY')+' · '}{snapshot.hostsConfigured?'':'RPM_RESEARCH_ALLOWED_HOSTS · '}RPM_RESEARCH_ENABLED=1.</p>}</section>
 </div>
 <div className="rpm-research-metrics">{[['Przeszukane SKU',n?.total],['Opublikowane',n?.published],['Dane producenta',n?.manufacturer],['Brak dopasowania',n?.no_match],['Błędy zapisane',n?.errors]].map(([label,value])=><div className="rpm-research-panel" key={label}><small>{label}</small><strong>{value??'—'}</strong></div>)}</div>
 <section className="rpm-research-panel rpm-research-current"><h2>Aktualna operacja</h2><strong>{c?.active_sku??'—'}</strong><p>{c?.active_name??'Brak aktywnego produktu'}</p><small>{statuses[c?.stage??'']??c?.stage??'—'}</small></section>
 <section className="rpm-research-panel"><h2>Ostatnie wyniki</h2><div className="rpm-research-results">{snapshot?.recent.map(r=><details key={r.sku}><summary><div><strong>{r.catalog_name}</strong><small>{r.sku} · {date(r.checked_at)}</small></div><span className="rpm-research-status" data-live={r.status==='published'}>{statuses[r.status]??r.status}</span></summary><div className="rpm-research-detail">{r.fields?.map(f=><div key={f.key} className="rpm-research-field"><span>{f.label}</span><b>{f.value}</b>{r.manufacturer_fields?.some(m=>m.key===f.key)&&<small>Producent</small>}</div>)}{!!r.conflicts?.length&&<p className="rpm-research-error">Sprzeczne parametry: {r.conflicts.join(', ')}</p>}{(r.sources??[]).filter(s=>safeLink(s.url)).map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.label} · {s.scope} <ExternalLink size={13}/></a>)}{!r.sources?.length&&(r.leads??[]).filter(s=>safeLink(s.url)).map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">Nieweryfikowane źródło: {s.title} <ExternalLink size={13}/></a>)}</div></details>)}{!snapshot?.recent.length&&<p>Brak zapisanych wyników.</p>}</div></section>
 </main>
}
