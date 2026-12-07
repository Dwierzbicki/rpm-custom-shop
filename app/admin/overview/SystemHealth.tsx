'use client';
import {useEffect,useState} from 'react';
import {RefreshCw,Activity} from 'lucide-react';
type Snapshot={checkedAt:string;database:{ok:boolean;ms:number;bytes:number|null};pool:{total:number;idle:number;waiting:number};catalog:{active:number;waiting:number;maxActive:number;maxWaiting:number};process:{rssBytes:number;limitBytes:number;uptimeSeconds:number};telemetry:{startedAt:string;operations:{name:string;count:number;errors:number;slow:number;avgMs:number|null;p95UpperMs:number|null;maxMs:number|null}[]}};
const mb=(bytes:number|null)=>bytes===null?'—':(bytes/1048576).toFixed(0)+' MiB';
export default function SystemHealth(){
 const [data,setData]=useState<Snapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{if(!open)return;const ctrl=new AbortController();let timer:ReturnType<typeof setTimeout>;async function load(){setBusy(true);try{const r=await fetch('/api/admin/system-health',{cache:'no-store',signal:ctrl.signal});const d=await r.json();if(!d.database)throw Error('Nie udało się pobrać diagnostyki');if(!ctrl.signal.aborted){setData(d);setError('')}}catch{if(!ctrl.signal.aborted)setError('Nie udało się pobrać diagnostyki.')}finally{if(!ctrl.signal.aborted){setBusy(false);timer=setTimeout(load,60000)}}}void load();return()=>{ctrl.abort();clearTimeout(timer)}},[open,retry]);
 return <details className="rpm-overview-section rpm-admin-fold rpm-system-health" onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary>Stan techniczny i wydajność</summary>
 <div className="admin-toolbar"><p role="status"><Activity size={17}/> {error||(!data?(busy?'Sprawdzanie…':'Brak danych'):data.database.ok?'Połączenie z bazą działa':'Baza niedostępna lub przekroczono limit czasu')}</p><button className="outline" type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)}><RefreshCw size={16}/> Odśwież</button></div>
 {data&&<><div className="rpm-admin-supplier-kpis">
 <div><small>Odczyt bazy (wraz z połączeniem)</small><strong>{data.database.ms} ms</strong></div>
 <div><small>Rozmiar logiczny bazy</small><strong>{mb(data.database.bytes)}</strong></div>
 <div><small>Pamięć procesu</small><strong>{mb(data.process.rssBytes)}</strong><small>Limit: {data.process.limitBytes?mb(data.process.limitBytes):'nieznany'}</small></div>
 <div><small>Połączenia oczekujące / pula</small><strong>{data.pool.waiting} / {data.pool.total}</strong></div>
 <div><small>Zapytania katalogowe aktywne</small><strong>{data.catalog.active} / {data.catalog.maxActive}</strong></div>
 <div><small>Kolejka katalogu</small><strong>{data.catalog.waiting} / {data.catalog.maxWaiting}</strong></div>
 </div><div className="rpm-admin-table"><table><thead><tr><th>Operacja</th><th>Liczba</th><th>Błędy</th><th>≥ 2 s</th><th>Średnio</th><th>P95 (górna granica)</th></tr></thead><tbody>{data.telemetry.operations.map(o=><tr key={o.name}><td>{o.name==='catalog_sql'?'SQL katalogu':'API listingu'}</td><td>{o.count}</td><td>{o.errors}</td><td>{o.slow}</td><td>{o.avgMs===null?'—':o.avgMs+' ms'}</td><td>{o.p95UpperMs===null?'—':o.p95UpperMs+' ms'}</td></tr>)}</tbody></table></div><p className="muted">Dane z bieżącego procesu od {new Date(data.telemetry.startedAt).toLocaleString('pl-PL')}. Resetują się przy restarcie; wolne operacje i błędy są dodatkowo zapisywane w logach. Odczyt: {new Date(data.checkedAt).toLocaleString('pl-PL')}.</p></>}
 <p><a href="https://dashboard.render.com/web/srv-dbgq81rbc2fs73bcqa8g" target="_blank" rel="noopener noreferrer">Render – aplikacja i logi</a> · <a href="https://dashboard.render.com/d/dpg-dbgqohnb9u1s7391h7ag-a" target="_blank" rel="noopener noreferrer">PostgreSQL – Recovery</a></p>
 </details>
}
