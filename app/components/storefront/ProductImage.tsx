'use client';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import {helChart,shouldShowHelChart} from '../../lib/fmic-display';
import {useState} from 'react';
import {PackageOpen} from 'lucide-react';
export default function ProductImage({src,alt,className,priority=false,sizes,onUnavailable}:{sizes?:string;onUnavailable?:(url:string)=>void;src?:string|null;alt:string;className?:string;priority?:boolean}){
 const {t,lang}=useStorefrontLanguage();
 const optimized=src?.startsWith('https://res.cloudinary.com/if1bnaya/image/upload/v')?src.replace('/image/upload/','/image/upload/f_auto,q_auto,c_limit,w_640/'):src;
 const responsive=optimized&&optimized!==src&&optimized.includes('f_auto,q_auto,c_limit,w_640/');
 const candidates=responsive?[160,320,480,640,960,1280].map(w=>optimized!.replace('w_640/','w_'+w+'/')+' '+w+'w').join(', '):undefined;
 const [failed,setFailed]=useState<string|null>(null);
 if(src&&failed!==src)return <img className={className} src={optimized ?? undefined} srcSet={candidates} sizes={responsive?(sizes??(priority?'(max-width: 760px) 100vw, (max-width: 1440px) 52vw, 760px':'(max-width: 600px) 50vw, (max-width: 1024px) 33vw, 340px')):undefined} alt={alt} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async" referrerPolicy="no-referrer" onError={()=>{setFailed(src);onUnavailable?.(src)}}/>;
 if(shouldShowHelChart(alt,failed===src?null:src)&&failed!==helChart){
  const label=lang==='en'?'HEL colour guide · illustrative only':'Kolory HEL · zdjęcie poglądowe';
  return <div className="rpm-hel-chart" role="img" aria-label={label+' — '+alt}>
   <img src={helChart} alt="" loading={priority?'eager':'lazy'} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(helChart)}/>
   <span>{label}</span>
  </div>;
 }
 return <div className="rpm-product-placeholder" role="img" aria-label={t('Brak zdjęcia produktu')+': '+alt}>
 <div className="rpm-placeholder-brand"><img src="/optimized/logo.webp" width={1024} height={350} alt="" aria-hidden="true"/></div>
 <PackageOpen className="rpm-placeholder-icon" aria-hidden="true" size={42} strokeWidth={1.4}/>
 <strong>{t("Brak zdjęcia produktu")}</strong><small>{t("Zdjęcie w przygotowaniu")}</small>
 </div>;
}
