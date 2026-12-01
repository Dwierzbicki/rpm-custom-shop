'use client';
import {useEffect,useState} from 'react';
const endpoint='/api/admin/suppliers/fmic/feed-status';
type History={configured:boolean;last:null|{importedAt:string;bytes:number;imported:number;lastModified:string|null;contentComparison:string}};
type Check={checkedAt:string;lastModified:string|null;hasEtag:boolean;comparison:string};
const date=(v:string|null|undefined)=>v?new Date(v).toLocaleString('pl-PL'):'—';
export default function FmicFeedStatus(){
 const [history,setHistory]=useState<History|null>(null),[check,setCheck]=useState<Check|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function read(){const r=await fetch(endpoint,{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);setHistory(d)}
 useEffect(()=>{void read().catch(e=>setError(String(e)))},[]);
 async function probe(){setBusy(true);setError('');setCheck(null);try{const r=await fetch(endpoint,{method:'POST'}),d=await r.json();if(!r.ok)throw Error(d.error);setCheck(d);await read()}catch(e){setError(String(e))}finally{setBusy(false)}}
 return <div className="rpm-admin-fold"><h3>Aktualność źródła XML</h3><p className="muted">Konfiguracja zdalnego feedu: {history?history.configured?'dostępna':'brak':'sprawdzanie…'}. Import nie jest automatycznie harmonogramowany przez ten moduł.</p><div className="rpm-admin-supplier-kpis"><div><small>Ostatni import z pomiarem</small><strong style={{fontSize:16}}>{date(history?.last?.importedAt)}</strong></div><div><small>Wersja poprzedniego importu</small><strong style={{fontSize:16}}>{history?.last?.contentComparison==='changed'?'Inna zawartość':history?.last?.contentComparison==='same'?'Identyczna zawartość':'Brak porównania'}</strong></div></div><p>Data źródła przy imporcie: {date(history?.last?.lastModified)}.</p><button className="outline" disabled={busy||!history?.configured} onClick={()=>void probe()}>{busy?'Sprawdzanie…':'Sprawdź metadane feedu'}</button>{check&&<p role="status">Sprawdzono: {date(check.checkedAt)} · Last-Modified: {date(check.lastModified)} · {check.comparison==='changed-marker'?'Znacznik wersji zmieniony':check.comparison==='same-marker'?'Znacznik wersji bez zmian':'Nie można porównać znaczników'}. ETag: {check.hasEtag?'dostępny':'brak'}.</p>}{error&&<p role="alert" className="rpm-settings-error">{error}</p>}<p className="muted">Nagłówki są wskazówką, nie gwarancją aktualności cen. Dopiero dwa udane importy pozwolą porównać skróty zawartości XML.</p></div>
}
