'use client';
import {useEffect,useRef,useState} from 'react';
import {Mic,Sparkles,Check,ArrowLeft,NotebookPen} from 'lucide-react';
import {rawVoiceDraft,type VoiceDraft} from '../../lib/office-voice';
import styles from './office.module.css';
export default function VoiceNote({onClose,onUse,jobContext=false}:{jobContext?:boolean;onClose:()=>void;onUse:(draft:VoiceDraft,raw:string)=>void}){
 const [raw,setRaw]=useState(''),[draft,setDraft]=useState<VoiceDraft|null>(null),[configured,setConfigured]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),controller=useRef<AbortController|null>(null);
 useEffect(()=>{const abort=new AbortController();fetch('/api/admin/office/voice',{cache:'no-store',signal:abort.signal}).then(r=>r.ok?r.json():null).then(v=>setConfigured(Boolean(v?.configured))).catch(()=>{});return()=>{abort.abort();controller.current?.abort()}},[]);
 const change=(key:keyof VoiceDraft,value:string)=>setDraft(d=>d?{...d,[key]:value}:d);
 async function analyze(){if(lock.current||!raw.trim())return;lock.current=true;setBusy(true);setError('');setDraft(null);const abort=new AbortController();controller.current=abort;
 try{const r=await fetch('/api/admin/office/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:raw,jobContext}),signal:abort.signal});const v=await r.json();if(!r.ok)throw Error(v.error||'Błąd analizy');setDraft(v.draft)}catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Błąd analizy')}finally{lock.current=false;setBusy(false)}
 }
 const close=()=>{if(!busy&&(!raw.trim()||window.confirm('Zamknąć bez zapisania notatki?')))onClose()};
 return <div className={styles.overlay}><section className={styles.dialog+' '+styles.voiceDialog} role="dialog" aria-modal="true" aria-label="Notatka AI"><div className={styles.heading}><h2><Mic size={20}/> Notatka AI</h2><button type="button" disabled={busy} onClick={close}><ArrowLeft size={17}/> Zamknij</button></div>
 <div className={styles.voiceIntro}><Mic size={26}/><div><strong>Mów, zamiast wpisywać</strong><p>Dotknij pola i użyj mikrofonu na klawiaturze iPhone’a. Możesz też wkleić wiadomość od klienta.</p></div></div>
 <label className={styles.voiceLabel}>Treść wypowiedzi<textarea rows={5} maxLength={4000} value={raw} disabled={busy} placeholder="Np. Dzwonił Michał, kolektor M54 T4, cena 3500 zł. Przypomnij mi jutro o 17…" onChange={e=>{setRaw(e.target.value);setDraft(null);setError('')}}/></label>
 <small>{raw.length}/4000 znaków</small>
 {configured===false&&<p className={styles.voiceHint}>AI wymaga konfiguracji klucza na Render. Dyktowanie i zwykłe notatki działają bez niego.</p>}
 <p className={styles.voiceHint}>Analiza AI wysyła wyłącznie powyższy tekst do OpenAI. Nie wysyła bazy klientów ani nagrania. Pomiń zbędne dane osobowe.</p>
 {error&&<p className={styles.error} role="alert">{error}</p>}
 <div className={styles.actions}><button type="button" className={styles.primary} disabled={busy||!raw.trim()||configured!==true} onClick={()=>void analyze()}><Sparkles size={18}/>{busy?'Analizuję…':'Uporządkuj z AI'}</button><button type="button" disabled={busy||!raw.trim()} onClick={()=>onUse(rawVoiceDraft(raw),raw)}><NotebookPen size={17}/> Zwykła notatka</button></div>
 {draft&&<div className={styles.voicePreview}><h2>Sprawdź rozpoznane dane</h2><p>{jobContext?'Notatka trafi do wybranego zlecenia. Nie zmieniamy jego ceny, terminu ani statusu.':'Nic nie zostało zapisane. Popraw propozycję i przejdź do formularza.'}</p><div className={styles.form}>
 {!jobContext&&<><label>Rodzaj wpisu<select value={draft.kind} onChange={e=>change('kind',e.target.value)}><option value="note">Notatka / przypomnienie</option><option value="job">Nowe zlecenie</option><option value="contact">Kontakt z klientem</option></select></label>
 <label>Tytuł<input maxLength={200} value={draft.title} onChange={e=>change('title',e.target.value)}/></label>
 {draft.kind!=='note'&&<label>Klient<input maxLength={200} value={draft.client} onChange={e=>change('client',e.target.value)}/></label>}
 {draft.kind==='job'&&<><label>Auto / silnik<input value={draft.vehicle} maxLength={300} onChange={e=>change('vehicle',e.target.value)}/></label><label>Ustalona cena (PLN)<input inputMode="decimal" value={draft.price} onChange={e=>change('price',e.target.value)}/></label></>}
 <label>{draft.kind==='job'?'Termin realizacji':'Przypomnienie'}<input type="date" value={draft.due} onChange={e=>change('due',e.target.value)}/></label>{draft.due&&<label>Godzina<input type="time" value={draft.dueTime} onChange={e=>change('dueTime',e.target.value)}/></label>}
 {draft.kind==='job'&&<><label>Kontakt – przypomnienie<input type="date" value={draft.followup} onChange={e=>change('followup',e.target.value)}/></label>{draft.followup&&<label>Godzina kontaktu<input type="time" value={draft.followupTime} onChange={e=>change('followupTime',e.target.value)}/></label>}</>}
 </> }<label className={styles.full}>Ustalenia<textarea rows={5} maxLength={5000} value={draft.notes} onChange={e=>change('notes',e.target.value)}/></label></div>
 {draft.questions.length>0&&<div className={styles.voiceHint}><strong>Do doprecyzowania</strong><ul>{draft.questions.map((q,i)=><li key={i}>{q}</li>)}</ul></div>}
 {!jobContext&&(draft.due&&!draft.dueTime||draft.kind==='job'&&draft.followup&&!draft.followupTime)&&<p className={styles.voiceHint}>Brak godziny: formularz użyje domyślnej 09:00. Możesz ją zmienić przed zapisem.</p>}
 <div className={styles.dialogFooter}><button type="button" className={styles.primary} disabled={!draft.title.trim()} onClick={()=>onUse(draft,raw)}><Check size={18}/> Przejdź do zapisu</button></div></div>}
 </section></div>
}
