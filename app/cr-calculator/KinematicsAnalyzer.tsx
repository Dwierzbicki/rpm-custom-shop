'use client';
import {useMemo,useState} from 'react';
import {kinematicSummary,pistonKinematics,type EngineParams} from './model';
import styles from './cr-calculator.module.css';

type Metric='travel'|'velocity'|'acceleration'|'rodAngle'|'inertiaForce';
const metrics:Record<Metric,{label:string;unit:string;scale:number}>={
 travel:{label:'Położenie tłoka od GMP',unit:'mm',scale:1},
 velocity:{label:'Prędkość tłoka',unit:'m/s',scale:1},
 acceleration:{label:'Przyspieszenie tłoka',unit:'m/s²',scale:1},
 rodAngle:{label:'Wychylenie korbowodu',unit:'°',scale:1},
 inertiaForce:{label:'Siła bezwładności masy posuwistej',unit:'kN',scale:.001},
};
const fmt=(n:number,d=2)=>Number.isFinite(n)?n.toLocaleString('pl-PL',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const numeric=(s:string)=>s.trim()?Number(s.replace(',','.')):NaN;
type Sample=ReturnType<typeof kinematicSummary>['samples'][number];
function Plot({series,comparison,metric,angle}:{series:Sample[];comparison:Sample[]|null;metric:Metric;angle:number}){
 const meta=metrics[metric],x0=70,y0=20,w=560,h=185;
 const all=[...series,...(comparison??[])].map(s=>s[metric]*meta.scale).filter(Number.isFinite);
 if(!all.length)return <p className={styles.helper}>Podaj masę posuwistą, aby obliczyć siłę bezwładności.</p>;
 let lo=Math.min(0,...all),hi=Math.max(0,...all);
 if(hi-lo<1e-10){lo-=1;hi+=1;}
 const margin=(hi-lo)*.08;lo-=margin;hi+=margin;
 const x=(a:number)=>x0+a/360*w,y=(v:number)=>y0+(hi-v)/(hi-lo)*h;
 const path=(s:Sample[])=>s.filter(v=>Number.isFinite(v[metric])).map((v,i)=>(i?'L':'M')+x(v.angle).toFixed(2)+' '+y(v[metric]*meta.scale).toFixed(2)).join(' ');
 const cursor=((angle%360)+360)%360;
 return <svg viewBox="0 0 655 240" width="100%" role="img" aria-label={meta.label+' w funkcji kąta wału'}>
  <rect x={x0} y={y0} width={w} height={h} rx="4" fill="#0c141e" stroke="#344354"/>
  {Array.from({length:5},(_,i)=>{const v=lo+(hi-lo)*i/4;return <g key={i}><line x1={x0} y1={y(v)} x2={x0+w} y2={y(v)} stroke="#314153" strokeWidth=".7"/><text x={x0-7} y={y(v)+4} textAnchor="end" fill="#aebdca" fontSize="10">{fmt(v,Math.abs(hi-lo)<10?2:0)}</text></g>})}
  {[0,90,180,270,360].map(a=><g key={a}><line x1={x(a)} x2={x(a)} y1={y0} y2={y0+h} stroke="#344354" strokeDasharray="3 4"/><text x={x(a)} y={y0+h+17} textAnchor="middle" fill="#aebdca" fontSize="10">{a}°</text></g>)}
  <line x1={x0} x2={x0+w} y1={y(0)} y2={y(0)} stroke="#74889b" strokeWidth=".8"/>
  {comparison&&<path d={path(comparison)} fill="none" stroke="#64c8ed" strokeWidth="1.7" strokeDasharray="5 3"/>}
  <path d={path(series)} fill="none" stroke="#ff6079" strokeWidth="2.2"/>
  <line x1={x(cursor)} x2={x(cursor)} y1={y0} y2={y0+h} stroke="#e8eff6" strokeWidth="1" strokeDasharray="3 3"/>
  <text x={x0} y="12" fontSize="10" fill="#aebdca">{meta.unit}</text>
  <text x={x0+w/2} y="238" textAnchor="middle" fontSize="10" fill="#aebdca">Kąt wału · GMP 0° / DMP 180°</text>
 </svg>;
}
export default function KinematicsAnalyzer({params,baseline,angle}:{params:EngineParams;baseline:EngineParams|null;angle:number}){
 const [rpm,setRpm]=useState(7500),[mass,setMass]=useState(''),[massA,setMassA]=useState(''),[metric,setMetric]=useState<Metric>('velocity'),[compare,setCompare]=useState(true);
 const m=numeric(mass),ma=numeric(massA);
 const validMass=Number.isFinite(m)&&m>0&&m<=3000;
 const validMassA=Number.isFinite(ma)&&ma>0&&ma<=3000;
 const b=useMemo(()=>kinematicSummary(params,rpm,validMass?m:NaN),[params.stroke,params.rodLength,rpm,m,validMass]);
 const a=useMemo(()=>baseline?kinematicSummary(baseline,rpm,validMassA?ma:NaN):null,[baseline,rpm,ma,validMassA]);
 const now=pistonKinematics(params,angle,rpm,validMass?m:NaN);
 const metricRows=[
  ['Średnia prędkość',b.meanSpeed,a?.meanSpeed,'m/s'],
  ['Maks. prędkość',b.peakSpeed,a?.peakSpeed,'m/s'],
  ['Maks. |przyspieszenie|',b.peakAcceleration/9.80665,a?a.peakAcceleration/9.80665:undefined,'g'],
  ['Maks. wychylenie',b.maxRodAngle,a?.maxRodAngle,'°'],
  ['Rod ratio (L / S)',b.rodRatio,a?.rodRatio,''],
  ['Maks. |siła bezwładności|',b.peakInertia/1000,a?a.peakInertia/1000:undefined,'kN']
 ] as const;
 return <section className={styles.kinematicsPanel} aria-label="Analizator kinematyki">
  <div className={styles.panelTitle}><span className={styles.number}>08</span><h2>Engine Kinematics Analyzer</h2></div>
  <p className={styles.helper}>Analiza idealnego mechanizmu korbowego, niezależna od tempa animacji. Jeden cylinder, stała prędkość obrotowa, bez przesunięcia sworznia.</p>
  <div className={styles.kinematicsInputs}>
   <label>Obroty analizy [obr./min]<input type="range" min="500" max="12000" step="100" value={rpm} onChange={e=>setRpm(Number(e.target.value))}/><strong>{rpm.toLocaleString('pl-PL')} obr./min</strong></label>
   <label>Masa posuwista B [g]<input inputMode="decimal" value={mass} onChange={e=>setMass(e.target.value)} placeholder="Wprowadź zmierzoną masę"/></label>
   {baseline&&<label>Masa posuwista A [g]<input inputMode="decimal" value={massA} onChange={e=>setMassA(e.target.value)} placeholder="Wprowadź zmierzoną masę"/></label>}
  </div>
  <small className={styles.helper}>Masa posuwista = tłok + sworzeń + pierścienie + zabezpieczenia + zastępcza masa małego końca korbowodu (zmierzona). Nie wpisuj całej masy korbowodu.</small>
  {((mass.trim()&&!validMass)||(massA.trim()&&baseline&&!validMassA))&&<p className={styles.warning}>Masa poza zakresem: 0–3000 g (bez zera).</p>}
  {baseline&&<label className={styles.kinematicsCheck}><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> Porównaj z zapisanym setupem A</label>}
  <div className={styles.kinematicsStats}>{metricRows.map(([name,value,ref,unit])=><div key={name}><small>{name}</small><strong>{fmt(value)} {unit}</strong>{compare&&a&&<span>A: {fmt(ref??NaN)} {unit}</span>}</div>)}</div>
  <div className={styles.kinematicsTabs} role="group" aria-label="Wybór wykresu">{(Object.keys(metrics) as Metric[]).map(k=><button type="button" key={k} aria-pressed={metric===k} onClick={()=>setMetric(k)}>{({travel:'Położenie',velocity:'Prędkość',acceleration:'Przyspieszenie',rodAngle:'Korbowód',inertiaForce:'Bezwładność'})[k]}</button>)}</div>
  <div className={styles.kinematicsPlot}><Plot series={b.samples} comparison={compare&&a?a.samples:null} metric={metric} angle={angle}/></div>
  <div className={styles.kinematicsLegend}><span>● B · aktualna geometria</span>{compare&&a&&<span>● A · zapisana geometria</span>}<small>Przerywana pionowa: aktualny kąt animacji</small></div>
  <div className={styles.kinematicsInstant}><span>Kąt {fmt(((angle%360)+360)%360,0)}°</span><strong>{fmt(now[metric]*metrics[metric].scale)} {metrics[metric].unit}</strong></div>
  <p className={styles.helper}>Maksima wyznaczane z próbek co 0,5°. Wykresy znaku: ruch od GMP do DMP dodatni, siła bezwładności przeciwnie do przyspieszenia. Wyniki nie są oceną wytrzymałości części ani zaleceniem bezpiecznego limitu obrotów. Nie uwzględniają gazowych sił spalania, tarcia, obciążeń panewki ani obrotowej części masy korbowodu.</p>
 </section>;
}
