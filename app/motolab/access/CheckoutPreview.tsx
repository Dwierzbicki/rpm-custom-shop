'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,LockKeyhole,ArrowLeft} from 'lucide-react';
import Link from 'next/link';
import OrderDraftHistory from './OrderDraftHistory';
import {MOTOLAB_TOOLS,authPageHref} from '../../lib/motolab-tools';
import type {MotoLabPeriod} from '../../lib/motolab-commercial';
import type {MotoLabQuote} from '../../lib/motolab-checkout';
import {useStorefrontLanguage} from '../../components/storefront/hooks/useStorefrontLanguage';
type Offer={period:MotoLabPeriod;grossMinor:number};
const endpoint='/api/account/motolab/checkout';
export default function CheckoutPreview(){
 const {lang}=useStorefrontLanguage(),tr=(pl:string,en:string)=>lang==='en'?en:pl;
 const [draftPilot,setDraftPilot]=useState(false);
 const [offers,setOffers]=useState<Offer[]>([]),[period,setPeriod]=useState<MotoLabPeriod>(30),[code,setCode]=useState(''),[quote,setQuote]=useState<MotoLabQuote|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const request=useRef<AbortController|null>(null);
 const money=(minor:number)=>new Intl.NumberFormat(lang==='en'?'en-GB':'pl-PL',{style:'currency',currency:'PLN'}).format(minor/100);
 useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('');setOffers([]);setQuote(null);setDraftPilot(false);
  fetch(endpoint,{cache:'no-store',signal:controller.signal}).then(async r=>{if(r.status===401){location.replace(authPageHref('/login','/motolab/access'));return null}if(!r.ok)throw Error('load');return r.json()}).then(data=>{if(data&&!controller.signal.aborted&&Array.isArray(data.offers)){setOffers(data.offers);setDraftPilot(data.draftPilot===true)}}).catch(()=>{if(!controller.signal.aborted)setError('load')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>{controller.abort();request.current?.abort()}
 },[retry]);
 async function calculate(e:React.FormEvent){
  e.preventDefault();if(busy||loading||!offers.length)return;
  const controller=new AbortController();request.current=controller;setBusy(true);setError('');setQuote(null);
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({period,code}),signal:controller.signal});
   if(r.status===401){location.replace(authPageHref('/login','/motolab/access'));return}
   if(!r.ok)throw Error(r.status===429?'rate':r.status===400?'input':'quote');
   const data=await r.json();if(!controller.signal.aborted){setOffers(data.offers);setQuote(data.quote)}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'quote')}finally{if(!controller.signal.aborted)setBusy(false);if(request.current===controller)request.current=null}
 }
 const base=offers.find(o=>o.period===period)?.grossMinor;
 return <main className="rpm-access-preview"><Link className="rpm-access-back" href="/account?tab=motolab"><ArrowLeft size={17}/> {tr('Moje konto','My account')}</Link>
 <header><span className="eyebrow">RPM CUSTOM / ENGINEERING</span><h1>MotoLab Access</h1><p>{tr('Wszystkie udostępnione narzędzia. Jeden dostęp, dwa okresy.','All released tools. One access, two durations.')}</p></header>
 <aside className="rpm-access-preview-note"><LockKeyhole size={20}/><div><strong>{tr('Podgląd procesu zakupu','Purchase flow preview')}</strong><p>{tr('Sprzedaż nie jest aktywna. To orientacyjna wycena, nie zamówienie ani wiążąca oferta. Nie pobieramy płatności.','Sales are not enabled. This is an estimate, not an order or binding offer. No payment is collected.')}</p></div></aside>
 {loading&&<p role="status">{tr('Pobieranie cennika…','Loading prices…')}</p>}{error&&<p role="alert">{error==='rate'?tr('Za dużo prób. Spróbuj później.','Too many attempts. Try later.'):error==='input'?tr('Sprawdź format kodu.','Check the code format.'):tr('Nie udało się pobrać lub przeliczyć ceny.','Could not load or calculate the price.')} {error==='load'&&<button type="button" className="outline" onClick={()=>setRetry(x=>x+1)}>{tr('Ponów','Retry')}</button>}</p>}
 {offers.length>0&&<form className="rpm-access-checkout-grid" onSubmit={calculate}>
 <section className="rpm-access-card"><h2>{tr('Wybierz okres','Choose duration')}</h2><fieldset disabled={busy}><legend className="rpm-access-sr-only">{tr('Okres dostępu','Access duration')}</legend><div className="rpm-access-options">{offers.map(o=><label key={o.period} className={'rpm-access-option'+(period===o.period?' selected':'')}><input type="radio" name="duration" checked={period===o.period} onChange={()=>{setPeriod(o.period);setQuote(null);setError('')}}/><span><strong>{o.period} {tr('dni','days')}</strong><small>{tr('Pełny zakres narzędzi','Full tool access')}</small></span><b>{money(o.grossMinor)}</b></label>)}</div></fieldset><h3>{tr('Zakres dostępu','Included tools')}</h3><ul>{MOTOLAB_TOOLS.map(t=><li key={t.id}><Check size={17}/><span>{t.name}{t.id==='hardware'?tr(' – po udostępnieniu',' – when released'):''}</span></li>)}</ul><p>{tr('Bez automatycznego odnawiania. Aktualna funkcjonalność beta nie jest ograniczana.','No automatic renewal. Existing beta features remain available.')}</p></section>
 <section className="rpm-access-card"><h2>{tr('Podsumowanie','Summary')}</h2><label>{tr('Kod rabatowy (opcjonalny)','Discount code (optional)')}<input value={code} maxLength={32} disabled={busy} onChange={e=>{setCode(e.target.value);setQuote(null);setError('')}} autoComplete="off" spellCheck={false}/></label>
 <button className="outline" disabled={busy}>{busy?tr('Przeliczanie…','Calculating…'):tr('Przelicz cenę','Calculate price')}</button>
 <dl><div><dt>{tr('Dostęp','Access')}</dt><dd>{period} {tr('dni','days')}</dd></div><div><dt>{tr('Cena brutto','Gross price')}</dt><dd>{money(quote?.baseMinor??base??0)}</dd></div>{quote&&<div><dt>{tr('Rabat','Discount')}</dt><dd>−{money(quote.discountMinor)}</dd></div>}<div className="rpm-access-total"><dt>{tr('Orientacyjnie do zapłaty','Estimated total')}</dt><dd data-testid="motolab-quote-total">{money(quote?.totalMinor??base??0)}</dd></div></dl>
 {quote&&<p role="status">{code.trim()?quote.codeAccepted?tr('Kod uwzględniony w wycenie.','Code applied to estimate.'):tr('Kod niedostępny dla tego okresu.','Code unavailable for this period.'):tr('Przeliczono według bieżącej konfiguracji.','Calculated using current settings.')}</p>}
 <button type="button" className="primary" disabled><LockKeyhole size={17}/> {tr('Płatności jeszcze niedostępne','Payments not available yet')}</button><small>{tr('Brak rezerwacji ceny i kodu. Nie powstaje zamówienie.','Price and code are not reserved. No order is created.')}</small></section></form>}
 {draftPilot&&<OrderDraftHistory quote={quote} code={code} lang={lang} onRequote={stale=>setQuote(current=>current===stale?null:current)}/>}
 </main>
}
