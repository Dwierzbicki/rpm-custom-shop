'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Tag,Plus,Trash2,RotateCcw} from 'lucide-react';
import {MAX_MOTOLAB_CODES,parseMotoLabCommercial,parseMotoLabPrice,simulateMotoLabPrice,type MotoLabCommercial,type MotoLabDiscount,type MotoLabPeriod} from '../../lib/motolab-commercial';
import {useUnsavedChanges} from '../settings/power-guides/useUnsavedChanges';
import './access.css';
const endpoint='/api/admin/settings/motolab-commercial';
const money=(minor:number)=>new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(minor/100);
const decimal=(minor:number)=>(minor/100).toFixed(2).replace('.',',');
type Draft={price30:string;price365:string;codes:MotoLabDiscount[]};
const toDraft=(c:MotoLabCommercial):Draft=>({price30:decimal(c.price30),price365:decimal(c.price365),codes:c.codes});
export default function MotoLabAccessAdmin(){
 const [baseline,setBaseline]=useState<MotoLabCommercial|null>(null),[draft,setDraft]=useState<Draft|null>(null),[saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[retry,setRetry]=useState(0);
 const [period,setPeriod]=useState<MotoLabPeriod>(30),[code,setCode]=useState('');
 const dirty=!!baseline&&!!draft&&JSON.stringify(toDraft(baseline))!==JSON.stringify(draft);
 const parsed=baseline&&draft?parseMotoLabCommercial({revision:baseline.revision,price30:parseMotoLabPrice(draft.price30),price365:parseMotoLabPrice(draft.price365),codes:draft.codes}):null;
 useUnsavedChanges(dirty);
 useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('');setNotice('');
  fetch(endpoint,{cache:'no-store',signal:controller.signal}).then(async r=>{const data=await r.json();const c=parseMotoLabCommercial(data.commercial);if(!r.ok||!c)throw Error(data.error||'Błąd odczytu');if(!controller.signal.aborted){setBaseline(c);setDraft(toDraft(c))}}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[retry]);
 function updateCode(i:number,patch:Partial<MotoLabDiscount>){setDraft(d=>d?{...d,codes:d.codes.map((c,index)=>index===i?{...c,...patch}:c)}:d);setNotice('')}
 async function save(e:React.FormEvent){e.preventDefault();if(!dirty||!parsed||saving||loading)return;setSaving(true);setError('');setNotice('');
  try{const r=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({commercial:parsed})});const data=await r.json();const c=parseMotoLabCommercial(data.commercial);if(!r.ok||!c)throw Error(data.error||'Błąd zapisu');setBaseline(c);setDraft(toDraft(c));setNotice('Zapisano konfigurację sprzedaży. Sprzedaż pozostaje nieaktywna.')}catch(e){setError(e instanceof Error?e.message:'Błąd zapisu')}finally{setSaving(false)}
 }
 const estimate=parsed?simulateMotoLabPrice(parsed,period,code):null;
 return <main className="admin-page rpm-settings-page rpm-motolab-access-admin"><div className="admin-top"><div><span className="eyebrow">RPM CUSTOM / ENGINEERING</span><h1>MotoLab Access</h1><p>Jeden zakres dostępu, dwa okresy, bez automatycznego odnawiania.</p></div><Link className="outline" href="/admin/customers">Przydziel dostęp klientowi</Link></div>
 <section className="rpm-settings-card"><h2>Tryb przygotowania sprzedaży</h2><p>Ceny i kody są konfiguracją do przyszłego checkoutu. Zapis nie uruchamia sprzedaży, nie pobiera opłat i nie ogranicza dostępu beta.</p></section>
 {loading&&<p role="status">Ładowanie konfiguracji…</p>}{error&&<p role="alert" className="rpm-settings-error">{error}</p>}{notice&&<p role="status" className="rpm-settings-success">{notice}</p>}
 <button type="button" className="outline" disabled={saving||loading} onClick={()=>{if(!dirty||window.confirm('Odrzucić niezapisane zmiany?'))setRetry(n=>n+1)}}>Odśwież cennik</button>
 {draft&&baseline&&<form className="rpm-motolab-access-grid" onSubmit={save}><fieldset className="rpm-settings-card" disabled={saving||loading}><legend>Cennik brutto (PLN)</legend><div className="rpm-motolab-access-prices">{([['price30','30 dni'],['price365','365 dni']] as const).map(([key,label])=><label key={key}>Cena {label}<input aria-label={'Cena '+label} inputMode="decimal" required maxLength={9} value={draft[key]} onChange={e=>{setDraft(d=>d?{...d,[key]:e.target.value}:d);setNotice('')}}/></label>)}</div><p>Kwoty są przechowywane w groszach. Wersja zapisanej konfiguracji: {baseline.revision}.</p></fieldset>
 <fieldset className="rpm-settings-card" disabled={saving||loading}><legend>Symulator ceny</legend><label>Okres<select value={period} onChange={e=>setPeriod(Number(e.target.value) as MotoLabPeriod)}><option value={30}>30 dni</option><option value={365}>365 dni</option></select></label><label>Kod do symulacji<input value={code} maxLength={32} onChange={e=>setCode(e.target.value)} placeholder="np. RPM10"/></label>
 {estimate?<div className="rpm-motolab-access-estimate"><small>Cena po rabacie (brutto)</small><strong data-testid="motolab-price-estimate">{money(estimate.totalMinor)}</strong><small>{code.trim()?estimate.codeAccepted?'Rabat '+estimate.discountPercent+'%':'Kod niedostępny dla tego okresu lub daty.':'Bez kodu rabatowego'}</small></div>:<p>Popraw konfigurację, aby obliczyć cenę.</p>}
 <small>Symulacja szkicu, nie rezerwuje ani nie zużywa kodu.</small></fieldset>
 <fieldset className="rpm-settings-card rpm-motolab-access-codes" disabled={saving||loading}><legend><Tag size={17}/> Kody rabatowe ({draft.codes.length}/{MAX_MOTOLAB_CODES})</legend><p>Kody 3–32 znaków (A–Z, cyfry, myślnik, podkreślenie), rabat 1–90%, opcjonalny termin ważności do końca dnia UTC. Bez łączenia rabatów. Limity użyć zostaną dodane w checkout.</p>
 {draft.codes.map((c,i)=><div className="rpm-motolab-access-code" key={i}><label>Kod<input aria-label={'Kod '+(i+1)} required maxLength={32} value={c.code} onChange={e=>updateCode(i,{code:e.target.value.toUpperCase()})}/></label><label>Rabat %<input aria-label={'Rabat '+(i+1)} type="number" min={1} max={90} step={1} required value={c.percent||''} onChange={e=>updateCode(i,{percent:Number(e.target.value)})}/></label><label>Okres<select aria-label={'Okres kodu '+(i+1)} value={c.scope} onChange={e=>updateCode(i,{scope:e.target.value==='all'?'all':Number(e.target.value) as MotoLabPeriod})}><option value="all">Oba okresy</option><option value={30}>30 dni</option><option value={365}>365 dni</option></select></label><label>Ważny do<input aria-label={'Ważny do '+(i+1)} type="date" min="2000-01-01" max="2099-12-31" value={c.validThrough??''} onChange={e=>updateCode(i,{validThrough:e.target.value||null})}/></label><label className="rpm-motolab-access-enabled"><input type="checkbox" checked={c.enabled} onChange={e=>updateCode(i,{enabled:e.target.checked})}/> Aktywny w symulacji</label><button type="button" className="outline" aria-label={'Usuń kod '+(i+1)} onClick={()=>{setDraft(d=>d?{...d,codes:d.codes.filter((_,index)=>index!==i)}:d);setNotice('')}}><Trash2 size={16}/> Usuń</button></div>)}
 <button type="button" className="outline" disabled={draft.codes.length>=MAX_MOTOLAB_CODES} onClick={()=>{setDraft(d=>d?{...d,codes:[...d.codes,{code:'',percent:10,scope:'all',enabled:false,validThrough:null}]}:d);setNotice('')}}><Plus size={16}/> Dodaj kod rabatowy</button>
 </fieldset><div className="rpm-motolab-access-actions"><span>{dirty?'Niezapisane zmiany':'Zapisano'}{!parsed?' · Sprawdź poprawność danych':''}</span><button type="button" className="outline" disabled={!dirty||saving||loading} onClick={()=>{setDraft(toDraft(baseline));setError('');setNotice('')}}><RotateCcw size={16}/> Cofnij zmiany</button><button className="primary" disabled={!dirty||!parsed||saving||loading}>{saving?'Zapisywanie…':'Zapisz cennik i kody'}</button></div></form>}
 </main>
}
