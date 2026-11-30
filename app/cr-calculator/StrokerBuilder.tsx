'use client';
import {useEffect,useState} from 'react';
import {COMPONENT_SEED,strokerGeometry,type ComponentRow,type ComponentKind,type EngineFamily} from '../lib/engine-components';
import {type EngineParams} from './model';
import styles from './cr-calculator.module.css';
const n=(s:string)=>s.trim()?Number(s.replace(',','.')):NaN;
const fmt=(x:number,d=2)=>Number.isFinite(x)?x.toLocaleString('pl-PL',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
export default function StrokerBuilder({base,apply}:{base:EngineParams;apply:(params:EngineParams,blockHeight:number,compressionHeight:number)=>void}){
 const [rows,setRows]=useState(COMPONENT_SEED);
 const [catalogState,setCatalogState]=useState('Baza referencyjna');
 const [family,setFamily]=useState<EngineFamily>('BMW M50/M52/M54');
 const [chosen,setChosen]=useState<Record<ComponentKind,string>>({crank:'',rod:'',piston:''});
 const [bore,setBore]=useState(''),[stroke,setStroke]=useState(''),[rod,setRod]=useState(''),[block,setBlock]=useState(''),[ch,setCh]=useState(''),[cc,setCc]=useState('');
 useEffect(()=>{let active=true;fetch('/api/engine-components',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(active&&Array.isArray(data.rows)){setRows(data.rows);setCatalogState(data.fallback?'Baza referencyjna (offline)':'Baza MotoLab');}}).catch(()=>{if(active)setCatalogState('Baza referencyjna (offline)')});return()=>{active=false}},[]);
 const pick=(kind:ComponentKind,id:string)=>{
  setChosen(c=>({...c,[kind]:id}));
  const row=rows.find(r=>r.id===id&&r.kind===kind&&r.family===family);
  if(!row)return;
  if(kind==='crank')setStroke(String(row.dimension));
  if(kind==='rod')setRod(String(row.dimension));
  if(kind==='piston'){setCh(String(row.dimension));setBore(row.bore===null?'':String(row.bore));setCc(row.volume===null?'':String(row.volume));}
 };
 const result=strokerGeometry(base,{bore:n(bore),stroke:n(stroke),rodLength:n(rod),blockHeight:n(block),compressionHeight:n(ch),pistonCc:n(cc)});
 const fields=(label:string,value:string,set:(v:string)=>void,kind?:ComponentKind)=><label>{label}<input inputMode="decimal" value={value} onChange={e=>{set(e.target.value);if(kind)setChosen(c=>({...c,[kind]:''}));}} placeholder="Wprowadź wymiar"/></label>;
 const selector=(kind:ComponentKind,label:string)=><label>{label}<select value={chosen[kind]} onChange={e=>pick(kind,e.target.value)}><option value="">Własna część / pomiar</option>{rows.filter(r=>r.family===family&&r.kind===kind).map(r=><option key={r.id} value={r.id}>{r.label} · {r.status==='measured'?'pomiar':r.status==='reference'?'ref.':'niezw.'}</option>)}</select>{rows.filter(r=>r.id===chosen[kind]).map(r=><small key={r.id}>{r.note||'Wymiar referencyjny, nie potwierdzenie dopasowania.'} {r.source.startsWith('https://')?<a href={r.source} target="_blank" rel="noopener noreferrer">Źródło ↗</a>:r.source}</small>)}</label>;
 return <section className={styles.panel}>
  <div className={styles.panelTitle}><span className={styles.number}>07</span><h2>Stroker Builder</h2></div>
  <p className={styles.helper}>Zbuduj zestaw z wału, korbowodu i tłoka. Wysokość bloku i objętość denka wymagają pomiaru lub danych konkretnej części.</p>
  <div className={styles.measurementCalc}>
   <small>{catalogState} · {rows.filter(r=>r.family===family).length} pozycji</small>
   <label>Rodzina komponentów<select value={family} onChange={e=>{setFamily(e.target.value as EngineFamily);setChosen({crank:'',rod:'',piston:''});setBore('');setStroke('');setRod('');setBlock('');setCh('');setCc('')}}><option>BMW M50/M52/M54</option><option>Toyota 2JZ</option></select></label>
   <button type="button" className={styles.saveButton} onClick={()=>{setChosen({crank:'',rod:'',piston:''});setBore(String(base.bore));setStroke(String(base.stroke));setRod(String(base.rodLength));setCc(String(base.pistonCc));setBlock('');setCh('')}}>Pobierz wymiary z aktualnego CR</button>
   {selector('crank','Wał korbowy')}{fields('Skok [mm]',stroke,setStroke,'crank')}
   {selector('rod','Korbowód')}{fields('Długość oś–oś [mm]',rod,setRod,'rod')}
   {selector('piston','Tłok')}{fields('Średnica cylindra [mm]',bore,setBore,'piston')}{fields('Wysokość kompresyjna CH [mm]',ch,setCh,'piston')}{fields('Objętość denka [cm³] (+ wklęsłość)',cc,setCc,'piston')}
   {fields('Wysokość bloku od osi wału [mm]',block,setBlock)}
   <div className={styles.measurementRow}><span>Pojemność</span><strong>{fmt(result.calc.displacement,1)} cm³</strong></div>
   <div className={styles.measurementRow}><span>Deck</span><strong>{fmt(result.deck,3)} mm</strong></div>
   <div className={styles.measurementRow}><span>CH dla aktualnego deck</span><strong>{fmt(result.requiredCH,3)} mm</strong></div>
   <div className={styles.measurementRow}><span>Rod ratio</span><strong>{fmt(result.rodRatio,3)}</strong></div>
   <div className={styles.measurementRow}><span>Nominalny squish</span><strong>{fmt(result.squish,3)} mm</strong></div>
   <div className={styles.measurementRow}><span>CR z aktualną głowicą i uszczelką</span><strong>{fmt(result.calc.ratio)} :1</strong></div>
   {Number.isFinite(result.deck)&&(result.deck< -2||result.deck>4)&&<p className={styles.warning}>Deck poza zakresem kalkulatora. Zmień geometrię.</p>}
   {Number.isFinite(n(bore))&&base.gasketBore<n(bore)&&<p className={styles.warning}>Otwór aktualnej uszczelki mniejszy od cylindra.</p>}
   {Number.isFinite(result.squish)&&result.squish<=0&&<p className={styles.warning}>Nominalny odstęp tłok–głowica ≤ 0.</p>}
   <button type="button" className={styles.applyButton} disabled={!result.valid} onClick={()=>apply(result.params,n(block),n(ch))}>Przenieś do CR Calculator</button>
   <small>Głowica, uszczelka i liczba cylindrów pochodzą z aktualnego projektu CR. Obliczenie nie sprawdza średnic czopów, sworznia, szerokości korbowodu, kolizji z blokiem, dysz oleju ani luzów zaworowych. Sprawdź każdy element przed zakupem.</small>
  </div>
 </section>;
}
