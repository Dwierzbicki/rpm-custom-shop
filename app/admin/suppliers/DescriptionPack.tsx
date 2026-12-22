'use client';
import {useState} from 'react';
import {readDrafts,type Draft} from '../../lib/description-pack';

const endpoint='/api/admin/suppliers/fmic/description-pack';
export default function DescriptionPack(){
  const [drafts,setDrafts]=useState<Draft[]>([]);
  const [saved,setSaved]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  async function run(task:()=>Promise<void>){
    setBusy(true);setStatus('');setSaved([]);
    try{await task()}catch(e){setStatus(e instanceof Error?e.message:'Błąd paczki.')}
    finally{setBusy(false)}
  }
  async function download(form:FormData){
    const params=new URLSearchParams({limit:String(form.get('limit')),builder:form.has('builder')?'1':'0',q:String(form.get('q'))});
    const response=await fetch(endpoint+'?'+params,{cache:'no-store'});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    if(!data.products.length) throw Error('Brak dostępnych produktów bez szkicu dla tych filtrów.');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='rpm-opisy-'+Date.now()+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    setStatus('Liczba produktów w paczce: '+data.products.length+'. Prześlij plik w rozmowie z ChatGPT i poproś o wykonanie instrukcji z pliku.');
  }
  async function upload(file:File){
    setDrafts([]);
    if(file.size>2_000_000) throw Error('Plik przekracza 2 MB.');
    setDrafts(readDrafts(await file.text()));
    setStatus('Sprawdź treść przed zapisem. Dane produktu zostaną porównane z katalogiem przy zapisie.');
  }
  async function save(){
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({drafts})});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    const remaining=drafts.filter(d=>!data.saved.includes(d.sku));
    setSaved(data.saved);setDrafts(remaining);
    setStatus('Zapisane szkice: '+data.saved.length+'. Pominięte: '+remaining.length+'. '+(remaining.length?'Pozostałe produkty mają już wpis, są niedostępne lub zmieniły się ich dane.':''));
  }
  return <details className="rpm-admin-fold" style={{minWidth:0,overflowWrap:'anywhere'}}>
    <summary>Paczki opisów do ChatGPT · bez API</summary>
    <p>1. Pobierz dostępne produkty FMIC bez zapisanych opisów i szkiców. Plik zawiera dane katalogowe oraz instrukcję dla ChatGPT.</p>
    <form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);void run(()=>download(form))}}
      style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'center'}}>
      <label style={{minWidth:0}}>Fragment nazwy <input name="q" maxLength={100} style={{maxWidth:'100%'}}/></label>
      <label>Limit <select name="limit" defaultValue="20">{[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
      <label><input type="checkbox" name="builder"/> Tylko Power Builder</label>
      <button className="outline" disabled={busy}>Pobierz JSON</button>
    </form>
    <p>2. Wczytaj plik odpowiedzi z ChatGPT. Podgląd pozostaje w przeglądarce do chwili zapisu. Publikacja wymaga osobnej decyzji w edytorze.</p>
    <input aria-label="Plik odpowiedzi ChatGPT" type="file" accept=".json,application/json" style={{maxWidth:'100%'}} disabled={busy}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(()=>upload(file))}}/>
    <p role="status">{busy?'Przetwarzanie…':status}</p>
    {saved.map(key=><a key={key} style={{display:'block'}} href={'/admin/product-descriptions?sku='+encodeURIComponent(key)} target="_blank" rel="noopener noreferrer">Otwórz szkic · {key}</a>)}
    {drafts.map(d=><details key={d.sku}>
      <summary>{d.sku} · {d.name}</summary>
      <p style={{whiteSpace:'pre-wrap'}}>{d.description}</p>
      <button className="outline" disabled={busy} onClick={()=>setDrafts(drafts.filter(item=>item!==d))}>Pomiń ten opis</button>
    </details>)}
    {drafts.length>0&&<button className="outline" disabled={busy} onClick={()=>{if(window.confirm('Zapisać szkice bez publikowania? Liczba opisów: '+drafts.length))void run(save)}}>Zapisz szkice ({drafts.length})</button>}
  </details>
}
