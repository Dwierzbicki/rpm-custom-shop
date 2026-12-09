'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowUp,ArrowDown,Eye,EyeOff,RotateCcw} from 'lucide-react';
import {DEFAULT_HOMEPAGE,HOMEPAGE_SECTIONS,parseHomepage,type HomepageSettings,type HomepageSectionId} from '../../../lib/homepage-settings';
import {useUnsavedChanges} from '../power-guides/useUnsavedChanges';
import HomepageMerchandise from './HomepageMerchandise';
import HomepageMediaEditor from './HomepageMediaEditor';
import HomepagePreview from './HomepagePreview';
import HomepageHistory from './HomepageHistory';
import {homepageRestoreDraft} from '../../../lib/homepage-history';
import './homepage.css';
const endpoint='/api/admin/settings/homepage';
const fields=[['titlePl','Nagłówek PL',75],['titleEn','Nagłówek EN',75],['descriptionPl','Opis PL',260],['descriptionEn','Opis EN',260]] as const;
export default function HomepageAdmin(){
 const [draft,setDraft]=useState<HomepageSettings|null>(null),[baseline,setBaseline]=useState<HomepageSettings|null>(null);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 const dirty=!!draft&&!!baseline&&JSON.stringify(draft)!==JSON.stringify(baseline);
 useUnsavedChanges(dirty);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(endpoint,{cache:'no-store',signal:controller.signal}).then(async r=>{const data=await r.json();const parsed=parseHomepage(data.homepage);if(!r.ok||!parsed)throw Error(data.error||'Błąd odczytu');if(!controller.signal.aborted){setDraft(parsed);setBaseline(parsed)}}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[]);
 function move(index:number,delta:number){setDraft(d=>{if(!d)return d;const to=index+delta;if(to<0||to>=d.sections.length)return d;const sections=[...d.sections];[sections[index],sections[to]]=[sections[to],sections[index]];return {...d,sections}});setSuccess('')}
 function toggle(id:HomepageSectionId){if(HOMEPAGE_SECTIONS.find(s=>s.id===id)?.required)return;setDraft(d=>d?{...d,sections:d.sections.map(s=>s.id===id?{...s,enabled:!s.enabled}:s)}:d);setSuccess('')}
 async function save(e:React.FormEvent){
  e.preventDefault();if(!draft||!dirty||saving||uploading||!parseHomepage(draft))return;
  setSaving(true);setError('');setSuccess('');
  try{const r=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({homepage:draft})});const data=await r.json();const parsed=parseHomepage(data.homepage);if(!r.ok||!parsed)throw Error(data.error||'Błąd zapisu');setDraft(parsed);setBaseline(parsed);setSuccess('Opublikowano. Odśwież stronę główną, aby zobaczyć zmiany.')}
  catch(e){setError(e instanceof Error?e.message:'Błąd zapisu')}finally{setSaving(false)}
 }
 return <main className="admin-page rpm-settings-page rpm-homepage-admin"><div className="admin-top"><div><Link href="/admin/settings" className="admin-back">← Wszystkie ustawienia</Link><span className="eyebrow">RPM CUSTOM / USTAWIENIA</span><h1>Strona główna</h1><p>Zmieniaj układ bez deploymentu. Zmiany publikują się dopiero po zapisaniu.</p></div><a href="/" target="_blank" rel="noopener noreferrer" className="outline">Otwórz aktualny HP</a></div>
 {loading&&<p role="status">Ładowanie ustawień...</p>}
 {error&&<p role="alert" className="rpm-settings-error">{error}</p>}
 {success&&<p role="status" className="rpm-settings-success">{success}</p>}
 {draft&&<form onSubmit={save} className="rpm-homepage-admin-grid">
 <fieldset className="rpm-settings-card" disabled={saving}><legend>Kolejność i widoczność</legend><p>Hero zawsze jest na początku. Sekcje oznaczone jako wymagane zachowują działające odnośniki w menu.</p><ol className="rpm-homepage-section-list">{draft.sections.map((s,i)=>{const meta=HOMEPAGE_SECTIONS.find(x=>x.id===s.id)!;return <li key={s.id}><span className="rpm-homepage-index">{i+1}</span><div><strong>{meta.label}</strong><small>{meta.required?'Wymagana':s.enabled?'Widoczna':'Ukryta'}</small></div><div className="rpm-homepage-section-actions"><button type="button" className="outline" aria-label={'Przenieś wyżej: '+meta.label} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button type="button" className="outline" aria-label={'Przenieś niżej: '+meta.label} disabled={i===draft.sections.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button type="button" className="outline" aria-label={'Widoczność: '+meta.label} aria-pressed={s.enabled} disabled={meta.required} onClick={()=>toggle(s.id)}>{s.enabled?<Eye size={16}/>:<EyeOff size={16}/>}</button></div></li>})}</ol><p><Link href="/admin/community">Edytuj treść RPM Community</Link></p></fieldset>
 <fieldset className="rpm-settings-card" disabled={saving}><legend>Tekst banera hero</legend><div className="rpm-homepage-fields">{fields.map(([key,label,max])=><label key={key}>{label}{max===75?<input required maxLength={max} value={draft.hero[key]} onChange={e=>{setDraft({...draft,hero:{...draft.hero,[key]:e.target.value}});setSuccess('')}}/>:<textarea required maxLength={max} rows={4} value={draft.hero[key]} onChange={e=>{setDraft({...draft,hero:{...draft.hero,[key]:e.target.value}});setSuccess('')}}/>}<small>{draft.hero[key].length}/{max}</small></label>)}</div><div className="rpm-homepage-copy-preview"><small>Podgląd tekstu PL</small><h2>{draft.hero.titlePl}</h2><p>{draft.hero.descriptionPl}</p></div></fieldset>
 <HomepageMediaEditor value={draft} disabled={saving} onBusy={setUploading} onChange={media=>{setDraft(current=>current?{...current,media}:current);setSuccess('')}}/>
 <HomepageMerchandise value={draft} disabled={saving} onChange={next=>{setDraft(next);setSuccess('')}}/>
 <HomepageHistory revision={baseline?.revision??0} disabled={saving||uploading} onRestore={snapshot=>{if(!baseline||saving||uploading)return;const next=homepageRestoreDraft(snapshot,baseline.revision);if(!next)return;if(dirty&&!window.confirm('Zastąpić bieżące niezapisane zmiany wybraną wersją?'))return;setDraft(next);setError('');setSuccess('Wczytano wersję '+snapshot.revision+' jako szkic. Sprawdź podgląd i opublikuj, aby zastosować zmiany.')}}/>
 <div className="rpm-homepage-savebar"><HomepagePreview draft={draft} disabled={saving||uploading}/><span>{dirty?'Niezapisane zmiany':'Wszystkie zmiany zapisane'}</span><button type="button" className="outline" disabled={!dirty||saving||uploading} onClick={()=>{setDraft(baseline);setSuccess('');setError('')}}>Cofnij zmiany</button><button type="button" className="outline" disabled={saving||uploading} onClick={()=>{setDraft({...DEFAULT_HOMEPAGE,revision:draft.revision});setSuccess('')}}><RotateCcw size={16}/> Ustaw domyślne</button><button className="primary" disabled={!dirty||saving||uploading||!parseHomepage(draft)}>{saving?'Zapisywanie...':'Zapisz i opublikuj'}</button></div>
 </form>}
 </main>;
}
