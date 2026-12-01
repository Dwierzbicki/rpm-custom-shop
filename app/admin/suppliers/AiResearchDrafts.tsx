'use client';
import {useEffect,useRef,useState} from 'react';
import {researchBatchSize,selectResearchBatch,runResearchBatch,type BatchProgress} from '../../lib/fmic-ai-batch';
import {Activity,Search,RefreshCw,CheckCircle2,AlertCircle,Database,ExternalLink} from 'lucide-react';
import '../../styles/ai-research-workspace.css';
import AiResearchReport from './AiResearchReport';
import ProductDescriptionContent from '../../components/storefront/ProductDescriptionContent';
type Product={sku:string;name:string;target_category:string[];brand:string|null;mpn:string|null;ean:string|null};
type Evidence={key:string;label:string;value:string;sourceUrl:string};
type Intelligence={fields:Evidence[];oe:Evidence[];fitment:Evidence[];contents:Evidence[];notes:Evidence[]};
const groups=[['fields','Specyfikacja techniczna'],['oe','Numery OE'],['fitment','Kompatybilność'],['contents','Zawartość zestawu'],['notes','Uwagi techniczne']] as const;
type Draft={sku:string;product:Product;phase:string;description:string;report:string;sources:{url:string;title:string}[];input_tokens:number;output_tokens:number;intelligence?:Intelligence|null;diagnostic?:string;has_archive?:boolean};
type Live={sku:string;name:string;phase:string;created_at:string;progress_at:string|null;diagnostic?:string;live:{stage:string;searches:number;characters:number;message:string}|null};
type State={configured:boolean;model:string;limit:number;candidates:Product[];drafts:Draft[]};
const phaseLabel=(phase:string)=>phase==='review'?'Do weryfikacji':phase==='requested'?'W trakcie':phase==='failed'?'Błąd':'Odrzucony';
const fieldCount=(d:Draft)=>groups.reduce((sum,[key])=>sum+(d.intelligence?.[key]?.length??0),0);
const formatNumber=(value:number)=>value.toLocaleString('pl-PL');
const endpoint='/api/admin/suppliers/fmic/ai-research-drafts';
export default function AiResearchDrafts({onOpen,onSaved}:{onOpen:(sku:string,draft?:{description:string;brand:string|null})=>void;onSaved:()=>void}){
 const [state,setState]=useState<State|null>(null),[q,setQ]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[live,setLive]=useState<Live[]>([]),[active,setActive]=useState<{sku:string;name:string;started:number}|null>(null),[now,setNow]=useState(Date.now()),[liveError,setLiveError]=useState(false);
 const [selected,setSelected]=useState<string[]>([]),[batch,setBatch]=useState<BatchProgress|null>(null),[pauseRequested,setPauseRequested]=useState(false);
 const [view,setView]=useState<'queue'|'results'>('queue'),[filter,setFilter]=useState('all'),[detailSku,setDetailSku]=useState(''),[detailTab,setDetailTab]=useState<'spec'|'copy'|'sources'>('spec');
 const stopBatch=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stopBatch.current=true}},[]);
 async function load(query=''){const r=await fetch(endpoint+'?'+new URLSearchParams({q:query}),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);setState(d)}
 useEffect(()=>{void load().catch(e=>setError(String(e)))},[]);
 useEffect(()=>{
  let stopped=false,fetching=false;const controller=new AbortController();
  async function poll(){if(fetching||stopped)return;fetching=true;try{const r=await fetch(endpoint+'?live=1',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('status');const d=await r.json();if(!stopped){setLive(d.live??[]);setLiveError(false)}}catch{if(!stopped)setLiveError(true)}finally{fetching=false}}
  void poll();const interval=window.setInterval(()=>void poll(),2000),clock=window.setInterval(()=>setNow(Date.now()),1000);
  return()=>{stopped=true;controller.abort();window.clearInterval(interval);window.clearInterval(clock)};
 },[]);
 useEffect(()=>{if(!busy&&live.some(r=>r.phase!=='requested'&&!state?.drafts.some(d=>d.sku===r.sku&&d.phase===r.phase)))void load(q).catch(()=>{})},[live,busy]);
 async function recover(sku:string){if(busy)return;setBusy(true);setError('');setNotice('');try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'recover',sku,confirm:'RECOVER_LOCAL_ONLY'})});const d=await r.json();if(!r.ok)throw Error(d.error);if(d.recovered){setNotice('Odzyskano parametry z zapisanej odpowiedzi bez opłat API. Sprawdź dane i źródła.');setFilter('all');setDetailSku(sku);setDetailTab('spec')}else setNotice(d.diagnostic??'Brak danych do odzyskania.');await load(q)}catch(e){setError(String(e))}finally{setBusy(false)}}
 async function act(action:'generate'|'save',sku:string){if(busy)return;if(!window.confirm(action==='generate'?'Uruchomić płatne wyszukiwanie i opis tego SKU?':'Potwierdzasz sprawdzenie opisu i źródeł? Zapiszemy szkic, nie opublikujemy go.'))return;setBusy(true);setError('');setNotice('');if(action==='generate')setActive({sku,name:state?.candidates.find(p=>p.sku===sku)?.name??sku,started:Date.now()});try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,sku,confirm:action==='generate'?'GENERATE_RESEARCH_ONE':'SAVE_REVIEWED_RESEARCH'})}),d=await r.json();if(!r.ok)throw Error(d.error);setNotice(action==='save'?'Szkic zapisany. Otwórz edytor, aby go opublikować.':d.phase==='review'?'Opis i źródła gotowe do sprawdzenia.':'Wynik nie spełnia warunków weryfikacji. '+(d.diagnostic??''));if(action==='save')onSaved()}catch(e){setError(String(e))}finally{try{await load(q)}catch(e){setError(String(e))}setBusy(false);setActive(null)}}
 const drafts=state?.drafts??[];
 const remaining=Math.max(0,(state?.limit??0)-drafts.length);
 const chosen=selectResearchBatch(selected,state?.candidates.map(p=>p.sku)??[],remaining);
 const hasActive=live.some(r=>r.phase==='requested'&&Date.now()-Date.parse(r.created_at)<190000);
 async function startBatch(){
  if(busy||hasActive||!state?.configured||!chosen.length)return;
  if(!window.confirm('Uruchomić płatny research dla '+chosen.length+' produktów? Każdy produkt zużywa jedną próbę pilotażu. Kolejka zatrzyma się po błędzie; nic nie zostanie automatycznie opublikowane.'))return;
  stopBatch.current=false;setPauseRequested(false);setBusy(true);setError('');setNotice('');const items=[...chosen];
  try{const result=await runResearchBatch(items,async sku=>{
   setActive({sku,name:state.candidates.find(p=>p.sku===sku)?.name??sku,started:Date.now()});
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'generate',sku,confirm:'GENERATE_RESEARCH_ONE'})});const d=await r.json();if(!r.ok)throw Error(d.error??'Niepotwierdzony wynik');
   if(mounted.current){setSelected(old=>old.filter(x=>x!==sku));await load(q);}
   return d.phase;
  },()=>stopBatch.current||!mounted.current,p=>{if(mounted.current)setBatch(p)});
  if(mounted.current)setNotice((result.stopped?'Partia wstrzymana. ':'Partia zakończona. ')+'Do weryfikacji: '+result.review+' · odrzucono: '+result.rejected+'.');
  }catch(e){if(mounted.current)setError(String(e)+' — nie wysyłamy kolejnych produktów.');}
  finally{if(mounted.current){try{await load(q)}catch(e){setError(String(e))}setActive(null);setBusy(false);setPauseRequested(false)}}
 }


 const running=live.filter(r=>r.phase==='requested'),waiting=active&&!live.some(r=>r.sku===active.sku)?active:null;
 const reviewCount=drafts.filter(d=>d.phase==='review').length,problemCount=drafts.filter(d=>d.phase==='failed'||d.phase==='rejected').length;
 const visible=drafts.filter(d=>filter==='all'||(filter==='problems'?(d.phase==='failed'||d.phase==='rejected'):d.phase===filter));
 const detail=visible.find(d=>d.sku===detailSku)??visible.find(d=>d.phase==='review')??visible[0];
 function openDetail(sku:string){setDetailSku(sku);const d=visible.find(row=>row.sku===sku);setDetailTab(d&&fieldCount(d)>0?'spec':'sources')}
 return <section className="rpm-settings-card rpm-ai-workspace">
  <header className="rpm-ai-heading"><div><h2><Database size={20}/> AI Research</h2><p>Specyfikacje, opisy i źródła produktów</p></div><div className="rpm-ai-heading-actions"><span className="rpm-ai-muted">{state?.model??'GPT-5.4'}</span><button type="button" className="outline" aria-label="Odśwież wyniki" title="Odśwież wyniki" disabled={busy} onClick={()=>void load(q).catch(e=>setError(String(e)))}><RefreshCw size={16}/> Odśwież</button></div></header>
  <div className="rpm-ai-metrics">{[['Próby',state?drafts.length+' / '+state.limit:'—'],['Do weryfikacji',formatNumber(reviewCount)],['Problemy',formatNumber(problemCount)],['Tokeny wej. / wyj.',formatNumber(drafts.reduce((a,d)=>a+d.input_tokens,0))+' / '+formatNumber(drafts.reduce((a,d)=>a+d.output_tokens,0))]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
  {state&&!state.configured&&<p className="admin-warning">Ustaw RPM_CATALOG_AI_KEY w środowisku serwera.</p>}
  <section className="rpm-ai-live" aria-label="Status na żywo">
   <div className="rpm-ai-live-head"><div className="rpm-ai-live-label"><Activity size={17}/><strong>LIVE</strong><span className={'rpm-ai-dot '+(hasActive||waiting?'is-active':'')}/><span>{liveError?'Brak połączenia':!state?'Ładowanie':hasActive||waiting?'Research w toku':running.length?'Niepotwierdzone zadanie':'Brak aktywnych zadań'}</span></div><small>Aktualizacja co 2 s</small></div>
   {waiting&&<div className="rpm-ai-current"><strong>{waiting.name}</strong><span>Przygotowanie zapytania · {Math.max(0,Math.floor((now-waiting.started)/1000))} s</span><progress aria-label="Przygotowanie zapytania"/></div>}
   {running.map(r=>{const elapsed=Math.max(0,Math.floor((now-Date.parse(r.created_at))/1000)),stale=elapsed>190;return <div className="rpm-ai-current" key={r.sku}><strong>{r.name} <small>{r.sku}</small></strong><span>{stale?'Niepotwierdzone zakończenie — nie ponawiaj płatnego wywołania.':r.live?.message??'Oczekiwanie na zdarzenia API'}</span>{!stale&&<progress aria-label="AI pracuje"/>}<div className="rpm-ai-live-stats"><span>{elapsed} s</span><span>{r.live?.searches??0} wyszukiwań</span><span>{formatNumber(r.live?.characters??0)} znaków</span>{r.progress_at&&<span>Ostatnie zdarzenie: {new Date(r.progress_at).toLocaleTimeString('pl-PL')}</span>}</div></div>})}
   {batch&&<div className="rpm-ai-batch-progress"><div><strong>{batch.stopped?'Wstrzymano':batch.attempted===batch.total?'Zakończono':'Partia'} · {batch.attempted}/{batch.total}</strong><small>{batch.review} do weryfikacji · {batch.rejected} odrzuconych</small></div><progress value={batch.attempted} max={batch.total} aria-label="Zakończone produkty"/>{busy&&batch.current&&<button type="button" className="outline" disabled={pauseRequested} onClick={()=>{stopBatch.current=true;setPauseRequested(true)}}>{pauseRequested?'Zatrzymywanie…':'Zatrzymaj po bieżącym SKU'}</button>}</div>}
   {liveError&&<small>Utrata podglądu nie oznacza zatrzymania AI.</small>}
  </section>
  {error&&<p role="alert" className="rpm-settings-error">{error}</p>}{notice&&<p role="status" className="rpm-settings-success">{notice}</p>}
  <nav className="rpm-ai-tabs" aria-label="Widok researchu"><button type="button" className="outline" aria-pressed={view==='queue'} onClick={()=>setView('queue')}><Search size={16}/> Produkty <span>{state?.candidates.length??0}</span></button><button type="button" className="outline" aria-pressed={view==='results'} onClick={()=>setView('results')}><CheckCircle2 size={16}/> Wyniki <span>{drafts.length}</span></button></nav>
  {view==='queue'?<div className="rpm-ai-queue">
   <form className="rpm-ai-search" onSubmit={e=>{e.preventDefault();setError('');setSelected([]);void load(q).catch(e=>setError(String(e)))}}><input aria-label="SKU lub nazwa produktu" placeholder="Szukaj po nazwie lub SKU…" value={q} maxLength={120} disabled={busy} onChange={e=>setQ(e.target.value)}/><button type="submit" className="outline" disabled={busy}><Search size={16}/> Szukaj</button></form>
   <div className="rpm-ai-selection"><div><strong>{chosen.length} zaznaczonych</strong><small> · {remaining} prób pozostało</small></div><div className="rpm-ai-actions"><button type="button" className="outline" disabled={busy||!remaining||!state?.candidates.length} onClick={()=>setSelected(selectResearchBatch(state?.candidates.map(p=>p.sku)??[],state?.candidates.map(p=>p.sku)??[],remaining))}>Zaznacz do {Math.min(researchBatchSize,remaining)}</button><button type="button" className="outline" disabled={busy||!selected.length} onClick={()=>setSelected([])}>Odznacz</button><button type="button" className="primary" disabled={busy||hasActive||!state?.configured||!chosen.length} onClick={()=>void startBatch()}>Uruchom research ({chosen.length})</button></div></div>
   <div className="rpm-admin-table rpm-ai-table"><table><thead><tr><th className="rpm-ai-check-col">Wybór</th><th>Produkt</th><th className="rpm-ai-sku-col">SKU</th><th className="rpm-ai-action-col">Akcja</th></tr></thead><tbody>{state?.candidates.map(p=><tr key={p.sku}><td className="rpm-ai-check-col"><input type="checkbox" aria-label={'Wybierz '+p.sku} checked={chosen.includes(p.sku)} disabled={busy||(!chosen.includes(p.sku)&&chosen.length>=Math.min(researchBatchSize,remaining))} onChange={e=>setSelected(old=>e.target.checked?[...old,p.sku]:old.filter(x=>x!==p.sku))}/></td><td><strong>{p.name}</strong><small>{p.target_category.join(' / ')}</small></td><td>{p.sku}</td><td><button className="outline" type="button" disabled={busy||hasActive||!state.configured||drafts.length>=state.limit} onClick={()=>void act('generate',p.sku)}>Research</button></td></tr>)}{state&&!state.candidates.length&&<tr><td colSpan={4}>Brak kandydatów bez opisów</td></tr>}</tbody></table></div>
  </div>:<div className="rpm-ai-results">
   <div className="rpm-ai-result-filters"><label htmlFor="rpm-ai-result-filter">Status</label><select id="rpm-ai-result-filter" value={filter} onChange={e=>{setFilter(e.target.value);setDetailSku('');setDetailTab('spec')}}><option value="all">Wszystkie ({drafts.length})</option><option value="review">Do weryfikacji ({reviewCount})</option><option value="problems">Problemy ({problemCount})</option><option value="requested">W trakcie</option></select></div>
   <div className="rpm-ai-split">
    <div className="rpm-ai-result-list" aria-label="Lista wyników">{visible.map(d=><button type="button" className="rpm-ai-result-item" key={d.sku} aria-pressed={detail?.sku===d.sku} onClick={()=>openDetail(d.sku)}><strong>{d.product.name}</strong><small>{d.sku} · {fieldCount(d)} parametrów · {d.sources.length} źródeł</small><span className={'rpm-ai-phase is-'+d.phase}>{phaseLabel(d.phase)}</span></button>)}{!visible.length&&<p className="rpm-ai-empty">Brak wyników w tym widoku.</p>}</div>
    {detail&&((d:Draft)=><article className="rpm-ai-detail" key={d.sku}>
     <header><span className={'rpm-ai-phase is-'+d.phase}>{phaseLabel(d.phase)}</span><h3>{d.product.name}</h3><small>{d.sku} · {formatNumber(d.input_tokens+d.output_tokens)} tokenów</small></header>
     {!d.diagnostic&&(d.phase==='rejected'||d.phase==='failed')&&<p className="rpm-ai-empty">Brak zapisanego powodu odrzucenia. Starsze próby mogły nie zachować diagnostyki.</p>}{d.phase==='rejected'&&<div className="rpm-ai-recovery"><span>{d.has_archive?'Zachowano odpowiedź AI.':'Możliwa analiza zachowanego raportu.'}</span><button type="button" className="outline" disabled={busy||(!d.has_archive&&!d.report)} onClick={()=>void recover(d.sku)}>Przelicz lokalnie · 0 USD</button></div>}{d.diagnostic&&<details className="rpm-ai-diagnostic" open={d.phase!=='review'}><summary><AlertCircle size={16}/> Diagnostyka</summary><p>{d.diagnostic}</p></details>}
     <nav className="rpm-ai-tabs rpm-ai-detail-tabs" aria-label="Szczegóły produktu">{([['spec','Parametry ('+fieldCount(d)+')'],['copy','Opis'],['sources','Źródła ('+d.sources.length+')']] as const).map(([key,label])=><button type="button" className="outline" key={key} aria-pressed={detailTab===key} onClick={()=>setDetailTab(key)}>{label}</button>)}</nav>
     <div className="rpm-ai-detail-content">{detailTab==='spec'?<>{d.intelligence&&groups.map(([key,title])=>{const rows=d.intelligence?.[key]??[];return rows.length>0&&<section className="rpm-ai-spec-group" key={key}><h4>{title}</h4><dl>{rows.map((row,i)=><div key={i}><dt>{key==='fields'?row.label:i+1}</dt><dd>{row.value}</dd><a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label="Sprawdź źródło" title="Sprawdź źródło"><ExternalLink size={15}/></a></div>)}</dl></section>})}{!fieldCount(d)&&<div className="rpm-ai-empty"><p>Brak parametrów strukturalnych.</p><button className="outline" type="button" onClick={()=>setDetailTab('sources')}>Sprawdź raport i źródła ({d.sources.length})</button></div>}</>:detailTab==='copy'?(d.description?<ProductDescriptionContent description={d.description} name={d.product.name} sku={d.sku}/>:<p className="rpm-ai-empty">Brak opisu gotowego do publikacji.</p>):(d.report?<AiResearchReport report={d.report} sources={d.sources}/>:<div className="rpm-ai-empty"><p>Brak zapisanego raportu.</p>{d.sources.length>0&&<AiResearchReport report="" sources={d.sources}/>}</div>)}</div>
     <footer className="rpm-ai-actions"><button className="outline" type="button" disabled={busy} onClick={()=>onOpen(d.sku,d.phase==='review'?{description:d.description,brand:d.product.brand}:undefined)}>Otwórz edytor</button><button className="primary" type="button" disabled={busy||d.phase!=='review'} onClick={()=>void act('save',d.sku)}>Zapisz szkic</button></footer>
    </article>)(detail)}
   </div>
  </div>}
  <details className="rpm-ai-rules"><summary>Zasady i limity pilotażu</summary><p>Maks. {state?.limit??10} prób, do {researchBatchSize} produktów na partię. Bez automatycznej publikacji i ponowień. Zamknięcie zakładki zatrzyma kolejne zapytania; rozpoczęte może zostać rozliczone.</p></details>
 </section>
}
