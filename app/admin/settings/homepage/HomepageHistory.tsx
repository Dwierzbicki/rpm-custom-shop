'use client';
import {useEffect,useState} from 'react';
import {History,RotateCcw} from 'lucide-react';
import {parseHomepage,type HomepageSettings} from '../../../lib/homepage-settings';
import type {HomepageHistoryEntry,HomepageHistoryPage} from '../../../lib/homepage-history';
import HomepagePreview from './HomepagePreview';
const endpoint='/api/admin/settings/homepage/history';
const dateFormat=new Intl.DateTimeFormat('pl-PL',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Warsaw'});
function parsePage(value:HomepageHistoryPage):HomepageHistoryPage{
 if(!Array.isArray(value.entries)||value.entries.length>20)throw Error('Nieprawidłowa historia');
 const entries=value.entries.map(entry=>{
  const homepage=parseHomepage(entry.homepage);
  if(!homepage||homepage.revision<1||typeof entry.current!=='boolean'||typeof entry.publishedAt!=='string'||!Number.isFinite(Date.parse(entry.publishedAt)))throw Error('Nieprawidłowa wersja');
  return {...entry,homepage};
 });
 if(value.nextBefore!==null&&(!Number.isSafeInteger(value.nextBefore)||value.nextBefore!==entries.at(-1)?.homepage.revision))throw Error('Nieprawidłowa historia');
 return {entries,nextBefore:value.nextBefore};
}
export default function HomepageHistory({revision,disabled,onRestore}:{revision:number;disabled:boolean;onRestore:(value:HomepageSettings)=>void}){
 const [entries,setEntries]=useState<HomepageHistoryEntry[]>([]),[nextBefore,setNextBefore]=useState<number|null>(null),[selected,setSelected]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState<number|null>(null),[reload,setReload]=useState(0);
 useEffect(()=>{setPage(null);setSelected(null);setEntries([]);setNextBefore(null)},[revision]);
 useEffect(()=>{
  const controller=new AbortController();setBusy(true);setError('');
  fetch(endpoint+(page===null?'':'?'+new URLSearchParams({before:String(page)})),{cache:'no-store',signal:controller.signal}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Błąd odczytu');return parsePage(data)}).then(data=>{
   if(controller.signal.aborted)return;
   setEntries(data.entries);setNextBefore(data.nextBefore);setSelected(null);
  }).catch(e=>{if(!controller.signal.aborted){setEntries([]);setNextBefore(null);setSelected(null);setError(e.message)}}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
  return()=>controller.abort();
 },[revision,page,reload]);
 const active=entries.find(e=>e.homepage.revision===selected);
 return <fieldset className="rpm-settings-card rpm-homepage-history" disabled={disabled}><legend><History size={17}/> Historia publikacji</legend>
 <p>Każdy udany zapis zachowuje poprzednią konfigurację. Wczytanie wersji nie zmienia strony publicznej, dopóki nie wybierzesz „Zapisz i opublikuj”. Historia zaczyna się od konfiguracji dostępnej w chwili wdrożenia tej funkcji.</p>
 {busy&&<p role="status">Ładowanie historii…</p>}{error&&<p role="alert" className="rpm-settings-error">{error}</p>}
 {!busy&&!error&&entries.length===0&&<p>Brak zapisanych publikacji. Pierwsza pojawi się po zapisaniu HP.</p>}
 <div className="rpm-homepage-history-actions"><button type="button" className="outline" disabled={busy} onClick={()=>{setPage(null);setReload(n=>n+1)}}>Odśwież / najnowsze</button><button type="button" className="outline" disabled={busy||nextBefore===null} onClick={()=>setPage(nextBefore)}>Starsze wersje</button></div>
 {!busy&&!error&&<ol className="rpm-homepage-history-list">{entries.map(entry=>{const h=entry.homepage;return <li key={h.revision}><div><strong>Wersja {h.revision}{entry.current?' · Opublikowana':''}</strong><small>{dateFormat.format(new Date(entry.publishedAt))} · {h.sections.filter(s=>s.enabled).length} sekcji</small><span>{h.hero.titlePl}</span></div><button type="button" className="outline" aria-pressed={selected===h.revision} aria-label={'Pokaż wersję '+h.revision} onClick={()=>setSelected(h.revision)}>Szczegóły</button></li>})}</ol>}
 {!busy&&!error&&active&&<section className="rpm-homepage-history-detail"><h3>Wersja {active.homepage.revision}</h3><p>{active.homepage.hero.titlePl}</p><small>Kategorie: {active.homepage.categories.map(c=>c.pl).join(', ')}. Polecane: {active.homepage.featured.mode==='auto'?'automatyczne':active.homepage.featured.skus.length+' wybranych produktów'}.</small><div className="rpm-homepage-history-actions"><HomepagePreview key={active.homepage.revision} draft={active.homepage} historyRevision={active.homepage.revision} disabled={disabled}/><button type="button" className="outline" disabled={active.current||active.homepage.revision>=revision} onClick={()=>onRestore(active.homepage)}><RotateCcw size={16}/> Wczytaj wersję {active.homepage.revision} jako szkic</button></div></section>}
 <small>Historia przechowuje konfigurację, nie kopię cen, stanów magazynowych ani plików zdjęć. W podglądzie używany jest aktualny katalog.</small>
 </fieldset>;
}
