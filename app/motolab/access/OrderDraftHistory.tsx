'use client';
import {useEffect,useRef,useState} from 'react';
import type {MotoLabQuote} from '../../lib/motolab-checkout';
import type {MotoLabOrderDraft} from '../../lib/motolab-order-drafts';
import {authPageHref} from '../../lib/motolab-tools';
const endpoint='/api/account/motolab/orders';
export default function OrderDraftHistory({quote,code,lang,onRequote}:{quote:MotoLabQuote|null;code:string;lang:'pl'|'en';onRequote:(quote:MotoLabQuote)=>void}){
 const tr=(pl:string,en:string)=>lang==='en'?en:pl;
 const [drafts,setDrafts]=useState<MotoLabOrderDraft[]>([]),[before,setBefore]=useState<string|null>(null),[next,setNext]=useState<string|null>(null),[retry,setRetry]=useState(0),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(false);
 const key=useRef<{quote:MotoLabQuote;code:string;id:string}|null>(null);
 const operation=useRef<AbortController|null>(null);
 useEffect(()=>()=>operation.current?.abort(),[]);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);setError('');setDrafts([]);
  fetch(endpoint+(before?'?'+new URLSearchParams({before}):''),{cache:'no-store',signal:c.signal}).then(async r=>{if(r.status===401){location.replace(authPageHref('/login','/motolab/access'));return null}if(!r.ok)throw Error();return r.json()}).then(data=>{if(data&&!c.signal.aborted){setDrafts(data.drafts);setNext(data.nextBefore)}}).catch(()=>{if(!c.signal.aborted)setError('load')}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort()
 },[before,retry]);
 async function create(){
  if(!quote||saving||loading||operation.current||code.trim()&&!quote.codeAccepted)return;
  if(!key.current||key.current.quote!==quote||key.current.code!==code)key.current={quote,code,id:crypto.randomUUID()};
  const requestKey=key.current.id,c=new AbortController();operation.current=c;setSaving(true);setError('');setNotice(false);
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:c.signal,body:JSON.stringify({period:quote.period,code,expectedRevision:quote.revision,expectedTotalMinor:quote.totalMinor,requestKey})});
   if(r.status===401){location.replace(authPageHref('/login','/motolab/access'));return}
   const data=await r.json();if(!r.ok){if(data.code==='REQUOTE'){onRequote(quote);throw Error('price')}throw Error(r.status===429?'rate':'save')}
   if(!c.signal.aborted){setNotice(true);setBefore(null);setRetry(v=>v+1)}
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'save')}finally{if(!c.signal.aborted)setSaving(false);if(operation.current===c)operation.current=null}
 }
 const money=(minor:number)=>new Intl.NumberFormat(lang==='en'?'en-GB':'pl-PL',{style:'currency',currency:'PLN'}).format(minor/100);
 return <section className="rpm-access-card rpm-access-order-history"><h2>{tr('Testowe zamówienia MotoLab','MotoLab test orders')}</h2><p>{tr('Zapis testowy nie jest zakupem, nie rezerwuje kodu i nie daje dostępu. Płatności są wyłączone.','A test record is not a purchase, does not reserve a code or grant access. Payments are disabled.')}</p>
 <button type="button" className="outline" disabled={!quote||saving||loading||!!code.trim()&&!quote.codeAccepted} onClick={()=>void create()}>{saving?tr('Zapisywanie…','Saving…'):tr('Zapisz testowe zamówienie','Save test order')}</button>
 {!quote&&<small>{tr('Najpierw przelicz cenę.','Calculate the price first.')}</small>}
 {notice&&<p role="status">{tr('Zapisano szkic testowy.','Test draft saved.')}</p>}
 {error&&<p role="alert">{error==='price'?tr('Cena lub rabat uległy zmianie. Przelicz ponownie.','Price or discount changed. Recalculate.'):error==='rate'?tr('Za dużo prób.','Too many attempts.'):tr('Nie udało się zapisać lub odczytać szkiców.','Could not save or load drafts.')}</p>}
 {loading&&<p role="status">{tr('Pobieranie historii…','Loading history…')}</p>}{!loading&&!drafts.length&&!error&&<p>{tr('Brak szkiców.','No drafts.')}</p>}
 <div className="rpm-access-order-list">{drafts.map(d=><article key={d.id}><div><strong>ML-T-{d.id}</strong><small>{new Date(d.createdAt).toLocaleString(lang==='en'?'en-GB':'pl-PL')}</small><small>{d.period} {tr('dni · wyłącznie test','days · test only')}</small></div><b>{money(d.totalMinor)}</b></article>)}</div>
 <div className="rpm-access-order-actions"><button type="button" className="outline" disabled={saving||loading} onClick={()=>{setBefore(null);setRetry(v=>v+1)}}>{tr('Najnowsze / odśwież','Latest / refresh')}</button><button type="button" className="outline" disabled={saving||loading||!next} onClick={()=>setBefore(next)}>{tr('Starsze','Older')}</button></div>
 </section>
}
