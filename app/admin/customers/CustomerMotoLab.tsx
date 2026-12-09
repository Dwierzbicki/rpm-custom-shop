'use client';
import {useEffect,useState} from 'react';
import {MOTOLAB_ACCESS_LABELS,MOTOLAB_ACCESS_OFFERS,type MotoLabMembership,type MotoLabGrantEvent} from '../../lib/motolab-membership';
type Data={membership:MotoLabMembership;blocked:boolean;events:MotoLabGrantEvent[]};
const endpoint='/api/admin/customers/motolab';
const date=(v:string|null)=>v?new Date(v).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw'}):'—';
export default function CustomerMotoLab({id}:{id:string}){
 const [data,setData]=useState<Data|null>(null),[days,setDays]=useState('30'),[retry,setRetry]=useState(0),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{const c=new AbortController();setBusy(true);setError('');setData(null);
  fetch(endpoint+'?'+new URLSearchParams({id}),{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd odczytu');if(!c.signal.aborted)setData(d)}).catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{if(!c.signal.aborted)setBusy(false)});return()=>c.abort()
 },[id,retry]);
 const duration=Number(days),valid=Number.isInteger(duration)&&duration>=1&&duration<=366;
 async function save(action:'extend'|'revoke'){
  if(!data||busy||saving||action==='extend'&&(!valid||data.blocked)||action==='revoke'&&data.membership.status!=='active')return;
  if(!window.confirm(action==='revoke'?'Cofnąć dostęp MotoLab? Historia pozostanie zachowana.':'Przyznać lub przedłużyć dostęp o '+duration+' dni? Pozostały czas nie zostanie utracony. Nie uruchamia to płatności.'))return;
  setSaving(true);setError('');setNotice('');
  try{const r=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({customerId:id,action,days:action==='revoke'?0:duration,expectedVersion:data.membership.version})});if(!r.ok)throw Error((await r.json()).error);setNotice('Zapisano dostęp.');setRetry(x=>x+1)}catch(e){setError(e instanceof Error?e.message:'Błąd zapisu')}finally{setSaving(false)}
 }
 return <div className="rpm-customer-garage-item"><h3>MotoLab Access</h3><p>Jeden zakres funkcji. Ręczny dostęp pilotażowy, bez pobierania opłat i bez ograniczania dotychczasowych narzędzi beta.</p>
 {busy&&<p role="status">Pobieranie dostępu…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <button type="button" className="outline" disabled={saving||busy} onClick={()=>setRetry(x=>x+1)}>Odśwież dostęp</button>
 {data&&<><dl className="rpm-customer-data"><div><dt>Stan dostępu</dt><dd>{MOTOLAB_ACCESS_LABELS[data.membership.status]}</dd></div><div><dt>Ważność do (Warszawa)</dt><dd>{date(data.membership.expiresAt)}</dd></div></dl>
 <form className="rpm-security-filters" onSubmit={e=>{e.preventDefault();void save('extend')}}><label>Liczba dni<input aria-label="Liczba dni dostępu" type="number" min={1} max={366} step={1} required value={days} onChange={e=>setDays(e.target.value)} disabled={saving||busy||data.blocked}/></label>
 <div className="rpm-customer-actions">{[7,...MOTOLAB_ACCESS_OFFERS.map(o=>o.days)].map(d=><button type="button" className="outline" key={d} disabled={saving||busy||data.blocked} aria-pressed={duration===d} onClick={()=>setDays(String(d))}>{d} dni</button>)}</div>
 {data.blocked&&<p>Konto zablokowane. Nie można przedłużyć dostępu.</p>}
 <p>Przedłużenie dolicza czas do bieżącej ważności lub od dzisiaj, jeśli dostęp wygasł.</p><button className="primary" disabled={saving||busy||!valid||data.blocked}>Przyznaj / przedłuż dostęp</button><button type="button" className="outline" disabled={saving||busy||data.membership.status!=='active'} onClick={()=>void save('revoke')}>Cofnij dostęp</button></form>
 <h3>Historia dostępu (25 ostatnich operacji)</h3>{data.events.map(event=><div key={event.version} className="rpm-customer-garage-item"><strong>{event.action==='extend'?'Przyznano / przedłużono o '+event.days+' dni':'Cofnięto dostęp'}</strong><small>{date(event.changedAt)} · ważność: {date(event.expiresAt)}</small></div>)}{!data.events.length&&<p>Brak ręcznych przydziałów.</p>}</>}
 </div>
}
