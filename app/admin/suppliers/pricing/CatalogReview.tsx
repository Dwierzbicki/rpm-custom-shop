'use client';
import {priceScenario,shopStats} from '../../../lib/fmic-scenario';
import {useState} from 'react';
const base='/api/admin/suppliers/fmic/';
type Summary={hel_missing?:number;no_mpn?:number;no_ean?:number;same_mpn?:number;malformed_ean?:number;total:number;missing:number;recovered:number;unpublished:number;lengths:number;no_code:number;pages:number;size:number};
type Watch={shop:string;url:string;sku:string;checked:string;cents:number|null;rpm:number|null;reason:string};
type Sample={day:string;cents:number;rpm:number};
const photoSources:Record<string,[string,string]>={
 "TS-0550-3022": [
  "https://eu.turbosmart.com/products/wg38-40-sensor-cap-black",
  "https://eu.turbosmart.com/cdn/shop/files/media_04ed858e-16b6-4ebd-8f06-e8de1c5b5292.jpg?v=1797970110&width=1200"
 ],
 "TS-0550-3024": [
  "https://eu.turbosmart.com/products/wg45-50-sensor-cap-black",
  "https://eu.turbosmart.com/cdn/shop/files/media_6d135d6d-cd29-41c7-bbde-6b952c6c137f.jpg?v=1797970110&width=1200"
 ],
 "TS-0550-3121": [
  "https://eu.turbosmart.com/products/genv-egate-sensor-replacement",
  "https://eu.turbosmart.com/cdn/shop/files/media_1ff329e6-e68c-4478-b9d3-029c1d6b4bdd.jpg?v=1797970115&width=1200"
 ],
 "TS-0550-3066": [
  "https://eu.turbosmart.com/products/wg60-cg-sensor-cap-black",
  "https://eu.turbosmart.com/cdn/shop/files/media_b17db44e-8765-4a93-9686-1977eb7e5e03.jpg?v=1797970111&width=1200"
 ],
 "TS-0600-2011": [
  "https://eu.turbosmart.com/products/ts-0600-2011",
  "https://eu.turbosmart.com/cdn/shop/files/media_683c87bb-2a5b-46b0-aceb-75d1f96f7aee.jpg?v=1786374573&width=1200"
 ],
 "TS-0628-1171": [
  "https://eu.turbosmart.com/products/iwg75-wastegate-actuator-suit-landrover-td5-17psi",
  "https://eu.turbosmart.com/cdn/shop/files/media_2421afcd-cecf-461a-a747-2326339dbccd.jpg?v=1797970052&width=1200"
 ],
 "TS-0610-1182": [
  "https://eu.turbosmart.com/products/iwg75-mazda-mps-7-psi-black_3",
  "https://eu.turbosmart.com/cdn/shop/files/media_a65cba3a-ef71-4659-a20e-cf71b31ebfb9.jpg?v=1797970039&width=1200"
 ],
 "TS-0610-1222": [
  "https://eu.turbosmart.com/products/iwg75-mazda-mps-7-psi-black_4",
  "https://eu.turbosmart.com/cdn/shop/files/media_26d70bff-cc9c-4198-8661-65dd26c64ee8.jpg?v=1786216055&width=4096"
 ],
 "TS-0681-4102": [
  "https://eu.turbosmart.com/products/iwg75-universal-actuator-m6-140mm-10psi",
  "https://eu.turbosmart.com/cdn/shop/files/media_18f34c7d-ff0b-4c48-ad86-4d677f1596ff.jpg?v=1797970099&width=4096"
 ],
 "TS-0645-3052": [
  "https://eu.turbosmart.com/products/iwg75-wastegate-actuator-suit-k03-golf-a3-leon-octavia-5psi-black",
  "https://eu.turbosmart.com/cdn/shop/files/media_a681e0a1-4f10-466f-89b1-396e80da325e.jpg?v=1797970050&width=4096"
 ]
};
type Picked={sku:string;name:string;source:string;mpn:string|null;ean:string|null;urls:string[]};
const money=(n:number)=>(n/100).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
const control={minHeight:44,maxWidth:'100%'};
export default function CatalogReview(){
 type Item={sku:string;name:string;category:string|null};
 type Draft={sku:string;title:string;pl:string;en:string;source:string};
 const [review,setReview]=useState<{rows:Item[];more:boolean;drafts:Draft[];groups:{first:string;last:string;products:number}[]}>();
 const [query,setQuery]=useState(''),[count,setCount]=useState(10);
 const sourceFor=(sku:string)=>Object.hasOwn(photoSources,sku)?photoSources[sku][0]:review?.drafts.find(d=>d.sku===sku)?.source;
 const matches=(value:string)=>value.toLowerCase().includes(query.trim().toLowerCase());
 const queue=(review?.rows??[]).filter(r=>matches([r.sku,r.name,r.category].join(' ')))
  .sort((a,b)=>Number(!!sourceFor(b.sku))-Number(!!sourceFor(a.sku)));
 const [stats,setStats]=useState<Summary>(),[prices,setPrices]=useState<Watch[]>(),[page,setPage]=useState(1);
 const [sku,setSku]=useState(''),[picked,setPicked]=useState<Picked>(),[photos,setPhotos]=useState<{sku:string;name:string}[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [shop,setShop]=useState(''),[unknown,setUnknown]=useState(false);
 const [alertsOnly,setAlertsOnly]=useState(false),[limit,setLimit]=useState(12);
 const [ideas,setIdeas]=useState<{sku:string;name:string;pl:string;en:string}[]>();
 const [history,setHistory]=useState<{url:string;rows:Sample[]}>();
 const [filter,setFilter]=useState('');
 const filtered=prices?.filter(r=>(!shop||r.shop===shop)&&(!unknown||!!r.checked&&r.cents===null)&&(r.sku+' '+r.shop).toLowerCase().includes(filter.trim().toLowerCase()))??[];
 const alerts=filtered.filter(r=>r.cents!==null&&r.rpm!==null&&r.cents<r.rpm)
  .sort((a,b)=>(b.rpm!-b.cents!)-(a.rpm!-a.cents!));
 const shown=alertsOnly?alerts:filtered;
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
   <button style={control} className="outline" disabled={busy} onClick={()=>void run(async()=>{setPrices(await request('watch'));setHistory(undefined)})}>Porównaj ceny sklepów</button>
  </div>
  {busy&&<p role="status">Pobieranie danych…</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {prices&&<><h3>Monitoring cen · Turbosmart i zawieszenie</h3>
   <p>Odczyt raz na dobę na instancję. Ceny brutto za sztukę bez dostawy. Sprawdź dostępność u sprzedawcy. Ceny RPM pozostają bez zmian.</p>
   {!prices.length&&<p>Monitoring jest wyłączony.</p>}
   {prices.length>0&&<>
    <p role="status">Produkty · {new Set(prices.map(r=>r.sku)).size} · Potwierdzone ceny · {prices.filter(r=>r.cents!==null).length}/{prices.length} · W kolejce · {prices.filter(r=>!r.checked).length}</p>
    {prices.some(r=>!r.checked)&&<p>Odczyt trwa w tle. Kliknij ponownie „Porównaj ceny sklepów”, aby odświeżyć wyniki.</p>}
    <div className="rpm-admin-price-map">{shopStats(prices).map(s=><div key={s.shop}>
     <strong>{s.shop}</strong><p>Potwierdzone {s.verified} · W kolejce {s.pending} · Bez ceny {s.unknown} · Taniej {s.alerts}</p>
    </div>)}</div>
    <label className="rpm-settings-field">Sklep konkurencji<select style={control} value={shop} onChange={e=>{setShop(e.target.value);setLimit(12)}}>
     <option value="">Wszystkie sklepy</option>{shopStats(prices).map(s=><option key={s.shop}>{s.shop}</option>)}</select></label>
    <label><input type="checkbox" checked={unknown} onChange={e=>{setUnknown(e.target.checked);setAlertsOnly(false);setLimit(12)}}/> Tylko zakończone bez potwierdzonej ceny</label>
    <label className="rpm-settings-field">Filtr ofert<input style={control} placeholder="SKU lub sklep" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(12)}}/></label>
    <button className="outline" style={control} aria-pressed={alertsOnly} onClick={()=>{setUnknown(false);setAlertsOnly(!alertsOnly);setLimit(12)}}>{alertsOnly?'Pokaż wszystkie oferty':'Taniej u konkurencji · '+alerts.length}</button>
   </>}
   {!!prices.length&&!shown.length&&<p role="status">Brak ofert dla tych filtrów.</p>}
   {shown.slice(0,limit).map(r=><article key={r.url} style={{paddingBlock:10,borderBottom:"1px solid #444"}}><p><a href={r.url} target="_blank" rel="noopener noreferrer">{r.shop} · {r.sku} ↗</a> · {r.checked&&new Date(r.checked).toLocaleString('pl-PL')+' · '} {r.rpm===null?'Brak dostępnej oferty RPM':'RPM '+money(r.rpm)} · {r.cents===null?r.reason:'Cena sklepu '+money(r.cents)}
    {r.cents!==null&&r.rpm!==null&&<strong> · {r.cents===r.rpm?'Tyle samo':(r.rpm>r.cents?'RPM drożej o ':'RPM taniej o ')+money(Math.abs(r.rpm-r.cents))}</strong>}</p>
    {r.rpm!==null&&r.cents!==null&&<Scenario rpm={r.rpm} competitor={r.cents}/>}
    <button className="outline" style={control} disabled={busy} aria-expanded={history?.url===r.url}
     onClick={()=>history?.url===r.url?setHistory(undefined):void run(async()=>setHistory({url:r.url,rows:await request('watch?'+new URLSearchParams({sku:r.sku,host:new URL(r.url).hostname}))}))}>
     {history?.url===r.url?'Zwiń historię':'Historia · 30 dni'}</button>
    {history?.url===r.url&&<Trend rows={history.rows}/>}
   </article>)}
   {shown.length>limit&&<button style={control} className="outline" onClick={()=>setLimit(limit+25)}>Pokaż kolejne oferty ({shown.length-limit})</button>}
  </>}
  {stats&&<>
   <h3>Dostępne produkty · {stats.total}</h3>
   <p>Bez zdjęć: {stats.missing} · Przywrócone zdjęcia: {stats.recovered} · Bez opisu: {stats.unpublished}</p>
   {stats.hel_missing!==undefined&&<p>Braki zdjęć przewodów HEL · {stats.hel_missing} · Pozostałe · {stats.missing-stats.hel_missing}<br/>Bez MPN · {stats.no_mpn} · MPN identyczny z SKU · {stats.same_mpn}<br/>Bez EAN · {stats.no_ean} · Nietypowy format EAN · {stats.malformed_ean}</p>}
   <p>Opisy źródłowe poza zakresem 120–5000 znaków: {stats.lengths} · Bez dokładnego SKU w tekście: {stats.no_code}</p>
   <button style={control} className="outline" disabled={busy} onClick={()=>void run(revise)}>Sprawdź zgodność 46 szkiców przed zapisem</button>
   <button style={control} className="outline" disabled={busy} onClick={()=>void run(async()=>setIdeas(await request('quality?mode=editorial')))}>Podgląd nowych opisów PL i EN</button>
   {ideas&&<><h3>Propozycje do oceny · {ideas.length}</h3>
    {ideas.map(item=><details key={item.sku}><summary style={control}>{item.sku} · {item.name}</summary><p lang="pl">{item.pl}</p><p lang="en">{item.en}</p></details>)}</>}
   <p>Raport JSON wskazuje podobne opisy w obrębie jednej paczki po pominięciu kodów. Sprawdź, czy dotyczą różnych wariantów.</p>
   <h3>Google Merchant Center · podgląd</h3>
   <p>Oferta FMIC wymaga wyceny. Plik do sprawdzenia pomija braki danych i wyklucza reklamy oraz bezpłatne wyniki. Sklep nie wysyła go do Google.</p>
   <div className="admin-toolbar"><a className="outline" href={base+'quality?mode=xml'}>Pobierz próbny XML</a>
    <label className="rpm-settings-field">Raport braków · paczka po {stats.size} SKU
    <select style={control} value={page} onChange={e=>setPage(Number(e.target.value))}>{Array.from({length:stats.pages},(_,i)=><option key={i} value={i+1}>{i+1} z {stats.pages}</option>)}</select></label>
    {!!stats.pages&&<a className="outline" href={base+'quality?mode=report&page='+page}>Pobierz raport JSON</a>}</div>
   <h3>Kolejka poprawek</h3>
   <button type="button" disabled={busy} onClick={()=>run(async()=>setReview(await request('quality?mode=review')))}>Wczytaj kolejkę</button>
   {review&&<div style={{overflowWrap:'anywhere'}}>
    <p>Najpierw części ze źródłem producenta. Link nie potwierdza praw do zdjęcia. Przed użyciem sprawdź wariant i licencję.</p>
    <label className="rpm-settings-field">Filtr zdjęć i szkiców
     <input style={control} value={query} onChange={e=>{setQuery(e.target.value);setCount(10)}} placeholder="SKU, nazwa lub kategoria"/>
    </label>
    <details><summary style={control}>Szkice techniczne PL / EN · {review.drafts.length}</summary>
     <p>Do sprawdzenia. Rozmiary tulei pochodzą z kodów dostawcy.</p>
     {review.drafts.filter(d=>matches(d.sku+' '+d.title)).map(d=><article key={d.sku}>
      <strong>{d.sku} · {d.title}</strong><p>{d.pl}</p><p lang="en">{d.en}</p>
      <a href={d.source} target="_blank" rel="noreferrer">Katalog producenta · {d.sku}</a>
     </article>)}
    </details>
    <details><summary style={control}>Podobne opisy · analiza z 22.12.2026</summary>
     <p>39 700 pozycji w 17 006 grupach po zastąpieniu SKU i MPN. Poniżej dwa przykłady z każdej z 50 największych grup. Warianty mogą zasadnie dzielić opis.</p>
     {review.groups.map(g=><p key={g.first}>{g.products} pozycji · {g.first} / {g.last}</p>)}
    </details>
    <p role="status">Braki zdjęć poza HEL · {queue.length}{review.more?' w pierwszym tysiącu':''}</p>
    {queue.slice(0,count).map(r=><article key={r.sku}>
     <strong>{r.sku} · {r.category}</strong><p>{r.name}</p>
     {sourceFor(r.sku)&&<a href={sourceFor(r.sku)} target="_blank" rel="noreferrer">Źródło producenta · {r.sku}</a>}
     <div><button type="button" disabled={busy} onClick={()=>prepare(r.sku)}>Sprawdź zdjęcie · {r.sku}</button></div>
    </article>)}
    {queue.length>count&&<button type="button" onClick={()=>setCount(count+10)}>Pokaż kolejne 10</button>}
   </div>}
   <h3>Zdjęcia dostawcy</h3>
   <details><summary style={control}>Zdjęcia Turbosmart do weryfikacji · {Object.keys(photoSources).length}</summary>
    <p>Porównaj wariant i potwierdź prawa do wykorzystania przed publikacją. Podgląd pochodzi ze strony producenta.</p>
    <div className="rpm-admin-price-map">{Object.entries(photoSources).map(([code,[url,img]])=><article key={code}>
     <a href={url} target="_blank" rel="noopener noreferrer"><img src={img} loading="lazy" referrerPolicy="no-referrer" alt={'Zdjęcie producenta '+code} style={{objectFit:'contain',width:'100%',height:140}}/>{code} ↗</a>
    </article>)}</div>
   </details>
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

function Trend({rows}:{rows:Sample[]}){
 if(!rows.length)return <p role="status">Brak zapisanych cen z ostatnich 30 dni. Pomiary trafiają do historii po zakończeniu odczytu sklepu.</p>;
 const values=rows.flatMap(r=>[r.cents,r.rpm]);
 const low=Math.min(...values),range=Math.max(1,Math.max(...values)-low);
 const elapsed=(day:string)=>(Date.parse(day)-Date.parse(rows[0].day))/86400000;
 const x=(day:string)=>6+288*elapsed(day)/Math.max(1,elapsed(rows[rows.length-1].day));
 const y=(n:number)=>84-74*(n-low)/range;
 return <div>
  <p>Sklep · pomarańczowy / RPM · niebieski. Kwoty brutto w PLN. Brak kontroli dostępności u konkurencji.</p>
  {rows.length>1?<svg viewBox="0 0 300 94" style={{width:'100%',maxWidth:540}} role="img" aria-label="Historia cen brutto">
   {(['cents','rpm'] as const).map(key=><g key={key} stroke={key==='rpm'?'#38bdf8':'#fb923c'} fill="none">
    <polyline strokeWidth="2" strokeDasharray={key==='rpm'?'5 3':undefined} points={rows.map(r=>x(r.day)+','+y(r[key])).join(' ')}/>
    {rows.map(r=><circle key={r.day} cx={x(r.day)} cy={y(r[key])} r={2}/>)}
   </g>)}
  </svg>:<p>Pierwszy pomiar. Wykres pojawi się po kolejnym dniu z odczytem.</p>}
  {rows.slice().reverse().map(r=><div key={r.day}>{r.day} · Sklep {money(r.cents)} · RPM {money(r.rpm)}</div>)}
 </div>
}

function Scenario({rpm,competitor}:{rpm:number;competitor:number}){
 const [cost,setCost]=useState(''),[target,setTarget]=useState('');
 const result=priceScenario(cost,target,rpm,competitor);
 return <details><summary style={{...control,cursor:'pointer'}}>Symulacja marży</summary>
  <p>Kwoty brutto za sztukę. Uwzględnij zakup i inne koszty jednostkowe. Symulacja nie zapisuje cen.</p>
  <div className="rpm-admin-price-map">
   <label className="rpm-settings-field">Łączny koszt brutto (zł)<input inputMode="decimal" style={control} value={cost} onChange={e=>setCost(e.target.value)}/></label>
   <label className="rpm-settings-field">Minimalna marża (%)<input inputMode="decimal" style={control} value={target} onChange={e=>setTarget(e.target.value)}/></label>
  </div>
  <p role="status">{result?<>Przy cenie RPM zostaje {money(result.atRpm)} ({result.margin.toFixed(2)}%). Przy cenie konkurencji {money(result.atMarket)}.<br/>
    Minimum {money(result.floor)} · <strong>Propozycja {money(result.suggested)}</strong> {result.floor>competitor?'Cena konkurencji poniżej wymaganej marży.':''}</>:'Podaj dodatni koszt i marżę od 0 do 99,99%. Użyj do dwóch miejsc po przecinku.'}</p>
 </details>
}
