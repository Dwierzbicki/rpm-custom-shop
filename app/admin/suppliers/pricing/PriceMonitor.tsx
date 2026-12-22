'use client';
import {useState} from 'react';
import type {compareOffers} from '../../../lib/fmic-price-monitor';

type Audit={discount:string;total:number;errors:number;reduced:number;no_saving:number;
 sample:null|{sku:string;source_price:string;proposed_gross:string;expected:string}[];
 history:{id:string;sku:string;changed_at:string;old_price:string;new_price:string}[]};
const endpoint='/api/admin/suppliers/fmic/monitor';
const currency=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'});
const money=(value:string|number)=>currency.format(Number(value));
const field={width:'100%',minWidth:0,minHeight:44};
export default function PriceMonitor(){
 const [audit,setAudit]=useState<Audit>();
 const [rows,setRows]=useState<ReturnType<typeof compareOffers>>();
 const [sku,setSku]=useState('');
 const [raw,setRaw]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [higher,setHigher]=useState(false);
 async function read(compare=false){
  setBusy(true);setError('');
  if(compare)setRows(undefined);else setAudit(undefined);
  try{
   const res=await fetch(endpoint+(compare?'':'?sku='+encodeURIComponent(sku.trim())),
    compare?{method:'POST',body:raw,cache:'no-store'}:{cache:'no-store'});
   const data=await res.json();
   if(!res.ok)throw Error(data.error||'Błąd odczytu');
   if(compare){setRows(data);setHigher(false)}else setAudit(data);
  }catch(e){setError(e instanceof Error?e.message:'Błąd odczytu')}
  finally{setBusy(false)}
 }
 return <section className="rpm-settings-card" style={{minWidth:0,overflowWrap:'anywhere'}}>
  <h2>Monitor cen FMIC</h2>
  <p>Detal brutto z XML po obniżce, zaokrąglony do najbliższego grosza (pół grosza w górę). Standard RPM to 5%. Odczyt nie zmienia cen.</p>
  <form onSubmit={e=>{e.preventDefault();void read()}}>
   <label className="rpm-settings-field">Historia zmian · dokładny SKU lub puste pole dla wszystkich
    <input style={field} maxLength={120} disabled={busy} value={sku} onChange={e=>{setSku(e.target.value);setAudit(undefined)}}/>
   </label>
   <button className="outline" disabled={busy}>Sprawdź katalog i historię</button>
  </form>
  {busy&&<p role="status">Pobieranie danych…</p>}
  {error&&<p role="alert">{error}</p>}
  {audit&&<>
   <h3>Cały katalog · {audit.total} SKU</h3>
   <p>Obniżka {Number(audit.discount)}% {Number(audit.discount)!==5&&<strong>· inna niż standard RPM</strong>}</p>
   <p>Niezgodne z regułą: {audit.errors} · Cena powyżej dokładnego wyniku przed zaokrągleniem: {audit.reduced} · Bez oszczędności: {audit.no_saving}</p>
   {!!audit.errors&&<details><summary>Pokaż do 20 niezgodności</summary>{audit.sample?.map(r=><p key={r.sku}>{r.sku} · FMIC {money(r.source_price)} · RPM {money(r.proposed_gross)} · oczekiwano {money(r.expected)}</p>)}</details>}
   <h3>Ostatnie zmiany ceny źródłowej · maks. 50</h3>
   {!audit.history.length&&<p>Brak zmian dla tego filtra. Historia obejmuje kolejne importy od uruchomienia monitora.</p>}
   {audit.history.map(r=><p key={r.id}><strong>{r.sku}</strong> · {new Date(r.changed_at).toLocaleString('pl-PL')} · {money(r.old_price)} → {money(r.new_price)} ({Number(r.new_price)>Number(r.old_price)?'+':''}{money(Number(r.new_price)-Number(r.old_price))})</p>)}
  </>}
  <h3>Porównanie z konkurencją</h3>
  <p>Wklej do 500 wierszy bez nagłówka. Sprawdź wariant i liczbę sztuk. Porównujemy ceny brutto w PLN bez dostawy. Dane ofert nie są zapisywane.</p>
  <label className="rpm-settings-field">SKU;sklep;cena brutto
   <textarea style={field} rows={4} disabled={busy} placeholder="ABC-123;Sklep A;149,90" value={raw} onChange={e=>{setRaw(e.target.value);setRows(undefined)}}/>
  </label>
  <button className="primary" disabled={busy||!raw.trim()} onClick={()=>void read(true)}>Porównaj ceny</button>
  {rows&&<>
   <p role="status">Oferty: {rows.length} · Brak dopasowania: {rows.filter(r=>!r.product).length} · RPM drożej: {rows.filter(r=>(r.delta??0)>0).length}</p>
   <label><input type="checkbox" checked={higher} onChange={e=>setHigher(e.target.checked)}/> Tylko droższe w RPM</label>
   {rows.filter(r=>!higher||(r.delta??0)>0).map((r,i)=><p key={i}>
    <strong>{r.sku}</strong> · {r.shop} {money(r.cents/100)} · {r.product&&r.delta!==null?
     <>RPM {money(r.product.proposed_gross)} {!r.product.available&&'(niedostępny)'} · <strong>{r.delta===0?'Tyle samo':(r.delta>0?'Drożej o ':'Taniej o ')+money(Math.abs(r.delta)/100)}</strong></>:'Brak SKU w aktualnym XML'}
   </p>)}
  </>}
 </section>
}
