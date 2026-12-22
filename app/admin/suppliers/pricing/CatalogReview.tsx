'use client';
import {useState} from 'react';
const base='/api/admin/suppliers/fmic/';
type Summary={total:number;missing:number;recovered:number;unpublished:number;lengths:number;no_code:number;pages:number;size:number};
type Watch={shop:string;url:string;sku:string;checked:string;cents:number|null;rpm:number|null;reason:string};
type Picked={sku:string;name:string;source:string;mpn:string|null;ean:string|null;urls:string[]};
const money=(n:number)=>(n/100).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
const control={minHeight:44,maxWidth:'100%'};
export default function CatalogReview(){
 const [stats,setStats]=useState<Summary>(),[prices,setPrices]=useState<Watch[]>(),[page,setPage]=useState(1);
 const [sku,setSku]=useState(''),[picked,setPicked]=useState<Picked>(),[photos,setPhotos]=useState<{sku:string;name:string}[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [alertsOnly,setAlertsOnly]=useState(false),[limit,setLimit]=useState(12);
 const alerts=prices?.filter(r=>r.cents!==null&&r.rpm!==null&&r.cents<r.rpm)??[];
 const shown=alertsOnly?alerts:prices??[];
 const [photoPage,setPhotoPage]=useState(1);
 async function run(task:()=>Promise<void>){
  setBusy(true);setError('');setMessage('');
  try{await task()}catch(e){setError(e instanceof Error?e.message:'Błąd odczytu.')}finally{setBusy(false)}
 }
 async function request(path:string,body?:unknown){
  const res=await fetch(base+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Błąd odczytu.');
  return data;
 }
 async function list(n:number){
  const rows=await request('quality?mode=photos&page='+n);
  setPhotos(rows);setPhotoPage(n);setSku('');setPicked(undefined);
 }
 async function refresh(){
  const stats=await request('quality');setStats(stats);setPage(1);await list(1);
 }
 function prepare(code:string){
  setSku(code);setPicked(undefined);
  void run(async()=>setPicked(await request('photo',{sku:code.trim()})));
 }
 async function revise(){
  const {matched,total}=await request('revision',{action:'preview'});
  if(matched!==46||total!==46){setMessage('Zgodne szkice · '+matched+' z '+total+'. Paczka już zapisana lub dane zmienione.');return}
  if(!window.confirm('Zastąpić treść 46 szkiców wersją z raportu RPM-FMIC-46-szkicow? Opisy pozostaną nieopublikowane.'))return;
  const {saved}=await request('revision',{action:'save-46-v1'});
  setMessage('Zapisano szkice · '+saved+'. Bez publikacji.');
 }
 function approve(url:string){
  if(!picked||!window.confirm('Potwierdzasz prawa do zdjęcia i zgodność wariantu '+picked.sku+'? Zdjęcie będzie widoczne w sklepie.'))return;
  void run(async()=>{
   const saved=await request('photo',{sku:picked.sku,name:picked.name,mpn:picked.mpn,ean:picked.ean,source:picked.source,url,approve:true});
   setPicked(undefined);setMessage('Zapisano zdjęcie dla '+saved.saved);await refresh();
  });
 }
 return <section className="rpm-settings-card" style={{minWidth:0,overflowWrap:'anywhere'}}>
  <h2>Kontrola katalogu FMIC</h2>
  <div className="admin-toolbar">
   <button style={control} className="primary" disabled={busy} onClick={()=>void run(refresh)}>Sprawdź dane produktów</button>
   <button style={control} className="outline" disabled={busy} onClick={()=>void run(async()=>setPrices(await request('watch')))}>Porównaj ceny sklepów</button>
  </div>
  {busy&&<p role="status">Pobieranie danych…</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {prices&&<><h3>Monitoring cen · Turbosmart</h3>
   <p>Odczyt raz na dobę na instancję. Ceny brutto za sztukę bez dostawy. Sprawdź dostępność u sprzedawcy. Ceny RPM pozostają bez zmian.</p>
   {!prices.length&&<p>Monitoring jest wyłączony.</p>}
   {prices.length>0&&<>
    <p role="status">Produkty · {new Set(prices.map(r=>r.sku)).size} · Potwierdzone ceny · {prices.filter(r=>r.cents!==null).length}/{prices.length} · W kolejce · {prices.filter(r=>!r.checked).length}</p>
    {prices.some(r=>!r.checked)&&<p>Odczyt trwa w tle. Kliknij ponownie „Porównaj ceny sklepów”, aby odświeżyć wyniki.</p>}
    <button className="outline" style={control} aria-pressed={alertsOnly} onClick={()=>{setAlertsOnly(!alertsOnly);setLimit(12)}}>{alertsOnly?'Pokaż wszystkie oferty':'Taniej u konkurencji · '+alerts.length}</button>
   </>}
   {shown.slice(0,limit).map(r=><p key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.shop} · {r.sku} ↗</a> · {r.checked&&new Date(r.checked).toLocaleString('pl-PL')+' · '} {r.rpm===null?'Brak dostępnej oferty RPM':'RPM '+money(r.rpm)} · {r.cents===null?r.reason:'Cena sklepu '+money(r.cents)}
    {r.cents!==null&&r.rpm!==null&&<strong> · {r.cents===r.rpm?'Tyle samo':(r.rpm>r.cents?'RPM drożej o ':'RPM taniej o ')+money(Math.abs(r.rpm-r.cents))}</strong>}</p>)}
   {shown.length>limit&&<button style={control} className="outline" onClick={()=>setLimit(limit+25)}>Pokaż kolejne oferty ({shown.length-limit})</button>}
  </>}
  {stats&&<>
   <h3>Dostępne produkty · {stats.total}</h3>
   <p>Bez zdjęć: {stats.missing} · Przywrócone zdjęcia: {stats.recovered} · Bez opisu: {stats.unpublished}</p>
   <p>Opisy źródłowe poza zakresem 120–5000 znaków: {stats.lengths} · Bez dokładnego SKU w tekście: {stats.no_code}</p>
   <button style={control} className="outline" disabled={busy} onClick={()=>void run(revise)}>Sprawdź zgodność 46 szkiców przed zapisem</button>
   <h3>Google Merchant Center · podgląd</h3>
   <p>Oferta FMIC wymaga wyceny. Plik do sprawdzenia pomija braki danych i wyklucza reklamy oraz bezpłatne wyniki. Sklep nie wysyła go do Google.</p>
   <div className="admin-toolbar"><a className="outline" href={base+'quality?mode=xml'}>Pobierz próbny XML</a>
    <label className="rpm-settings-field">Raport braków · paczka po {stats.size} SKU
    <select style={control} value={page} onChange={e=>setPage(Number(e.target.value))}>{Array.from({length:stats.pages},(_,i)=><option key={i} value={i+1}>{i+1} z {stats.pages}</option>)}</select></label>
    {!!stats.pages&&<a className="outline" href={base+'quality?mode=report&page='+page}>Pobierz raport JSON</a>}</div>
   <h3>Zdjęcia dostawcy</h3>
   <p>Wybierz produkt bez zdjęcia. Porównaj część, kolor i końcówki z kartą źródłową. Pomiń palety barw i grafiki zastępcze.</p>
   <label className="rpm-settings-field">Pozycje bez zdjęcia · strona {photoPage}
    <select style={{...control,minWidth:0,width:'100%'}} disabled={busy} value={photos.some(r=>r.sku===sku)?sku:''} onChange={e=>{setSku(e.target.value);setPicked(undefined)}}>
     <option value="">Wybierz produkt</option>{photos.map(r=><option key={r.sku} value={r.sku}>{r.sku} · {r.name}</option>)}
    </select></label>
   <div className="admin-toolbar">
    <button className="outline" disabled={busy||photoPage===1} onClick={()=>void run(()=>list(photoPage-1))}>Poprzednie</button>
    <button className="outline" disabled={busy||photoPage*25>=stats.missing} onClick={()=>void run(()=>list(photoPage+1))}>Następne</button>
   </div>
   <label className="rpm-settings-field">SKU do sprawdzenia<input disabled={busy} maxLength={120} style={control} value={sku} onChange={e=>{setSku(e.target.value);setPicked(undefined)}}/></label>
   {['0258007353-BOS','0580464038-BOS'].includes(sku.trim())&&<p><a target="_blank" rel="noopener noreferrer" href={'https://ap-ecat.boschaftermarket.com/SG/en_SG/products/'+sku.trim().slice(0,10)}>Sprawdź zdjęcia w katalogu Bosch · {sku.trim()} ↗</a></p>}
   <button style={control} className="outline" disabled={busy||!sku.trim()} onClick={()=>prepare(sku)}>Sprawdź zdjęcia FMIC</button>
   {picked&&<><p><a href={picked.source} target="_blank" rel="noopener noreferrer">{picked.sku} · {picked.name} ↗</a></p>
    {!picked.urls.length&&<p>Brak zdjęcia spełniającego kryteria.</p>}
    <div className="rpm-admin-price-map">{picked.urls.map((url,i)=><article key={url}>
     <img style={{objectFit:'contain',width:'100%',height:180}} src={url} alt={picked.name+' · '+(i+1)} referrerPolicy="no-referrer"/>
     <button className="outline" disabled={busy} onClick={()=>approve(url)}>Zatwierdź i opublikuj zdjęcie</button>
    </article>)}</div></>}
  </>}
 </section>
}
