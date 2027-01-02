'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useUnsavedChanges} from '../power-guides/useUnsavedChanges';
import type {ShopAvailability} from '../../../lib/shop-availability';
export default function AvailabilityPage(){
 const [value,setValue]=useState<ShopAvailability|null>(null),[baseline,setBaseline]=useState<ShopAvailability|null>(null);
 const [active,setActive]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const dirty=!!value&&!!baseline&&(value.shopEnabled!==baseline.shopEnabled||value.configuratorEnabled!==baseline.configuratorEnabled);
 useUnsavedChanges(dirty);
 useEffect(()=>{fetch('/api/admin/settings/availability',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);setValue(d.availability);setBaseline(d.availability);setActive(d.active===true)}).catch(e=>setError(e.message||'Błąd odczytu')).finally(()=>setLoading(false))},[]);
 const patch=(key:keyof ShopAvailability,enabled:boolean)=>{setValue(v=>v?{...v,[key]:enabled}:null);setNotice('')};
 async function save(e:React.FormEvent){e.preventDefault();if(!active||!value||!dirty||saving)return;setSaving(true);setError('');setNotice('');try{
  const r=await fetch('/api/admin/settings/availability',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({availability:value})});
  const d=await r.json();if(!r.ok)throw Error(d.error);setValue(d.availability);setBaseline(d.availability);setNotice('Zapisano dostępność sklepu.');
 }catch(e){setError(e instanceof Error?e.message:'Błąd zapisu')}finally{setSaving(false)}}
 return <main className="admin-page rpm-settings-page">
  <div className="admin-top"><div><Link href="/admin/settings" className="admin-back">← Wszystkie ustawienia</Link><span className="eyebrow">RPM CUSTOM / USTAWIENIA</span><h1>Dostępność sklepu</h1><p>Niezależnie udostępniaj sprzedaż sklepową i konfigurator kolektorów.</p></div></div>
  {loading?<p role="status">Ładowanie…</p>:value&&baseline?<form className="rpm-settings-card" onSubmit={save}>
   {!active&&<p role="alert" className="rpm-shipping-note">Tryb dostępności nieaktywny na serwerze. Nadal obowiązuje dotychczasowa blokada.</p>}
   <h2>Publiczny dostęp klientów</h2>
   <div className="rpm-settings-toggles rpm-availability-toggles">
    <label><input type="checkbox" role="switch" checked={value.shopEnabled} disabled={!active||saving} onChange={e=>patch('shopEnabled',e.target.checked)}/> Sprzedaż sklepowa — {value.shopEnabled?'ON':'OFF'}</label>
    <p className="rpm-shipping-note">Przy wyłączonej sprzedaży strona główna działa bez katalogu, koszyka i zamówień. Bezpośrednie linki sklepowe pokazują komunikat o budowie.</p>
    <label><input type="checkbox" role="switch" checked={value.configuratorEnabled} disabled={!active||saving} onChange={e=>patch('configuratorEnabled',e.target.checked)}/> Konfigurator kolektorów — {value.configuratorEnabled?'ON':'OFF'}</label>
    <p className="rpm-shipping-note">Gdy sklep jest zamknięty, konfigurator pozwala wysłać zapytanie do panelu RPM.</p>
   </div>
   <p className="rpm-shipping-note">Stan zapisany: sklep {baseline.shopEnabled?'ON':'OFF'} · konfigurator {baseline.configuratorEnabled?'ON':'OFF'}. Zmiana nie uruchamia płatności online ani integracji dostawców.</p>
   <button className="primary" disabled={!active||!dirty||saving}>{saving?'Zapisywanie…':'Zapisz ustawienia'}</button>
   {notice&&<p role="status" className="rpm-settings-success">{notice}</p>}
  </form>:null}
  {error&&<p role="alert" className="rpm-settings-error">{error}</p>}
 </main>
}
