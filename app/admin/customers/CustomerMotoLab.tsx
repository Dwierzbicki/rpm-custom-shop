'use client';
import {useEffect,useState} from 'react';
import {MOTOLAB_PLANS,MOTOLAB_PLAN_LABELS,type MotoLabPlan,type MotoLabMembership,type MotoLabGrantEvent} from '../../lib/motolab-membership';
type Data={membership:MotoLabMembership;blocked:boolean;events:MotoLabGrantEvent[]};
const endpoint='/api/admin/customers/motolab';
const date=(v:string|null)=>v?new Date(v).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw'}):'—';
export default function CustomerMotoLab({id}:{id:string}){
 const [data,setData]=useState<Data|null>(null),[plan,setPlan]=useState<MotoLabPlan>('free'),[days,setDays]=useState('30'),[retry,setRetry]=useState(0),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{const c=new AbortController();setBusy(true);setError('');setData(null);
  fetch(endpoint+'?'+new URLSearchParams({id}),{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd odczytu');if(!c.signal.aborted){setData(d);setPlan(d.membership.effectivePlan)}}).catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{if(!c.signal.aborted)setBusy(false)});return()=>c.abort()
 },[id,retry]);
 const duration=Number(days),valid=plan==='free'||Number.isInteger(duration)&&duration>=1&&duration<=366;
 async function save(e:React.FormEvent){
  e.preventDefault();if(!data||busy||saving||!valid||data.blocked&&plan!=='free')return;
  if(!window.confirm('Przypisać '+MOTOLAB_PLAN_LABELS[plan]+(plan==='free'?' bez terminu ważności':' na '+duration+' dni od teraz (zastępuje dotychczasowy termin)')+'? To nie uruchamia płatności.'))return;
  setSaving(true);setError('');setNotice('');
  try{const r=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({customerId:id,plan,days:plan==='free'?0:duration,expectedVersion:data.membership.version})});if(!r.ok)throw Error((await r.json()).error);setNotice('Zapisano pakiet.');setRetry(x=>x+1)}catch(e){setError(e instanceof Error?e.message:'Błąd zapisu')}finally{setSaving(false)}
 }
 return <div className="rpm-customer-garage-item"><h3>Pakiet MotoLab</h3><p>Ręczne uprawnienia pilotażowe. Bez naliczania opłat, automatycznego odnawiania i limitowania obecnych narzędzi.</p>
 {busy&&<p role="status">Pobieranie pakietu…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <button type="button" className="outline" disabled={saving||busy} onClick={()=>setRetry(x=>x+1)}>Odśwież pakiet</button>
 {data&&<><dl className="rpm-customer-data"><div><dt>Aktualny pakiet</dt><dd>{MOTOLAB_PLAN_LABELS[data.membership.effectivePlan]}</dd></div><div><dt>Przypisany pakiet</dt><dd>{MOTOLAB_PLAN_LABELS[data.membership.plan]}{data.membership.expired?' (wygasł)':''}</dd></div><div><dt>Ważność do (Warszawa)</dt><dd>{date(data.membership.expiresAt)}</dd></div></dl>
 <form className="rpm-security-filters" onSubmit={save}><label>Pakiet<select aria-label="Pakiet MotoLab" value={plan} onChange={e=>setPlan(e.target.value as MotoLabPlan)} disabled={saving||busy}>{MOTOLAB_PLANS.map(p=><option key={p} value={p}>{MOTOLAB_PLAN_LABELS[p]}</option>)}</select></label>
 {plan!=='free'&&<label>Ważność od teraz (dni)<input aria-label="Ważność pakietu w dniach" type="number" min={1} max={366} step={1} required value={days} onChange={e=>setDays(e.target.value)} disabled={saving||busy}/></label>}
 {data.blocked&&<p>Na zablokowanym koncie można jedynie cofnąć pakiet do Free.</p>}
 <p>Nowy zapis zastępuje poprzedni okres. Free cofa przyznany pakiet.</p><button className="primary" disabled={saving||busy||!valid||data.blocked&&plan!=='free'||plan==='free'&&data.membership.plan==='free'}>Zapisz pakiet MotoLab</button></form>
 <h3>Historia przydziałów (25 ostatnich)</h3>{data.events.map(event=><div key={event.version} className="rpm-customer-garage-item"><strong>{MOTOLAB_PLAN_LABELS[event.plan]}</strong><small>{date(event.changedAt)} · ważność: {date(event.expiresAt)}</small></div>)}{!data.events.length&&<p>Brak ręcznych przydziałów.</p>}</>}
 </div>
}
