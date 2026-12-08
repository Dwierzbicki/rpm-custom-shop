'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import OrderStatusMailPreviews from './OrderStatusMailPreviews';
import NotificationQueue from './NotificationQueue';
import CustomerMailPreviews from './CustomerMailPreviews';
type Order={id:string;name:string;language:'pl'|'en'};
type Preview={to:string;subject:string;text:string;html:string};
export default function EmailsPage(){
 const [tab,setTab]=useState('queue'),[requested,setRequested]=useState('');
 useEffect(()=>{const id=new URLSearchParams(location.search).get('orderId');if(id){setRequested(id);setTab('manual')}},[]);
 return <main className="admin-page rpm-settings-page">
  <div className="admin-top"><div><Link href="/admin/orders" className="admin-back">← Zamówienia</Link><span className="eyebrow">RPM CUSTOM / BACK OFFICE</span><h1>Centrum wiadomości</h1><p>Kolejka automatycznych wiadomości i podglądy szablonów.</p></div></div>
  <nav className="rpm-admin-card-tabs" aria-label="Centrum wiadomości">{[['queue','Kolejka'],['manual','Podgląd zamówienia'],['orders','Szablony zamówień'],['accounts','Szablony My RPM']].map(([key,label])=><button key={key} className="outline" aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
  {tab==='queue'&&<NotificationQueue/>}
  {tab==='manual'&&<ManualPreview requested={requested}/>}
  {tab==='orders'&&<OrderStatusMailPreviews/>}
  {tab==='accounts'&&<CustomerMailPreviews/>}
 </main>;
}

function ManualPreview({requested}:{requested:string}){
 const [orders,setOrders]=useState<Order[]>([]),[selected,setSelected]=useState<Order|null>(null),[page,setPage]=useState(1),[search,setSearch]=useState(''),[hasMore,setHasMore]=useState(false),[listBusy,setListBusy]=useState(false),[listError,setListError]=useState('');
 const [language,setLanguage]=useState<'pl'|'en'>('pl'),[preview,setPreview]=useState<Preview|null>(null),[mode,setMode]=useState('mock'),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const id=selected?.id??'',choices=selected&&!orders.some(o=>o.id===selected.id)?[selected,...orders]:orders;
 useEffect(()=>{const c=new AbortController();setListBusy(true);setListError('');setOrders([]);setHasMore(false);const timer=setTimeout(async()=>{try{const params=new URLSearchParams({view:'summary',page:String(page),q:search});const r=await fetch('/api/admin/orders?'+params,{cache:'no-store',signal:c.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd pobierania zamówień');if(!c.signal.aborted){setOrders(d.orders);setHasMore(d.hasMore===true)}}catch(e){if(!c.signal.aborted)setListError(e instanceof Error?e.message:'Błąd pobierania')}finally{if(!c.signal.aborted)setListBusy(false)}},search?250:0);return()=>{clearTimeout(timer);c.abort()}},[page,search]);
 useEffect(()=>{if(!requested)return;const c=new AbortController();fetch('/api/admin/orders?view=summary&id='+encodeURIComponent(requested),{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok||!d.orders?.[0])throw Error(d.error||'Nie znaleziono zamówienia z odnośnika.');if(!c.signal.aborted){setSelected(d.orders[0]);setLanguage(d.orders[0].language)}}).catch(e=>{if(!c.signal.aborted)setListError(e.message)});return()=>c.abort()},[requested]);
 useEffect(()=>{setPreview(null);setError('');setLoading(false);if(!id)return;const c=new AbortController();setLoading(true);fetch('/api/admin/emails?id='+encodeURIComponent(id)+'&language='+language,{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd podglądu');if(!c.signal.aborted){setPreview(d.preview);setMode(d.mode)}}).catch(e=>{if(!c.signal.aborted)setError(e.message)}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()},[id,language]);
 return <section className="rpm-settings-card"><h2>Podgląd wiadomości</h2>
   <div className="rpm-settings-grid">
    <label className="rpm-settings-field">Szukaj zamówienia<input value={search} maxLength={120} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Numer, klient, produkt"/></label>
    <label className="rpm-settings-field">Zamówienie<select aria-label="Zamówienie" value={id} onChange={e=>{const order=choices.find(o=>o.id===e.target.value);setSelected(order??null);setLanguage(order?.language??'pl')}}><option value="">Wybierz zamówienie</option>{choices.map(o=><option key={o.id} value={o.id}>#{o.id} — {o.name}</option>)}</select></label>
    <div className="rpm-customer-actions"><button className="outline" disabled={listBusy||page===1} onClick={()=>setPage(p=>p-1)}>Wstecz</button><span>Strona {page}</span><button className="outline" disabled={listBusy||!hasMore} onClick={()=>setPage(p=>p+1)}>Dalej</button></div>
    <label className="rpm-settings-field">Język<select value={language} onChange={e=>setLanguage(e.target.value as 'pl'|'en')}><option value="pl">Polski</option><option value="en">Angielski</option></select></label>
   </div>
   <p className="muted">Tryb: <strong>{mode.toUpperCase()}</strong>. Podgląd nie uruchamia wysyłki. Dane przelewu pochodzą z aktualnych ustawień płatności.</p>
   {listError&&<p role="alert" className="admin-warning">{listError}</p>}{error&&<p role="alert" className="admin-warning">{error}</p>}
   {loading&&<p>Generowanie podglądu…</p>}
   {preview&&!loading&&<div style={{marginTop:20}}>
    <p><strong>Do:</strong> {preview.to}</p><p><strong>Temat:</strong> {preview.subject}</p>
    <div style={{display:'flex',gap:12,flexWrap:'wrap',margin:'14px 0'}}>
     <button className="outline" type="button" onClick={()=>void navigator.clipboard.writeText(preview.text)}>Kopiuj treść</button>
     <button className="outline" type="button" onClick={()=>void navigator.clipboard.writeText(preview.html)}>Kopiuj HTML</button>
    </div>
    <div style={{border:'1px solid #ddd',borderRadius:12,padding:20,background:'#fff',color:'#222'}}>
     <h2 style={{color:'#111'}}>RPM CUSTOM</h2>
     <h3>{preview.subject}</h3>
     <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontFamily:'Arial,sans-serif',lineHeight:1.7}}>{preview.text}</pre>
    </div>
   </div>}
  </section>

}
