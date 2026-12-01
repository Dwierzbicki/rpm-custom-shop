'use client';
import {useState} from 'react';
import {FMIC_CATEGORY_TREE} from '../../fmic-categories';
export type ProductionState={budget?:{limit:number;today:number;untracked:number};configured:boolean;run:{id:string;state:'running'|'paused'|'done'|'cancelled';category:string;requested_count:number;write_copy:boolean;heartbeat:string|null;last_error:string|null}|null;current:{sku:string;name:string|null;writer_state:string|null;live:{message:string;stage:string}|null}|null;counts:Record<string,number>};
export default function AiProductionQueue({status,blocked,onRefresh}:{status?:ProductionState;blocked:boolean;onRefresh:()=>Promise<void>}){
 const [count,setCount]=useState(10),[category,setCategory]=useState(''),[writeCopy,setWriteCopy]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const budget=status?.budget;
 const run=status?.run,counts:Record<string,number>=status?.counts??{},open=run?.state==='running'||run?.state==='paused',current=status?.current;
 const finished=['specs','review','rejected','failed','skipped','cancelled'].reduce((sum,key)=>sum+(counts[key]??0),0);
 async function send(body:Record<string,unknown>){
  setBusy(true);setError('');
  try{const r=await fetch('/api/admin/suppliers/fmic/ai-research-drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error??'Błąd kolejki');await onRefresh()}catch(e){setError(String(e))}finally{setBusy(false)}
 }
 async function start(){
  if(!status?.configured||open||blocked||busy)return;
  if(!window.confirm('Uruchomić płatną partię do '+count+' nowych produktów? Maksymalnie '+count+' zapytań researchu (do 3 wywołań narzędzi na produkt)'+(writeCopy?' i '+count+' osobnych zapytań pisania opisu':'')+'. Kolejka działa na serwerze również po zamknięciu panelu. Obowiązuje też szacunkowy dzienny budżet produkcyjny. Nie jest twardym limitem rozliczeń API. Bez automatycznej publikacji.'))return;
  await send({action:'production-enqueue',confirm:'AUTHORIZE_PRODUCTION_RESEARCH',count,category,writeCopy});
 }
 async function control(command:'pause'|'resume'|'cancel'){
  if(!run||busy)return;
  if(command==='resume'&&!window.confirm('Wznowić płatne przetwarzanie pozostałych produktów? Nie ponawiamy niepotwierdzonych prób.'))return;
  if(command==='cancel'&&!window.confirm('Anulować wszystkie oczekujące pozycje? Rozpoczęte zapytanie może zostać rozliczone.'))return;
  await send({action:'production-control',confirm:'CONTROL_PRODUCTION_RESEARCH',command,runId:run.id});
 }
 return <section className="rpm-ai-live rpm-ai-production" aria-label="Kolejka produkcyjna">
  <div className="rpm-ai-live-head"><div className="rpm-ai-live-label"><strong>Kolejka produkcyjna</strong><small>Research i opcjonalne szkice, bez publikacji</small></div><span className={'rpm-ai-phase '+(run?.state==='running'?'is-requested':run?.state==='paused'?'is-failed':'is-review')}>{run?.state==='running'?'Aktywna':run?.state==='paused'?'Wstrzymana':run?.state==='done'?'Zakończona':run?.state==='cancelled'?'Anulowana':'Gotowa'}</span></div>
  {budget&&<div className="rpm-ai-diagnostic"><strong>Budżet kolejki (szacunek, UTC): {budget.today.toFixed(2)} / {budget.limit.toFixed(2)} USD</strong><progress aria-label="Szacunkowy budżet" max={budget.limit||1} value={Math.min(budget.today,budget.limit)}/><small>Research: mini dla prostych części, pełny model dla pozostałych. Opisy: mini. Szacunek według cen katalogowych, z rezerwą na wyszukiwanie; nie obejmuje ręcznych prób ani {budget.untracked} wcześniejszych pozycji bez wyceny z tego dnia.</small></div>}
  {run&&<><div className="rpm-ai-metrics"><div><small>Postęp partii</small><strong>{finished} / {run.requested_count}</strong></div><div><small>Oczekujące</small><strong>{counts.queued??0}</strong></div><div><small>Specyfikacje / szkice</small><strong>{counts.specs??0} / {counts.review??0}</strong></div><div><small>Problemy / pominięte</small><strong>{(counts.failed??0)+(counts.rejected??0)} / {counts.skipped??0}</strong></div></div><progress aria-label="Postęp produkcyjny" value={finished} max={run.requested_count}/><small>{run.category||'Wszystkie kategorie'} · {run.write_copy?'Research + opisy':'Tylko research'}{run.heartbeat?' · Ostatni sygnał: '+new Date(run.heartbeat).toLocaleTimeString('pl-PL'):''}</small></>}
  {current&&<p><strong>{current.name??current.sku}</strong> · {current.writer_state==='running'?'Pisanie opisu':current.live?.message??'Research'}</p>}
  {run?.last_error&&<p role="status" className="rpm-settings-error">{run.last_error}</p>}
  {open?<div className="rpm-ai-actions">{run?.state==='running'?<button className="outline" type="button" disabled={busy} onClick={()=>void control('pause')}>Wstrzymaj po bieżącej próbie</button>:<button className="primary" type="button" disabled={busy||!status?.configured||!!current} onClick={()=>void control('resume')}>Wznów partię</button>}<button className="outline" type="button" disabled={busy} onClick={()=>void control('cancel')}>Anuluj oczekujące</button></div>:<div className="rpm-ai-production-controls"><label className="rpm-ai-production-field"><span>Kategoria</span><select value={category} disabled={busy} onChange={e=>setCategory(e.target.value)}><option value="">Wszystkie kategorie</option>{FMIC_CATEGORY_TREE.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></label><label className="rpm-ai-production-field"><span>Wielkość partii</span><select value={count} disabled={busy} onChange={e=>setCount(Number(e.target.value))}>{[10,20,50,100].map(n=><option key={n} value={n}>{n} produktów</option>)}</select></label><div className="rpm-ai-production-field"><span>Zakres pracy</span><label className="rpm-ai-production-toggle"><input type="checkbox" checked={writeCopy} disabled={busy} onChange={e=>setWriteCopy(e.target.checked)}/><span>Przygotuj też opisy</span></label></div><button className="primary rpm-ai-production-start" type="button" disabled={busy||blocked||!!current||!status?.configured} onClick={()=>void start()}>Uruchom partię</button></div>}
  {error&&<p role="alert" className="rpm-settings-error">{error}</p>}
  <small>Wyłącznie dostępne, zmapowane produkty bez zapisanych opisów, zachowanych opisów dostawcy i wcześniejszej próby AI. Błąd API zatrzymuje partię. Zatwierdzenie szkiców pozostaje ręczne.</small>
 </section>
}
