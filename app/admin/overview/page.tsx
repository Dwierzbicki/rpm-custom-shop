'use client';
import {useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import SystemHealth from './SystemHealth';
import {Package,ShoppingBag,FileText,ArrowRight,RefreshCw,Settings,ClipboardList} from 'lucide-react';
type Counts=Record<string,number>;
type Control={enabled:boolean;heartbeat:string|null;last_error:string|null;next_request_at?:string|null};
type Summary={catalog:{total:number;visible:number;available:number;updated_at:string}|null;images:Counts|null;imageControl:Control|null;descriptions:{fetched:number;stale:number;latest:string|null}|null;published:{assigned:number;published:number}|null;descriptionQueue:Counts|null;descriptionControl:Control|null;verified:{total:number}|null;quotes:Counts|null;orders:Counts|null;checkedAt:string;descriptionAllowed:boolean};
const fmt=(n:number|undefined|null)=>n==null?'—':n.toLocaleString('pl-PL');
const date=(d:string|null|undefined)=>d?new Date(d).toLocaleString('pl-PL'):'—';
function Metric({label,value}:{label:string;value:number|null|undefined}){return <div><small>{label}</small><strong>{fmt(value)}</strong></div>}
export default function Overview(){
 const [data,setData]=useState<Summary|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const refresh=useRef<()=>void>(()=>{});
 useEffect(()=>{let active=true;let timer:ReturnType<typeof setTimeout>;const controller=new AbortController();let running=false;async function poll(){if(!active||running)return;clearTimeout(timer);running=true;setBusy(true);try{const r=await fetch('/api/admin/overview',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Nie udało się odczytać pulpitu.');const d=await r.json();if(active){setData(d);setError('')}}catch(e){if(active)setError(e instanceof Error?e.message:'Błąd odczytu')}finally{running=false;if(active){setBusy(false);timer=setTimeout(poll,60000)}}}refresh.current=()=>void poll();void poll();return()=>{active=false;controller.abort();clearTimeout(timer);refresh.current=()=>{}}},[]);
 return <main className="admin-page rpm-admin-overview rpm-operational-overview"><div className="admin-top"><div><span className="eyebrow">RPM CUSTOM / BACK OFFICE</span><h1>Pulpit sklepu</h1><p>Katalog, automatyzacja i obsługa klienta w jednym miejscu.</p></div><div className="admin-toolbar"><small className="muted">Dane: {date(data?.checkedAt)}</small><button className="outline" disabled={busy} onClick={()=>refresh.current()}><RefreshCw size={16}/> Odśwież</button></div></div>
 <p className="rpm-dashboard-status" role="status">{error?error+(data?' — ostatni poprawny odczyt.':''):busy?'Odświeżanie danych…':'Dane aktualne'}</p>
 <div className="rpm-admin-overview-grid">
 <div className="rpm-overview-stat"><ShoppingBag size={23}/><span>Nowe zamówienia</span><strong>{data?.orders?fmt(data.orders.new??0):'—'}</strong><Link href="/admin/orders">Obsłuż zamówienia <ArrowRight size={15}/></Link></div>
 <div className="rpm-overview-stat"><ClipboardList size={23}/><span>Nowe zapytania</span><strong>{data?.quotes?fmt(data.quotes.new??0):'—'}</strong><Link href="/admin/quote-requests">Obsłuż zapytania <ArrowRight size={15}/></Link></div>
 <div className="rpm-overview-stat"><ShoppingBag size={23}/><span>W realizacji</span><strong>{data?.orders?fmt((data.orders.confirmed??0)+(data.orders.processing??0)):'—'}</strong><Link href="/admin/orders">Zamówienia <ArrowRight size={15}/></Link></div>
 </div>
 <section className="rpm-overview-section"><h2>Wymaga uwagi</h2><div className="rpm-admin-price-map rpm-dashboard-attention">{data?.imageControl?.last_error&&<article><strong>Audyt zdjęć — ostatni błąd</strong><Link href="/admin/image-audit">Sprawdź kolejkę</Link></article>}{data?.descriptionControl?.last_error&&<article><strong>Opisy — ostatni błąd</strong><Link href="/admin/product-descriptions?mode=auto">Sprawdź kolejkę</Link></article>}<article><strong>Opisy oczekujące / do weryfikacji</strong><p className="rpm-dashboard-count">{data?.descriptionQueue?fmt((data.descriptionQueue.pending??0)+(data.descriptionQueue.review??0)):'—'}</p><Link className="outline" href="/admin/product-descriptions?mode=auto">Centrum jakości</Link></article><article><strong>Stan sprzedaży FMIC</strong><p>Zapytania ofertowe; automatyczny checkout FMIC nie jest aktywny.</p><Link className="outline" href="/admin/suppliers/pricing">Ceny i marże</Link></article></div></section>
 <SystemHealth/>
 <section className="rpm-overview-section"><h2>Bezpieczeństwo klientów</h2><p>Rejestracja, logowanie, blokady prób i błędy poczty.</p><Link className="outline" href="/admin/customers">Użytkownicy</Link> <Link className="outline" href="/admin/customer-security">Logi bezpieczeństwa kont</Link></section>
 <details className="rpm-overview-section rpm-admin-fold"><summary>Stan katalogu i automatyzacji</summary><div className="rpm-admin-supplier-kpis"><Metric label="Wszystkie rekordy" value={data?.catalog?.total}/><Metric label="Widoczne" value={data?.catalog?.visible}/><Metric label="Dostępne wg XML" value={data?.catalog?.available}/><Metric label="Opisy opublikowane" value={data?.published?.published}/><Metric label="Zweryfikowane specyfikacje RPM" value={data?.verified?.total}/></div><p>Ostatni import: {date(data?.catalog?.updated_at)}.</p><div className="rpm-admin-quick-actions"><Link className="outline" href="/admin/suppliers/fmic?tab=imports">Import XML</Link><Link className="outline" href="/admin/variants">Warianty</Link><Link className="outline" href="/admin/product-descriptions">Centrum jakości</Link></div></details>
 </main>
}
