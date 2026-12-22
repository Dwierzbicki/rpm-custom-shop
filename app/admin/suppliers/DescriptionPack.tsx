'use client';
import {useState,useRef,useEffect} from 'react';
import {readDrafts,type Draft,chunkSize,maxFileBytes,packLimits,publicationIssue} from '../../lib/description-pack';

const endpoint='/api/admin/suppliers/fmic/description-pack';
type Entry={id:string;when:string;total:number;done:number;saved:number;publish:boolean};
const key='rpm-description-history-v1';
export default function DescriptionPack(){
  const [history,setHistory]=useState<Entry[]>([]);
  const [warning,warn]=useState('');
  const [page,setPage]=useState(0);
  const [next,setNext]=useState('');
  const [progress,setProgress]=useState<Entry|null>(null);
  const [held,setHeld]=useState<Record<string,string>>({});
  const pause=useRef(false);
  const formRef=useRef<HTMLFormElement>(null);
  const recent=useRef<Entry[]>([]);
  useEffect(()=>{
    try{
      const data=JSON.parse(localStorage.getItem(key)??'[]');
      if(Array.isArray(data))setHistory(recent.current=data.filter(x=>typeof x?.when==='string'&&typeof x.done==='number'&&typeof x.saved==='number'&&typeof x.total==='number').slice(0,20));
    }catch{warn('Historia lokalna jest niedostępna.')}
  },[]);
  function record(item:Entry){
    setProgress(item);
    const entries=[item,...recent.current.filter(x=>x.id!==item.id)].slice(0,20);
    setHistory(recent.current=entries);
    try{localStorage.setItem(key,JSON.stringify(entries))}catch{warn('Nie udało się zachować historii lokalnie.')}
  }
  const [drafts,setDrafts]=useState<Draft[]>([]);
  const [saved,setSaved]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  async function run(task:()=>Promise<void>){
    setBusy(true);setStatus('');
    try{await task()}catch(e){setStatus(e instanceof Error?e.message:'Błąd paczki.')}
    finally{setBusy(false)}
  }
  async function download(form:FormData,after=""){
    const params=new URLSearchParams({after,limit:String(form.get('limit')),builder:form.has('builder')?'1':'0',q:String(form.get('q'))});
    const response=await fetch(endpoint+'?'+params,{cache:'no-store'});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    setNext(data.next??'');
    if(!data.products.length) throw Error('Brak dostępnych produktów bez szkicu dla tych filtrów.');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='rpm-opisy-'+Date.now()+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    setStatus('Liczba produktów w paczce: '+data.products.length+'. Prześlij plik w rozmowie z ChatGPT i poproś o wykonanie instrukcji z pliku.');
  }
  async function upload(file:File){
    if(file.size>maxFileBytes) throw Error('Plik przekracza 32 MB.');
    setDrafts(readDrafts(await file.text(),true));
    setPage(0);setProgress(null);setSaved([]);setHeld({});
    setStatus('Sprawdź treść przed zapisem. Dane produktu zostaną porównane z katalogiem przy zapisie.');
  }
  const partial=progress&&progress.done<progress.total?progress:null;
  async function save(publish:boolean){
    if(!window.confirm(publish?'Opublikować sprawdzone opisy na kartach produktów? Liczba pozycji do kontroli: '+drafts.length:'Zapisać szkice bez publikowania? Liczba opisów: '+drafts.length))return;
    pause.current=false;
    let item:Entry=partial??{id:crypto.randomUUID(),when:new Date().toLocaleString('pl-PL'),total:drafts.length,done:0,saved:0,publish};
    record(item);
    setPage(0);
    for(let i=0;i<drafts.length;i+=chunkSize){
      if(pause.current)break;
      const slice=drafts.slice(i,i+chunkSize);
      const response=await fetch(endpoint,{method:publish?'PUT':'POST',
        headers:{'Content-Type':'application/json',...(publish?{'X-RPM-Action':'publish-reviewed'}:{})},
        body:JSON.stringify({drafts:slice})});
      if(!response.ok)throw Error('Przerwano zapis (HTTP '+response.status+'). Sprawdź stan i wznów pozostałe pozycje.');
      const data=await response.json();
      if(data.published!==publish||!Array.isArray(data.saved))throw Error('Nieoczekiwana odpowiedź. Sprawdź zapis.');
      item={...item,done:item.done+slice.length,saved:item.saved+data.saved.length};
      setSaved(prev=>prev.concat(data.saved));
      setHeld(prev=>({...prev,...data.held}));
      setDrafts(drafts.slice(i+slice.length));
      record(item);
    }
    setStatus(item.done<item.total?'Wstrzymano po zakończonej serii.':'Zakończono przetwarzanie paczki.');
  }
  const pages=Math.ceil(drafts.length/25);
  return <details className="rpm-admin-fold" style={{minWidth:0,overflowWrap:'anywhere'}}>
    <summary>Paczki opisów do ChatGPT · bez API</summary>
    <p>1. Pobierz dostępne produkty FMIC bez zapisanych opisów i szkiców. Plik zawiera dane katalogowe oraz instrukcję dla ChatGPT.</p>
    <form ref={formRef} onChange={()=>setNext('')} onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void run(()=>download(form))}}
      style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'center'}}>
      <label style={{minWidth:0}}>Fragment nazwy <input name="q" maxLength={100} style={{maxWidth:'100%'}}/></label>
      <label>Limit <select name="limit" defaultValue="1000">{packLimits.map(n=><option key={n}>{n}</option>)}</select></label>
      <label style={{display:"flex",alignItems:"center",gap:8}}><input style={{width:18,height:18,minHeight:18}} type="checkbox" name="builder"/> Tylko Power Builder</label>
      <button className="outline" disabled={busy}>Pobierz JSON</button>
      {next&&<button type="button" className="outline" disabled={busy} onClick={()=>void run(()=>download(new FormData(formRef.current!),next))}>Następna paczka</button>}
    </form>
    <p>2. Wczytaj plik odpowiedzi z ChatGPT. Do 5000 opisów i 32 MB. Sprawdź dopasowanie i parametry przed publikacją. Zapisane szkice można opublikować pojedynczo w edytorze.</p>
    <input aria-label="Plik odpowiedzi ChatGPT" type="file" accept=".json,application/json" style={{maxWidth:'100%'}} disabled={busy}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file&&(!drafts.length||window.confirm('Zastąpić bieżący podgląd nowym plikiem?')))void run(()=>upload(file))}}/>
    <p role="status">{busy?'Przetwarzanie…':status}</p>
    {warning&&<p role="alert">{warning}</p>}
    {progress&&<div aria-live="polite">
      <progress style={{width:'100%'}} value={progress.done} max={progress.total}/>
      <p>Sprawdzono {progress.done} z {progress.total} · {progress.publish?'Opublikowano':'Zapisano szkiców'} {progress.saved} · Pominięto {progress.done-progress.saved}</p>
      {busy&&partial&&<button className="outline" onClick={()=>{pause.current=true}}>Wstrzymaj po serii</button>}
    </div>}
    {drafts.length>0&&<>
      <p>Publikacja pomija wpisy z raportem AI, wykryte niezgodności i zmienione produkty. Kontrola automatyczna nie potwierdza dopasowania do auta.</p>
      <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
        {!partial?.publish&&<button className="outline" disabled={busy} onClick={()=>void run(()=>save(false))}>{partial?'Wznów zapis szkiców':'Zapisz szkice'} ({drafts.length})</button>}
        {(!partial||partial.publish)&&<button className="outline" disabled={busy} onClick={()=>void run(()=>save(true))}>{partial?'Wznów publikację':'Opublikuj sprawdzone'} ({drafts.length})</button>}
      </div>
      {pages>1&&<div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
        <button className="outline" disabled={busy||page===0} onClick={()=>setPage(page-1)}>Wstecz</button>
        <span>Strona {page+1} z {pages}</span>
        <button className="outline" disabled={busy||page+1>=pages} onClick={()=>setPage(page+1)}>Dalej</button>
      </div>}
      {drafts.slice(page*25,page*25+25).map(d=><details key={d.sku}>
        <summary>{d.sku} · {d.name}</summary>
        {publicationIssue(d)&&<strong>{publicationIssue(d)} · tylko szkic</strong>}
        <p style={{whiteSpace:'pre-wrap'}}>{d.description}</p>
        <button className="outline" disabled={busy||!!partial} onClick={()=>{setPage(Math.min(page,Math.max(0,Math.ceil((drafts.length-1)/25)-1)));setDrafts(drafts.filter(item=>item!==d))}}>Pomiń ten opis</button>
      </details>)}
    </>}
    {Object.keys(held).length>0&&<details><summary>Do sprawdzenia ({Object.keys(held).length})</summary>
      {Object.entries(held).map(([sku,reason])=><p key={sku}>{sku} · {reason}</p>)}</details>}
    {saved.length>0&&<details><summary>Zapisane produkty ({saved.length})</summary>
      {saved.map(sku=><a key={sku} style={{display:'block'}} href={'/admin/product-descriptions?sku='+encodeURIComponent(sku)} target="_blank" rel="noopener noreferrer">{progress?.publish?'Otwórz opis':'Otwórz szkic'} · {sku}</a>)}</details>}
    <details><summary>Historia w tej przeglądarce ({history.length})</summary>
      <p>Po odświeżeniu wczytaj ten sam plik i powtórz wybór wierszy oraz trybu. Istniejące wpisy zostaną pominięte.</p>
      {history.map(h=><p key={h.id}>{h.when} · {h.publish?'Publikacja':'Szkice'} · sprawdzono {h.done}/{h.total} · zapisano {h.saved} · pominięto {h.done-h.saved}</p>)}
    </details>
  </details>
}
