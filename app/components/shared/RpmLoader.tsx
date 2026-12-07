type Props={lang?:'pl'|'en';title?:string;description?:string;variant?:'page'|'section';skeleton?:boolean};
export default function RpmLoader({lang='pl',title,description,variant='page',skeleton=false}:Props){
 const en=lang==='en';
 return <div className={'rpm-loader rpm-loader--'+variant} role="status" aria-live="polite" aria-busy="true" data-rpm-loader={variant}>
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
