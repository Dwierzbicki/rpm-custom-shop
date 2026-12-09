'use client';
import {useEffect,useRef,useState} from 'react';
import {Upload,Trash2,RotateCcw} from 'lucide-react';
import {DEFAULT_HOMEPAGE_MEDIA,HOMEPAGE_BUILTIN_MEDIA,MAX_HOMEPAGE_MEDIA,validHomepageUploadUrl,homepageMediaRefs,type HomepageMedia,type HomepageSettings} from '../../../lib/homepage-settings';
const ranges=[['desktopX','Komputer – poziomo'],['desktopY','Komputer – pionowo'],['mobileX','Telefon – poziomo'],['mobileY','Telefon – pionowo']] as const;
export default function HomepageMediaEditor({value,disabled,onBusy,onChange}:{value:HomepageSettings;disabled:boolean;onBusy:(busy:boolean)=>void;onChange:(media:HomepageMedia)=>void}){
 const {media}=value;const [busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[lang,setLang]=useState<'pl'|'en'>('pl');
 const latest=useRef(media);latest.current=media;
 const change=useRef(onChange);change.current=onChange;
 const uploadRef=useRef<AbortController|null>(null);
 useEffect(()=>()=>uploadRef.current?.abort(),[]);
 const choices=[...HOMEPAGE_BUILTIN_MEDIA,...media.library.map((src,i)=>({src,label:'Własne zdjęcie '+(i+1)}))];
 async function upload(file:File|undefined){
  if(!file||busy||disabled||uploadRef.current)return;
  if(media.library.length>=MAX_HOMEPAGE_MEDIA){setError('Biblioteka jest pełna. Usuń nieużywaną pozycję.');return}
  if(file.size===0||file.size>5*1024*1024){setError('Wybierz zdjęcie o wielkości maksymalnie 5 MB.');return}
  const controller=new AbortController();uploadRef.current=controller;setBusy(true);onBusy(true);setError('');setStatus('');
  try{
   const body=new FormData();body.set('file',file);
   const response=await fetch('/api/admin/upload?scope=homepage',{method:'POST',body,signal:controller.signal});
   const data=await response.json();if(!response.ok)throw Error(data.error||'Błąd uploadu');
   const url:unknown=data.url;if(!validHomepageUploadUrl(url))throw Error('Nieobsługiwany adres obrazu z serwera.');
   if(controller.signal.aborted)return;
   const current=latest.current;
   if(current.library.length>=MAX_HOMEPAGE_MEDIA&&!current.library.includes(url))throw Error('Biblioteka jest pełna.');
   if(!current.library.includes(url))change.current({...current,library:[...current.library,url]});
   setStatus('Dodano zdjęcie do szkicu. Wybierz miejsce użycia i zapisz ustawienia.');
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Błąd uploadu')}
  finally{if(uploadRef.current===controller){uploadRef.current=null;if(!controller.signal.aborted){setBusy(false);onBusy(false)}}}
 }
 const active=homepageMediaRefs(media),options=choices.map(a=><option key={a.src} value={a.src}>{a.label}</option>);
 const mobile=device==='mobile',pos=mobile?media.hero.mobileX+'% '+media.hero.mobileY+'%':media.hero.desktopX+'% '+media.hero.desktopY+'%';
 return <fieldset className="rpm-settings-card rpm-homepage-merch rpm-homepage-media" disabled={disabled||busy}><legend>Media Manager – zdjęcia i banery</legend>
 <p>Wybierz istniejącą grafikę albo dodaj własną. Zdjęcia przesłane do Cloudinary są publiczne; do strony trafiają dopiero po zapisaniu konfiguracji. Nie przesyłaj prywatnych dokumentów ani zdjęć.</p>
 <div className="rpm-homepage-media-columns">
 <section><h3>Biblioteka zdjęć</h3><label className="rpm-homepage-upload"><Upload size={19}/> Dodaj zdjęcie JPG, PNG lub WEBP (maks. 5 MB)<input type="file" aria-label="Dodaj zdjęcie HP" accept="image/jpeg,image/png,image/webp" disabled={busy||media.library.length>=MAX_HOMEPAGE_MEDIA} onChange={e=>{const file=e.target.files?.[0];e.target.value='';void upload(file)}}/></label>
 {busy&&<p role="status">Przesyłanie zdjęcia…</p>}{error&&<p role="alert" className="rpm-settings-error">{error}</p>}{status&&<p role="status">{status}</p>}
 <p>Własne zdjęcia: {media.library.length}/{MAX_HOMEPAGE_MEDIA}</p>
 <div className="rpm-homepage-media-grid">{media.library.map((url,i)=><div key={url} className="rpm-homepage-media-card"><img src={url} alt={'Własne zdjęcie '+(i+1)} loading="lazy" decoding="async" referrerPolicy="no-referrer"/><small>{active.includes(url)?'Używane w banerze':'Nieużywane'}</small><button type="button" className="outline" aria-label={'Usuń zdjęcie '+(i+1)+' z biblioteki'} disabled={active.includes(url)} onClick={()=>onChange({...media,library:media.library.filter(src=>src!==url)})}><Trash2 size={16}/> Usuń</button></div>)}</div>
 <small>Usuwanie z biblioteki odłącza od konfiguracji; nie kasuje pliku w Cloudinary ani w innych częściach sklepu.</small>
 <h3>Grafiki dostępne w projekcie</h3><div className="rpm-homepage-media-grid">{HOMEPAGE_BUILTIN_MEDIA.map(a=><div key={a.src} className="rpm-homepage-media-card"><img src={a.src} alt={a.label} loading="lazy" decoding="async"/><small>{a.label}</small></div>)}</div>
 </section>
 <section><h3>Przypisanie grafik</h3>
 <label>Grafika hero<select aria-label="Grafika hero" value={media.hero.src} onChange={e=>onChange({...media,hero:{...media.hero,src:e.target.value}})}>{options}</select></label>
 <label>Zdjęcie sekcji kolektorów<select aria-label="Zdjęcie sekcji kolektorów" value={media.workshop} onChange={e=>onChange({...media,workshop:e.target.value})}>{options}</select></label>
 <label>Zdjęcie MotoLab<select aria-label="Zdjęcie MotoLab" value={media.motolab} onChange={e=>onChange({...media,motolab:e.target.value})}>{options}</select></label>
 <div className="rpm-homepage-media-assigned">{[{name:'Kolektory',src:media.workshop},{name:'MotoLab',src:media.motolab}].map(a=><figure key={a.name}><img src={a.src} alt="" loading="lazy" referrerPolicy="no-referrer"/><figcaption>{a.name}</figcaption></figure>)}</div>
 <h3>Kadrowanie hero</h3><p>Przesuń punkt skupienia obrazu. Kadrowanie nie zmienia oryginalnego pliku.</p>
 {ranges.map(([key,label])=><label key={key} className="rpm-homepage-crop-range"><span>{label}: {media.hero[key]}%</span><input type="range" min={0} max={100} step={1} aria-label={label} value={media.hero[key]} onChange={e=>onChange({...media,hero:{...media.hero,[key]:Number(e.target.value)}})}/></label>)}
 <button type="button" className="outline" onClick={()=>onChange({...media,hero:{...DEFAULT_HOMEPAGE_MEDIA.hero,src:media.hero.src}})}><RotateCcw size={16}/> Resetuj kadrowanie</button>
 <h3>Podgląd kadru i tekstu</h3><div className="rpm-homepage-preview-controls"><div role="group" aria-label="Urządzenie podglądu">{([['desktop','Komputer'],['tablet','Tablet'],['mobile','Telefon']] as const).map(([id,label])=><button type="button" key={id} className="outline" aria-pressed={device===id} onClick={()=>setDevice(id)}>{label}</button>)}</div><div role="group" aria-label="Język podglądu">{(['pl','en'] as const).map(l=><button type="button" key={l} className="outline" aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div></div>
 <div className={'rpm-homepage-media-preview '+device} data-testid="homepage-media-preview"><img src={media.hero.src} alt="" style={{objectPosition:pos}} referrerPolicy="no-referrer"/><div><small>PERFORMANCE / FABRICATION / ENGINEERING</small><strong>{lang==='pl'?value.hero.titlePl:value.hero.titleEn}</strong><p>{lang==='pl'?value.hero.descriptionPl:value.hero.descriptionEn}</p></div></div>
 <small>Orientacyjny podgląd kadru hero (nie jest pełnym podglądem strony ani dokładnym odwzorowaniem typografii).</small>
 </section></div></fieldset>;
}
