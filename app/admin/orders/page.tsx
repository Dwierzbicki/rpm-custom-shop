'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {workshopSheet} from '../../lib/workshop-sheet';
import ProcurementPanel from './ProcurementPanel';
import {hasUnsavedChanges} from '../settings/power-guides/useUnsavedChanges';
import {RefreshCw,Package,Search,CheckCircle2,Truck,CreditCard,Clock} from 'lucide-react';
import OrderNotifications from './OrderNotifications';
import {statusLabels as labels,paymentLabels,paymentState,nextStatuses,workflowState,canRecordPayment,canRecordRefund,type WorkflowCustomer,type PaymentState} from '../../lib/order-lifecycle';
type OrderItem={productId:number;sku:string;name:string;qty:number;unitPrice:number;options:Record<string,string>};
type Customer=WorkflowCustomer&{name:string;email:string;city:string;postalCode:string;address:string;shipping?:{method:string;cost:number}};
type Order={id:string;customer:Customer;items:OrderItem[];total:number;status:string;created_at:string};

type OrderSummary={id:string;name:string;payment:PaymentState;total:number;status:string;created_at:string};
const money=(n:number)=>new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(n);
export default function OrdersAdmin(){
 const [orders,setOrders]=useState<OrderSummary[]>([]),[selected,setSelected]=useState<Order|null>(null);
 const [page,setPage]=useState(1),[hasMore,setHasMore]=useState(false),[reload,setReload]=useState(0),[initialized,setInitialized]=useState(false);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(''),[conflict,setConflict]=useState(false);
 const [detailTab,setDetailTab]=useState('summary'),[procurementOpened,setProcurementOpened]=useState(false);
 const [statusFilter,setStatusFilter]=useState('all'),[search,setSearch]=useState(''),[expanded,setExpanded]=useState<string|null>(null);
 useEffect(()=>{const params=new URLSearchParams(location.search),id=params.get('orderId');if(id){setExpanded(id);setDetailTab(params.get('tab')==='communication'?'communication':'summary')}setInitialized(true)},[]);
 useEffect(()=>{if(!initialized||expanded)return;const controller=new AbortController();setLoading(true);setError('');setOrders([]);setHasMore(false);const timer=setTimeout(async()=>{try{const params=new URLSearchParams({view:'summary',page:String(page),status:statusFilter,q:search});const r=await fetch('/api/admin/orders?'+params,{cache:'no-store',signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd pobierania');if(!controller.signal.aborted){setOrders(d.orders);setHasMore(d.hasMore===true)}}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Błąd pobierania')}finally{if(!controller.signal.aborted)setLoading(false)}},search?250:0);return()=>{clearTimeout(timer);controller.abort()}},[initialized,expanded,page,statusFilter,search,reload]);
 useEffect(()=>{if(!initialized||!expanded)return;const controller=new AbortController();setSelected(null);setConflict(false);setLoading(true);setError('');fetch('/api/admin/orders?id='+encodeURIComponent(expanded),{cache:'no-store',signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok||!d.orders?.[0])throw Error(d.error||'Nie znaleziono zamówienia');if(!controller.signal.aborted)setSelected(d.orders[0])}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Błąd pobierania')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});return()=>controller.abort()},[initialized,expanded,reload]);
 function back(){if(hasUnsavedChanges()&&!window.confirm('Porzucić niezapisane zmiany zaopatrzenia?'))return;history.replaceState(null,'','/admin/orders');setExpanded(null);setSelected(null);setProcurementOpened(false)}
 async function changeStatus(order:Order,action:Record<string,unknown>){if(conflict||saving)return false;setSaving(order.id);setError('');try{const response=await fetch('/api/admin/orders',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:order.id,revision:workflowState(order.customer).revision,expectedStatus:order.status,...action})});const data=await response.json();if(!response.ok){if(response.status===409)setConflict(true);throw Error(data.error||'Nie udało się zapisać')}setSelected(data.order);return true}catch(e){setError(e instanceof Error?e.message:'Błąd zapisu');return false}finally{setSaving('')}}

 return <main className="admin-page rpm-orders-page"><div className="admin-top"><div><h1>{selected?'Zamówienie #'+selected.id:'Zamówienia'}</h1><p>{selected?new Date(selected.created_at).toLocaleString('pl-PL'):'Obsługa zamówień i realizacji'}</p></div><div className="admin-toolbar">{expanded?<button className="outline" disabled={!!saving} onClick={back}>← Wróć do listy</button>:<button className="outline" disabled={loading} onClick={()=>setReload(x=>x+1)}><RefreshCw size={16}/> Odśwież</button>}</div></div>{error&&<p role="alert" className="admin-warning">{error}</p>}{conflict&&selected&&<button type="button" className="outline" disabled={!!saving} onClick={()=>setReload(x=>x+1)}>Wczytaj aktualną wersję zamówienia</button>}
 {selected?<section className="rpm-settings-card"><div className="rpm-power-section-heading"><h2>{selected.customer.name}</h2>{typeof selected.customer.accountId==='string'&&<Link className="outline" href={'/admin/customers?id='+encodeURIComponent(selected.customer.accountId)}>Konto My RPM</Link>}<strong>{money(selected.total)}</strong><span>{labels[selected.status]??selected.status}</span></div><nav className="rpm-admin-card-tabs">{[['summary','Podsumowanie'],['items','Produkty'],['procurement','Zaopatrzenie'],['communication','Komunikacja'],['history','Historia']].map(([key,label])=><button type="button" className="outline" key={key} aria-pressed={detailTab===key} onClick={()=>{setDetailTab(key);if(key==='procurement')setProcurementOpened(true)}}>{label}</button>)}</nav>
 {detailTab==='summary'&&<OrderWorkflow key={selected.id} order={selected} busy={!!saving||conflict} save={action=>changeStatus(selected,action)}/>}
 {detailTab==='history'&&<div className="rpm-order-history"><h3>Historia zmian</h3><div className="rpm-order-event"><Clock size={17}/><div><strong>Utworzenie rekordu zamówienia</strong><small>{new Date(selected.created_at).toLocaleString('pl-PL')}</small></div></div>{workflowState(selected.customer).history.map((event,i)=><div className="rpm-order-event" key={i}><CheckCircle2 size={17}/><div><strong>{event.action==='payment'?'Płatność':'Realizacja'}: {event.action==='payment'?paymentLabels[event.from as keyof typeof paymentLabels]??event.from:labels[event.from]??event.from} → {event.action==='payment'?paymentLabels[event.to as keyof typeof paymentLabels]??event.to:labels[event.to]??event.to}</strong><small>{new Date(event.at).toLocaleString('pl-PL')} · Administrator</small>{event.note&&<p>{event.note}</p>}</div></div>)}{!workflowState(selected.customer).history.length&&<p className="muted">Brak zapisanych zmian od momentu wdrożenia historii. Starsze operacje nie są odtwarzane.</p>}</div>}
 {detailTab==='items'&&<WorkshopPrint key={selected.id} order={selected} blocked={!!saving||conflict}/>}
 {detailTab==='items'&&<div className="rpm-admin-table"><table><thead><tr><th>Produkt</th><th>Ilość</th><th>Cena jednostkowa</th></tr></thead><tbody>{selected.items.map((i,n)=><tr key={n}><td><strong>{i.name}</strong><small>{i.sku}</small>{Object.entries(i.options??{}).map(([k,v])=><small key={k}>{k}: {v}</small>)}</td><td>{i.qty}</td><td>{money(i.unitPrice)}</td></tr>)}</tbody></table></div>}
 {procurementOpened&&<div hidden={detailTab!=='procurement'}><ProcurementPanel key={selected.id} orderId={selected.id} orderStatus={selected.status}/></div>}
 {detailTab==='communication'&&<><OrderNotifications key={selected.id} orderId={selected.id}/><p>Podgląd ręcznej wiadomości nie uruchamia wysyłki.</p><Link className="outline" href={'/admin/emails?orderId='+encodeURIComponent(selected.id)}>Przygotuj wiadomość</Link></>}
 </section>:expanded?<section className="rpm-settings-card">{loading?<p role="status">Ładowanie zamówienia…</p>:<button className="outline" onClick={()=>setReload(x=>x+1)}>Ponów pobieranie</button>}</section>:<section className="rpm-settings-card"><div className="rpm-admin-list-filters"><label className="admin-search"><span>Szukaj zamówienia</span><span className="rpm-admin-search-control"><Search size={16} aria-hidden="true"/><input value={search} maxLength={120} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Numer, klient, produkt"/></span></label><select aria-label="Status" value={statusFilter} onChange={e=>{setStatusFilter(e.target.value);setPage(1)}}><option value="all">Wszystkie statusy</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div><div className="rpm-admin-list-status" role="status">{loading?'Ładowanie zamówień…':error?'Nie udało się pobrać listy':orders.length+' zamówień na stronie '+page}</div><div className="rpm-admin-table" aria-busy={loading} data-loading={loading}><table><colgroup><col className="rpm-table-number"/><col className="rpm-table-customer"/><col className="rpm-table-money"/><col className="rpm-table-state"/><col className="rpm-table-action"/></colgroup><thead><tr><th>Zamówienie</th><th>Klient</th><th>Wartość</th><th>Status</th><th></th></tr></thead><tbody>{loading&&!orders.length?Array.from({length:3},(_,i)=><tr className="rpm-table-loading" key={i} aria-hidden="true">{Array.from({length:5},(_,j)=><td key={j}><span className="rpm-table-skeleton"/></td>)}</tr>):orders.map(o=><tr key={o.id}><td><strong>#{o.id}</strong><small>{new Date(o.created_at).toLocaleString('pl-PL')}</small></td><td>{o.name}</td><td>{money(o.total)}</td><td>{labels[o.status]??o.status}<small>{paymentLabels[o.payment]}</small></td><td><button className="outline" disabled={loading} onClick={()=>{setExpanded(o.id);setDetailTab('summary');setProcurementOpened(false)}}>Otwórz</button></td></tr>)}{!loading&&!error&&!orders.length&&<tr><td colSpan={5} className="rpm-table-empty">Brak zamówień spełniających filtry.</td></tr>}</tbody></table></div><div className="rpm-customer-actions"><button className="outline" disabled={loading||page===1} onClick={()=>setPage(p=>p-1)}>Wstecz</button><span>Strona {page}</span><button className="outline" disabled={loading||!hasMore} onClick={()=>setPage(p=>p+1)}>Dalej</button></div></section>}</main>
}

function OrderWorkflow({order,busy,save}:{order:Order;busy:boolean;save:(action:Record<string,unknown>)=>Promise<boolean>}){
 const [action,setAction]=useState(''),[note,setNote]=useState(''),[leadTime,setLeadTime]=useState(''),[carrier,setCarrier]=useState(''),[tracking,setTracking]=useState(''),[verified,setVerified]=useState(false),[amount,setAmount]=useState('');
 const payment=paymentState(order.customer),life=workflowState(order.customer),allowed=nextStatuses(order);
 const select=(value:string)=>{setAction(value);setNote('');setLeadTime('');setCarrier('');setTracking('');setVerified(false);setAmount('')};
 async function submit(e:React.FormEvent){e.preventDefault();if(!action||busy)return;
  const result=await save(action==='paid'||action==='refunded'?{action:'payment',target:action,note,verified,amount:Number(amount)}:{action:'status',target:action,note,leadTime,carrier,tracking,accepted:verified});
  if(result)select('');
 }
 const steps=['new','confirmed','processing',...(order.customer.shipping?.method==='pickup'?[]:['shipped']),'completed'];
 const payAvailable=canRecordPayment(order);
 const refundAvailable=canRecordRefund(order);
 return <div className="rpm-order-workflow">
  <div className="rpm-order-progress" aria-label="Etapy realizacji">{steps.map((step,i)=><div key={step} className={order.status===step?'is-current':order.status!=='cancelled'&&steps.indexOf(order.status)>i?'is-done':''}><span>{i+1}</span><small>{labels[step]}</small></div>)}</div>
  {order.status==='cancelled'&&<p role="status">Zamówienie anulowane.</p>}
  <div className="rpm-order-workflow-grid">
   <section><h3><Package size={18}/> Klient i realizacja</h3><p><a href={'mailto:'+order.customer.email}>{order.customer.email}</a></p><p>{order.customer.address}, {order.customer.postalCode} {order.customer.city}</p><p>Dostawa: {order.customer.shipping?.method==='pickup'?'Odbiór osobisty':order.customer.shipping?.method==='courier'?'Kurier':'Nie zapisano'}{order.customer.shipping&&' · '+money(order.customer.shipping.cost)}</p>{life.leadTime&&<p>Termin: <strong>{life.leadTime}</strong></p>}{life.acceptedAt&&<p>Akceptacja odnotowana: {new Date(life.acceptedAt).toLocaleString('pl-PL')}</p>}{life.carrier&&<p>Przesyłka: <strong>{life.carrier} · {life.tracking}</strong></p>}</section>
   <section><h3><CreditCard size={18}/> Płatność</h3><strong className="rpm-order-amount">{money(order.total)}</strong><p>{paymentLabels[payment]} · {order.customer.payment?.method==='bank_transfer'?'Przelew':order.customer.payment?.method==='pay_on_pickup'?'Przy odbiorze':'Metoda nieustalona'}</p><small>Wpłaty i zwroty są potwierdzane ręcznie na podstawie rzeczywistych rozliczeń.</small></section>
  </div>
  <div className="rpm-order-actions"><h3>Następna operacja</h3><div className="rpm-order-action-buttons">{allowed.map(target=><button type="button" className={action===target?'primary':'outline'} key={target} disabled={busy} onClick={()=>select(target)}>{target==='confirmed'?'Potwierdź warunki':target==='processing'?'Rozpocznij realizację':target==='shipped'?'Zapisz wysyłkę':target==='completed'?'Zakończ zamówienie':'Anuluj'}</button>)}{payAvailable&&<button type="button" className={action==='paid'?'primary':'outline'} disabled={busy} onClick={()=>select('paid')}>Potwierdź wpłatę</button>}{refundAvailable&&<button type="button" className={action==='refunded'?'primary':'outline'} disabled={busy} onClick={()=>select('refunded')}>Odnotuj pełny zwrot</button>}</div>
  {!allowed.length&&!payAvailable&&!refundAvailable&&<p className="muted">Brak dostępnych kolejnych operacji. Sprawdź status płatności lub realizacji.</p>}
  {action&&<form className="rpm-order-action-form" onSubmit={submit}>
   {action==='confirmed'&&<><label className="rpm-settings-field">Termin realizacji<input required maxLength={120} value={leadTime} onChange={e=>setLeadTime(e.target.value)} placeholder="Np. 3 tygodnie od wpłaty"/></label><label className="rpm-settings-field">Źródło akceptacji i uzgodnione warunki<textarea required maxLength={1000} rows={3} value={note} onChange={e=>setNote(e.target.value)} placeholder="Np. e-mail z datą, potwierdzona konfiguracja i kwota"/></label><label><input type="checkbox" required checked={verified} onChange={e=>setVerified(e.target.checked)}/> Klient zaakceptował ostateczne warunki, w tym łączną cenę {money(order.total)}.</label></>}
   {action==='shipped'&&<><label className="rpm-settings-field">Przewoźnik<input required maxLength={120} value={carrier} onChange={e=>setCarrier(e.target.value)}/></label><label className="rpm-settings-field">Numer przesyłki<input required maxLength={160} value={tracking} onChange={e=>setTracking(e.target.value)}/></label></>}
   {(action==='paid'||action==='refunded')&&<><label className="rpm-settings-field">{action==='paid'?'Otrzymana kwota PLN':'Zwrócona kwota PLN'}<input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label>{action==='refunded'&&<p>Odnotuj wyłącznie rzeczywiście wykonany pełny zwrot {money(order.total)}. Status realizacji i historia wysyłki pozostaną bez zmian. Częściowe zwroty wymagają osobnej obsługi.</p>}<label className="rpm-settings-field">Odniesienie do operacji / notatka<textarea required maxLength={1000} rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label><label><input type="checkbox" required checked={verified} onChange={e=>setVerified(e.target.checked)}/> {action==='paid'?'Potwierdzam otrzymanie pełnej wpłaty.':'Potwierdzam wykonanie pełnego zwrotu.'}</label></>}
   {action==='cancelled'&&<label className="rpm-settings-field">Powód anulowania<textarea required maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>}
   <p className="muted">Operacja zapisze historię i zleci powiadomienie e-mail zgodnie z konfiguracją wysyłki. Nie wykona przelewu, zwrotu ani operacji bankowej.</p>
   <div className="rpm-order-action-buttons"><button type="submit" className="primary" disabled={busy}>{busy?'Zapisywanie…':'Zapisz operację'}</button><button type="button" className="outline" disabled={busy} onClick={()=>select('')}>Wróć</button></div>
  </form>}</div>
 </div>
}

function WorkshopPrint({order,blocked}:{order:Order;blocked:boolean}){
 const {acceptedAt,revision}=workflowState(order.customer);
 const sheets=workshopSheet({id:order.id,status:order.status,acceptedAt,revision,items:order.items});
 const [message,setMessage]=useState('');
 if(!sheets)return null;
 function print(){
  if(!sheets||blocked)return;
  const popup=window.open('','_blank');
  if(!popup){setMessage('Zezwól na otwarcie okna wydruku i spróbuj ponownie.');return}
  popup.opener=null;
  setMessage('');
  const doc=popup.document;
  doc.documentElement.lang='pl';
  doc.title='RPM Custom – karta warsztatowa';
  const style=doc.createElement('style');
  style.textContent='@page{size:A4;margin:16mm}body{font:16px/1.45 Arial,sans-serif;color:#111;overflow-wrap:anywhere}article{max-width:680px;margin:20px auto}article+article{break-before:page;border-top:2px solid;padding-top:20px}p{border-bottom:1px solid #ccc;padding-bottom:8px;break-inside:avoid}h2{font-size:18px;margin-top:24px}@media print{button{display:none}}';
  doc.head.append(style);
  const button=doc.createElement('button');button.textContent='Drukuj / zapisz PDF';button.onclick=()=>popup.print();doc.body.append(button);
  for(const sheet of sheets){
   const page=doc.createElement('article');doc.body.append(page);
   const add=(tag:string,text:string)=>{const el=doc.createElement(tag);el.textContent=text;page.append(el)};
   add('strong','RPM CUSTOM  /  KARTA WARSZTATOWA  /  '+sheet.reference);
   add('h1',sheet.title);add('p',sheet.sku+' · '+sheet.qty+' szt.');
   for(const [label,value] of sheet.options)add('p',label+' — '+value);
   add('h2','Kontrola przed wykonaniem');
   add('p','□ Aktualna rewizja i zgoda na wykonanie sprawdzone w panelu');
   add('p','□ Silnik i nadwozie    □ Położenie turbo    □ Flansza i wastegate');
   add('p','□ Notatki EGT    □ Izolacja    □ Uzgodnienia indywidualne');
   add('h2','Odbiór warsztatowy');
   add('p','□ Kontrola jakości    □ Kompletność zestawu');
   add('p','Wykonał ____________________    Sprawdził ____________________');
   add('small','Wydruk nie potwierdza płatności ani nie zmienia statusu zamówienia.');
  }
 }
 return <div><button type="button" className="outline" disabled={blocked} onClick={print}>Karta warsztatowa kolektora</button>{message&&<p role="status">{message}</p>}</div>;
}
