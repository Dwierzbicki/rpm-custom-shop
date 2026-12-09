'use client';
import {useEffect,useRef,useState} from 'react';
import {Monitor,Tablet,Smartphone,X,Eye} from 'lucide-react';
import {parseHomepage,type HomepageSettings} from '../../../lib/homepage-settings';
import {HOMEPAGE_PREVIEW_PATH,HOMEPAGE_PREVIEW_DEVICES,HOMEPAGE_PREVIEW_READY,trustedPreviewEvent,type HomepagePreviewDevice,type HomepagePreviewMessage} from '../../../lib/homepage-preview';
const icons={desktop:Monitor,tablet:Tablet,mobile:Smartphone};
export default function HomepagePreview({draft,disabled,historyRevision}:{draft:HomepageSettings;disabled:boolean;historyRevision?:number}){
 const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLIFrameElement>(null),area=useRef<HTMLDivElement>(null),opener=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[ready,setReady]=useState(false),[timedOut,setTimedOut]=useState(false),[device,setDevice]=useState<HomepagePreviewDevice>('desktop'),[lang,setLang]=useState<'pl'|'en'>('pl'),[available,setAvailable]=useState(0);
 const snapshot=parseHomepage(draft);
 const dims=HOMEPAGE_PREVIEW_DEVICES[device],scale=Math.min(1,(available||dims.width)/dims.width);
 const latest=useRef<HomepagePreviewMessage|null>(null);
 latest.current=snapshot?{type:'rpm-homepage-preview-draft-v1',homepage:snapshot,lang}:null;
 const send=()=>{if(latest.current)frame.current?.contentWindow?.postMessage(latest.current,window.location.origin)};
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{if(!trustedPreviewEvent(event,window.location.origin,frame.current?.contentWindow)||event.data!==HOMEPAGE_PREVIEW_READY)return;setReady(true);setTimedOut(false);send()};
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[]);
 useEffect(()=>{if(open&&ready)send()},[open,ready,lang,draft]);
 useEffect(()=>{if(!open||!area.current)return;const el=area.current;const measure=()=>setAvailable(el.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[open]);
 useEffect(()=>{if(!open||ready)return;const timer=window.setTimeout(()=>setTimedOut(true),12000);return()=>window.clearTimeout(timer)},[open,ready]);
 function show(){if(!snapshot||disabled)return;setReady(false);setTimedOut(false);setOpen(true);dialog.current?.showModal()}
 return <>
 <button ref={opener} type="button" className="outline" disabled={disabled||!snapshot} onClick={show}><Eye size={17}/> {historyRevision===undefined?'Podgląd całego HP':'Podgląd wersji '+historyRevision}</button>
 <dialog ref={dialog} className="rpm-homepage-preview-dialog" aria-label="Podgląd całej strony głównej" onClose={()=>{setOpen(false);setReady(false);opener.current?.focus()}}>
  <div className="rpm-homepage-preview-toolbar"><div><strong>{historyRevision===undefined?'Podgląd szkicu HP':'Podgląd wersji '+historyRevision}</strong><small>{historyRevision===undefined?'Nieopublikowany':'Zapisana konfiguracja · aktualne dane katalogu'} · nawigacja i zakupy wyłączone</small></div><button type="button" className="outline" aria-label="Zamknij podgląd HP" onClick={()=>dialog.current?.close()}><X size={20}/></button></div>
  <div className="rpm-homepage-preview-toolbar"><div role="group" aria-label="Rozdzielczość strony">{(Object.keys(HOMEPAGE_PREVIEW_DEVICES) as HomepagePreviewDevice[]).map(id=>{const Icon=icons[id],d=HOMEPAGE_PREVIEW_DEVICES[id];return <button key={id} type="button" className="outline" aria-pressed={device===id} onClick={()=>setDevice(id)}><Icon size={16}/> {d.label} · {d.width} px</button>})}</div><div role="group" aria-label="Język strony">{(['pl','en'] as const).map(l=><button type="button" className="outline" key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div></div>
  {!ready&&<p role={timedOut?'alert':'status'}>{timedOut?'Nie udało się otworzyć podglądu. Zamknij okno i sprawdź sesję administratora.':'Ładowanie podglądu…'}</p>}
  {open&&<div ref={area} className="rpm-homepage-preview-area"><div className="rpm-homepage-preview-frame-box" style={{width:dims.width*scale,height:dims.height*scale}}><iframe ref={frame} title="Szkic strony RPM Custom" src={HOMEPAGE_PREVIEW_PATH} sandbox="allow-scripts allow-same-origin" onLoad={send} style={{width:dims.width,height:dims.height,transform:'scale('+scale+')'}}/></div></div>}
  <p className="rpm-homepage-preview-note">Rzeczywiste komponenty i szerokość okna. Automatyczne rekomendacje mogą różnić się przy kolejnym losowaniu. Dane katalogu są aktualne w chwili odczytu.</p>
 </dialog></>;
}
