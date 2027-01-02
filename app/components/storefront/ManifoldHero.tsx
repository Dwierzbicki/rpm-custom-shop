'use client';
import {ArrowRight,ChevronRight} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import './manifold-hero.css';

export type EngineLink={brand:string;label:string;href:string};

export default function ManifoldHero({engines,en,sticky}:{engines:EngineLink[];en:boolean;sticky:boolean}){
 const action=useRef<HTMLAnchorElement>(null);
 const [past,setPast]=useState(false);
 useEffect(()=>{
  if(!sticky||!action.current||typeof IntersectionObserver==='undefined')return;
  const observer=new IntersectionObserver(([entry])=>setPast(entry.boundingClientRect.bottom<=0));
  observer.observe(action.current);
  return ()=>observer.disconnect();
 },[sticky]);
 const label=en?'Configure your manifold':'Skonfiguruj kolektor';
 return <section className="rpm-mh" aria-labelledby="rpm-home-title">
  <div className="rpm-mh-inner">
   <div className="rpm-mh-heading">
    <strong>{en?'Turbo manifold configurator':'Konfigurator kolektorów turbo'}</strong>
    <h1 id="rpm-home-title">{en?'Your engine.':'Twój silnik.'}<br/>{en?'Your manifold':'Twój kolektor'}<span>.</span></h1>
    <p>{en?'Choose your flange, wastegate and extras. Get a quote in five steps.':'Dobierz flanszę, wastegate i wyposażenie. Poznaj wycenę w pięciu krokach.'}</p>
   </div>
   <img src="/manifold-workshop-lower.webp" alt={en?'RPM Custom turbo manifold':'Kolektor turbo RPM Custom'} fetchPriority="high" width="1200" height="800"/>
   <div className="rpm-mh-start">
    <nav aria-labelledby="rpm-engine-pick">
     <b id="rpm-engine-pick">{en?'Start with your engine':'Zacznij od swojego silnika'}</b>
     <div>{engines.map(({brand,label,href})=><a key={href} href={href}>
      <small>{brand}</small>{label}<ChevronRight aria-hidden size={16}/>
     </a>)}</div>
    </nav>
    <a ref={action} className="rpm-mh-go" href="/konfigurator">{label}<ArrowRight aria-hidden size={19}/></a>
   </div>
  </div>
  {sticky&&past&&<a className="rpm-mh-go rpm-mh-fixed" href="/konfigurator">{label}<ArrowRight aria-hidden size={19}/></a>}
 </section>;
}
