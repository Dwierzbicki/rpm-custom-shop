'use client';
import {useEffect,useState} from 'react';
export const RPM_LOADER_DELAY_MS=700;
type Props={lang?:'pl'|'en';title?:string;description?:string;variant?:'page'|'section';skeleton?:boolean};
export default function RpmLoader({lang='pl',title,description,variant='page',skeleton=false}:Props){
 const en=lang==='en';
 const [visible,setVisible]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setVisible(true),RPM_LOADER_DELAY_MS);return()=>clearTimeout(timer)},[]);
 return <div className={'rpm-loader rpm-loader--'+variant+(visible?'':' rpm-loader--pending')} role={visible?'status':undefined} aria-live={visible?'polite':undefined} aria-hidden={!visible} aria-busy="true" data-rpm-loader={visible?variant:undefined}>
  <div className="rpm-loader-panel">
   <div className="rpm-loader-brand" aria-hidden="true"><img src="/optimized/logo.webp" alt="" width={1024} height={350}/></div>
   <div className="rpm-loader-kicker" aria-hidden="true">RPM CUSTOM <span/> PERFORMANCE</div>
   <strong className="rpm-loader-title">{title??(en?'Preparing your page':'Przygotowujemy stronę')}</strong>
   <p>{description??(en?'Loading the content for your next project.':'Ładujemy zawartość dla Twojego projektu.')}</p>
   <div className="rpm-loader-track" aria-hidden="true"><span/></div>
   <div className="rpm-loader-dots" aria-hidden="true"><i/><i/><i/></div>
  </div>
  {skeleton&&<div className="rpm-loader-skeletons" aria-hidden="true">{Array.from({length:3},(_,i)=><div key={i}><span/><i/><i/></div>)}</div>}
 </div>
}
