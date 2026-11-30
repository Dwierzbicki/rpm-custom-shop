'use client';
import {memo,useEffect,useMemo,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {projectPlan,activeSegment} from './project-plan.mjs';
import {compareHeights} from './height-comparison.mjs';
import {simulateStock,stockFrame} from './stock-simulation.mjs';
import {readItbTransfer} from './itb-transfer.mjs';
import {FLAT_TOOLS,DEFAULT_MACHINE,checkTravel,validateMachine,makeTimeline,pointAt,stockFit,suggestStock,setupIssue,formatDuration} from './cam-workspace.mjs';
import MotoLabNavigation from '../components/storefront/MotoLabNavigation';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import './cam.css';

const defaults={width:100,length:100,height:80,bottom:2,diameter:6,step:1.5,clearance:10,feed:400,plunge:100,rpm:6000,origin:'center',strategy:'rough',stepDown:5,allowance:1,finishDiameter:4,finishStep:1,finishFeed:250,finishPlunge:80};
const stockFields=[['width','Szerokość X','mm'],['length','Długość Y','mm'],['height','Wysokość Z','mm'],['bottom','Naddatek od dołu','mm']];
const toolFields=[['diameter','Średnica frezu','mm'],['step','Krok XY','mm'],['clearance','Bezpieczne Z','mm'],['feed','Posuw XY','mm/min'],['plunge','Posuw Z','mm/min'],['rpm','Obroty (info)','rpm']];
function NumericField({label,unit,value,onChange,min=0}){
 return <label className="cam-field"><span>{label}</span><div className="cam-number"><input type="number" step="any" min={min} value={Number.isFinite(value)?value:''} onChange={e=>onChange(e.target.valueAsNumber)}/><span aria-hidden="true">{unit}</span></div></label>;
}
function SectionTitle({number,title,sub}){return <div className="cam-section-title"><span>{number}</span><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div></div>;}
const CodePreview=memo(function CodePreview({code}){return <pre className="cam-code" tabIndex={0} aria-label="Podgląd kodu NC">{code}</pre>;});
function demo(){
 const points=[new THREE.Vector2(25,0),new THREE.Vector2(25,35)];
 for(let i=1;i<=30;i++){const t=i/30;points.push(new THREE.Vector2(25+12*t*t,35+35*t));}
 points.push(new THREE.Vector2(40,70));
 for(let i=30;i>=0;i--){const t=i/30;points.push(new THREE.Vector2(28+12*t*t,35+35*t));}
 points.push(new THREE.Vector2(28,0),new THREE.Vector2(25,0));
 const indexed=new THREE.LatheGeometry(points,96);const g=indexed.toNonIndexed();indexed.dispose();g.rotateX(Math.PI/2);g.computeBoundingBox();return g;
}
function Lines({segments,rapid}){
 const g=useMemo(()=>{const a=[];for(const s of segments)if(s.rapid===rapid)a.push(...s.a,...s.b);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));return g;},[segments,rapid]);
 useEffect(()=>()=>g.dispose(),[g]);
 return <lineSegments geometry={g}><lineBasicMaterial color={rapid?'#fbbf24':'#38d9a9'} transparent opacity={rapid ? .45 : .9}/></lineSegments>;
}
function StockPreview({simulation,frame,height,comparison}){
 const ref=useRef(null);
 const matrix=useMemo(()=>new THREE.Matrix4(),[]);
 useEffect(()=>{
  if(!ref.current||!frame)return;
  for(let y=0;y<simulation.ny;y++)for(let x=0;x<simulation.nx;x++){
   const i=y*simulation.nx+x,h=Math.max(0,frame.heights[i]+height);
   matrix.makeScale(simulation.dx,simulation.dy,h);
   matrix.setPosition(simulation.ox+(x+.5)*simulation.dx,simulation.oy+(y+.5)*simulation.dy,-height+h/2);
   ref.current.setMatrixAt(i,matrix);
   ref.current.setColorAt(i,new THREE.Color(comparison?['#64748b','#22c55e','#f59e0b','#ef4444'][comparison.colors[i]]:'#9aa7b6'));
  }
  ref.current.instanceMatrix.needsUpdate=true;
  if(ref.current.instanceColor)ref.current.instanceColor.needsUpdate=true;
  ref.current.computeBoundingSphere();
 },[simulation,frame,height,matrix,comparison]);
 return <instancedMesh ref={ref} args={[undefined,undefined,simulation.nx*simulation.ny]} frustumCulled={false}>
  <boxGeometry args={[1,1,1]}/><meshStandardMaterial color="#ffffff" roughness={.68} metalness={.28}/>
 </instancedMesh>;
}
function ModelView({geometry,plan,p,showRapids,toolPoint,simulation,frame,viewMode,activeTool,comparison}){
 const shift=useMemo(()=>plan?.shift||[0,0,0],[plan]),center=useMemo(()=>plan?.stockCenter||geometry.boundingBox.getCenter(new THREE.Vector3()).toArray(),[plan,geometry]);
 const span=Math.max(...geometry.boundingBox.getSize(new THREE.Vector3()).toArray(),plan?p.width:0,plan?p.length:0,plan?p.height:0,10);
 const camera=useMemo(()=>({position:[center[0]+span*1.5,center[1]-span*1.5,center[2]+span*1.35],up:[0,0,1],fov:48,near:.1,far:Math.max(10000,span*20)}),[center,span]);
 return <Canvas key={geometry.uuid} camera={camera} dpr={[1,1.5]}>
 <color attach="background" args={['#111820']}/><ambientLight intensity={1.6}/><directionalLight position={[100,-80,150]} intensity={3}/>
 {viewMode==='paths'&&<mesh geometry={geometry} position={shift}><meshStandardMaterial color="#a9b5c3" metalness={.3} roughness={.45} side={THREE.DoubleSide} transparent opacity={plan ? .72 : 1}/></mesh>}
 {viewMode!=='paths'&&simulation&&frame&&<StockPreview simulation={simulation} frame={viewMode==='map'?simulation.frames.at(-1):frame} height={p.height} comparison={viewMode==='map'?comparison:null}/>}
 {plan&&viewMode!=='stock'&&<><mesh position={center}><boxGeometry args={[p.width,p.length,p.height]}/><meshBasicMaterial color="#8798aa" wireframe transparent opacity={.35}/></mesh><Lines segments={plan.segments} rapid={false}/>{showRapids&&<Lines segments={plan.segments} rapid/>}</>}
 {toolPoint&&viewMode!=='map'&&<group position={toolPoint}>{activeTool?.tool==='ball'&&<mesh position={[0,0,(activeTool?.diameter??p.diameter)/2]}><sphereGeometry args={[(activeTool?.diameter??p.diameter)/2,24,16]}/><meshStandardMaterial color="#d8e3f0"/></mesh>}<mesh rotation={[Math.PI/2,0,0]} position={[0,0,12+(activeTool?.tool==='ball'?(activeTool?.diameter??p.diameter)/2:0)]}><cylinderGeometry args={[(activeTool?.diameter??p.diameter)/2,(activeTool?.diameter??p.diameter)/2,24,24]}/><meshStandardMaterial color="#d8e3f0" metalness={.6} roughness={.35}/></mesh><mesh><sphereGeometry args={[Math.max(.35,p.diameter*.1),12,8]}/><meshBasicMaterial color="#ff5472"/></mesh></group>}
 <axesHelper args={[span*.4]}/><OrbitControls makeDefault target={center}/>
 </Canvas>;
}
export default function CamStudio(){
 const [geometry,setGeometry]=useState(null),[name,setName]=useState(''),[p,setP]=useState(defaults),[plan,setPlan]=useState(null),[error,setError]=useState(''),[ack,setAck]=useState(false),[showRapids,setShowRapids]=useState(true),[material,setMaterial]=useState(''),[source,setSource]=useState('');
 const input=useRef(null),request=useRef(0);
 const [rotation,setRotation]=useState([0,0,0]),[machine,setMachine]=useState(DEFAULT_MACHINE),[playing,setPlaying]=useState(false),[time,setTime]=useState(0),[speed,setSpeed]=useState(10),[saved,setSaved]=useState(''),[toolChoice,setToolChoice]=useState('6'),[viewMode,setViewMode]=useState('paths');
 const oriented=useMemo(()=>{if(!geometry)return null;const g=geometry.clone();g.rotateX(rotation[0]*Math.PI/180);g.rotateY(rotation[1]*Math.PI/180);g.rotateZ(rotation[2]*Math.PI/180);g.computeBoundingBox();return g;},[geometry,rotation]);
 useEffect(()=>()=>oriented?.dispose(),[oriented]);
 const timeline=useMemo(()=>plan?makeTimeline(plan.segments,p,machine.rapid):null,[plan,p,machine.rapid]);
 const toolPoint=plan&&timeline?pointAt(plan.segments,timeline,time):null;
 const activeTool=plan&&timeline?activeSegment(plan.segments,timeline,time):null;
 const stockResult=useMemo(()=>{
  if(!plan||!timeline||!['rough','sequence'].includes(plan.strategy))return {simulation:null,error:''};
  try{return {simulation:simulateStock(plan.segments,timeline,p),error:''};}catch(e){return {simulation:null,error:e instanceof Error?e.message:'Błąd symulacji materiału.'};}
 },[plan,timeline,p]);
 const simulation=stockResult.simulation,frame=stockFrame(simulation,time,timeline?.seconds||0);
 const comparisonResult=useMemo(()=>{if(!simulation||!oriented||!plan)return {map:null,error:''};try{return {map:compareHeights(oriented.getAttribute('position').array,plan.shift,simulation,simulation.frames.at(-1)),error:''};}catch(e){return {map:null,error:e.message};}},[simulation,oriented,plan]);
 const comparison=comparisonResult.map;
 const effectiveView=simulation?(viewMode==='map'&&!comparison?'stock':viewMode):'paths';
 useEffect(()=>{try{const m=JSON.parse(localStorage.getItem('rpm-cam-machine-v1')||'null');if(m&&typeof m.name==='string'&&[m.x,m.y,m.z,m.rapid].every(v=>Number.isFinite(v)&&v>0))setMachine(m);}catch{}},[]);
 useEffect(()=>{if(!playing||!timeline)return;let frame,last;const tick=now=>{if(last!==undefined)setTime(t=>Math.min(timeline.seconds,t+(now-last)/1000*speed));last=now;frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[playing,timeline,speed]);
 useEffect(()=>{if(timeline&&time>=timeline.seconds)setPlaying(false);},[time,timeline]);
 useEffect(()=>()=>geometry?.dispose(),[geometry]);
 const invalidate=()=>{setPlan(null);setAck(false);setError('');setPlaying(false);setTime(0);setViewMode('paths');};
 const load=async (file,fromItb=false)=>{if(!file)return;const id=++request.current;invalidate();setSource('');setRotation([0,0,0]);setGeometry(null);setName('Wczytywanie…');try{if(!/\.stl$/i.test(file.name)||file.size>30*1024*1024)throw Error('Wybierz STL do 30 MB.');const data=await file.arrayBuffer();if(id!==request.current)return;const g=new STLLoader().parse(data);if(!g.getAttribute('position')?.count||g.getAttribute('position').count%3||g.getAttribute('position').count>900000){g.dispose();throw Error('Nieprawidłowy STL lub przekroczony limit 300 000 trójkątów.');}g.computeBoundingBox();const b=g.boundingBox;if(!b||![...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)){g.dispose();throw Error('Nieprawidłowe wymiary STL.');}setGeometry(g);setName(file.name);setSource(fromItb?'ITB Designer · geometria STL w mm':'Plik STL');}catch(e){if(id===request.current){setError(e instanceof Error?e.message:'Błąd importu');setName('Brak modelu');}}finally{if(input.current)input.current.value='';}};
 useEffect(()=>{
  let cancelled=false;
  const id=new URLSearchParams(window.location.search).get('itb');
  if(!id){setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');return;}
  setName('Odbieranie projektu ITB…');
  const current=request.current;
  readItbTransfer(id).then(file=>{if(!cancelled&&current===request.current)void load(file,true);}).catch(e=>{if(!cancelled&&current===request.current){setError(e instanceof Error?e.message:'Nie udało się odebrać projektu ITB.');setName('Brak modelu');}});
  return()=>{cancelled=true;};
 },[]);
 const generate=()=>{invalidate();try{if(!oriented)throw Error('Najpierw wczytaj model.');checkTravel(p,machine);const next=projectPlan(oriented.getAttribute('position').array,p);setPlan(next);setViewMode(['rough','sequence'].includes(next.strategy)?'stock':'paths');}catch(e){setError(e instanceof Error?e.message:'Błąd obliczeń');}};
 const download=()=>{if(!plan||!ack)return;const url=URL.createObjectURL(new Blob([plan.gcode],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='RPM_SIMULATION_ONLY.nc';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const size=oriented?.boundingBox?.getSize(new THREE.Vector3());
 const dimensions=size?.toArray(),fit=stockFit(dimensions,p),issue=setupIssue(dimensions,p,machine);
 const changeParam=(key,value)=>{invalidate();setP(v=>({...v,[key]:value}));if(key==='diameter')setToolChoice('custom');};
 const stockSuggestion=()=>{try{const next=suggestStock(dimensions,p.bottom);invalidate();setP(v=>({...v,...next}));}catch(e){setError(e.message);}};
 const loadDemo=()=>{request.current++;invalidate();setSource('');setRotation([0,0,0]);setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');};
 const saveMachine=()=>{try{validateMachine(machine);localStorage.setItem('rpm-cam-machine-v1',JSON.stringify(machine));setSaved('Profil zapisany lokalnie.');}catch(e){setSaved(e.message);}};
 return <div className="rpm-cam-page">
 <StandaloneStorefrontHeader/>
 <main className="rpm-cam">
 <MotoLabNavigation active="cam"/>
 <header className="cam-head"><div><small className="cam-kicker">RPM CUSTOM / MOTOLAB / CNC</small><h1>CAM <em>Studio</em> <span>ALPHA</span></h1><p>Geometria 3D · Ścieżki XYZ · Eksport NC do symulacji</p></div><a className="cam-tool-link" href="/itb-designer">ITB Designer ↗</a></header>
 <div className="cam-warning"><strong>Wyłącznie do symulacji – nie uruchamiaj kodu na maszynie.</strong><details><summary>Ograniczenia algorytmu</summary><p>Obróbka warstwowa i symulacja wysokościowa są eksperymentalne. Nie odwzorowują podcięć ani wszystkich powierzchni. Brak weryfikacji kolizji z modelem, oprawkami i mocowaniami oraz rzeczywistych współrzędnych maszyny. Możliwe jest naruszenie modelu między punktami ścieżki.</p></details></div>
 <div className="cam-workspace">
  <aside className="cam-left">
   <section className="cam-panel"><SectionTitle number="01" title="Geometria" sub="Wybierz i ustaw model"/>
    <label className="cam-upload"><span>Import modelu STL</span><input ref={input} type="file" accept=".stl" onChange={e=>void load(e.target.files?.[0])}/></label>
    <button className="cam-secondary" onClick={loadDemo}>Wczytaj trąbkę testową</button>
    <div className="cam-model-info"><p className="cam-name">{name||'Brak modelu'}</p>{source&&<small role="status">{source}</small>}<div className="cam-dimensions">{['X','Y','Z'].map((a,i)=><div key={a}><span>{a}</span><strong>{dimensions?dimensions[i].toFixed(2):'—'}</strong><small>mm</small></div>)}</div><small>Jednostka STL: mm</small></div>
    <h3>Orientacja modelu</h3><div className="cam-rotation">{['X','Y','Z'].map((axis,i)=><label key={axis}>{axis} [°]<select disabled={!geometry} value={rotation[i]} onChange={e=>{invalidate();setRotation(v=>v.map((a,j)=>j===i?Number(e.target.value):a));}}>{[0,90,180,270].map(a=><option key={a} value={a}>{a}°</option>)}</select></label>)}</div>
    <button className="cam-secondary" disabled={!geometry} onClick={()=>{invalidate();setRotation([0,0,0]);}}>Reset orientacji</button>
   </section>
   <section className="cam-panel"><SectionTitle number="02" title="Półfabrykat" sub="Wymiary, materiał i punkt zerowy"/>
    <label>Materiał (informacyjnie)<input value={material} placeholder="np. aluminium 6082" onChange={e=>setMaterial(e.target.value)}/></label>
    <div className="cam-fields">{stockFields.map(([key,label,unit])=><NumericField key={key} label={label} unit={unit} value={p[key]} onChange={v=>changeParam(key,v)}/>)}</div>
    <button className="cam-secondary" disabled={!dimensions} onClick={stockSuggestion}>Zaproponuj wymiary półfabrykatu</button><small className="cam-hint">Propozycja: +10 mm w X/Y, +5 mm nad modelem. Możesz zmienić każdą wartość.</small>
    <div className={'cam-fit '+(fit.ok?'cam-fit-ok':'cam-fit-error')} role="status">{fit.message}</div>
    <label>Zero XY<select value={p.origin} onChange={e=>changeParam('origin',e.target.value)}><option value="center">Środek półfabrykatu</option><option value="corner">Lewy dolny narożnik</option></select></label>
    <small className="cam-hint">Z0 na górze półfabrykatu. Model centrowany w XY.</small>
   </section>
  </aside>
  <aside className="cam-right">
   <section className="cam-panel"><SectionTitle number="03" title="Obróbka" sub="Narzędzie i parametry ruchu"/>
    <label>Strategia obróbki<select value={p.strategy} onChange={e=>changeParam('strategy',e.target.value)}><option value="rough">Zgrubna warstwowa (Z-level)</option><option value="sequence">Zgrubna + wykańczanie kuliste</option><option value="surface">Raster powierzchniowy (test)</option></select></label>
    {['rough','sequence'].includes(p.strategy)&&<><div className="cam-fields"><NumericField label="Krok Z / warstwa" unit="mm" value={p.stepDown} onChange={v=>changeParam('stepDown',v)}/><NumericField label="Naddatek XY / Z" unit="mm" value={p.allowance} onChange={v=>changeParam('allowance',v)}/></div><small className="cam-hint">Wartości demonstracyjne. Naddatek poszerza obszar ochronny XY i podnosi powierzchnię Z.</small></>}
    <label className="cam-tool-select">Biblioteka frezów<select value={toolChoice} onChange={e=>{invalidate();setToolChoice(e.target.value);if(e.target.value!=='custom')setP(v=>({...v,diameter:Number(e.target.value)}));}}><option value="custom">Własna średnica</option>{FLAT_TOOLS.map(t=><option key={t.id} value={t.diameter}>{t.name}</option>)}</select></label>
    <div className="cam-fields">{toolFields.map(([key,label,unit])=><NumericField key={key} label={label} unit={unit} value={p[key]} onChange={v=>changeParam(key,v)}/>)}</div>
    <small className="cam-hint">Wartości początkowe są demonstracyjne. Obroty nie są eksportowane jako polecenie uruchomienia wrzeciona.</small>
    {p.strategy==='sequence'&&<section className="cam-operation-tree"><h3>Drzewo operacji · Setup 1</h3><div className="cam-operation"><span>01</span><div><strong>Zgrubna Z-level</strong><small>Frez płaski Ø {p.diameter} mm</small></div></div><div className="cam-operation"><span>02</span><div><strong>Wykańczanie kuliste</strong><small>Frez Ball Nose Ø {p.finishDiameter} mm</small></div></div><div className="cam-fields">{[['finishDiameter','Średnica kulista','mm'],['finishStep','Krok XY','mm'],['finishFeed','Posuw XY','mm/min'],['finishPlunge','Posuw Z','mm/min']].map(([key,label,unit])=><NumericField key={key} label={label} unit={unit} value={p[key]} onChange={v=>changeParam(key,v)}/>)}</div><small className="cam-hint">Dwie operacje na jednym półfabrykacie. Brak optymalizacji rest machining i fizycznej wymiany narzędzia.</small></section>}
    <details className="cam-machine"><summary>Profil maszyny XYZ <span>{machine.name||'Profil własny'}</span></summary><label>Nazwa<input value={machine.name} onChange={e=>{setSaved('');setMachine(m=>({...m,name:e.target.value}));}}/></label><div className="cam-fields">{[['x','Zakres X','mm'],['y','Zakres Y','mm'],['z','Zakres Z','mm'],['rapid','Posuw G0','mm/min']].map(([key,label,unit])=><NumericField key={key} label={label} unit={unit} value={machine[key]} onChange={v=>{invalidate();setSaved('');setMachine(m=>({...m,[key]:v}));}}/>)}</div><button className="cam-secondary" onClick={saveMachine}>Zapisz profil</button>{saved&&<p role="status">{saved}</p>}<small className="cam-hint">Kontrola gabarytów, nie położenia fizycznych osi.</small></details>
    <div className="cam-generate"><small>STRATEGIA TESTOWA</small><strong>{p.strategy==='sequence'?'Zgrubna + wykańczająca':p.strategy==='rough'?'Obróbka zgrubna warstwowa':'Raster powierzchni od góry'}</strong><p>{p.strategy==='sequence'?'Frez płaski + kulisty · symulacja wspólnego materiału':p.strategy==='rough'?'Frez płaski · stałe poziomy Z · pełny półfabrykat':'Frez płaski · 3 osie · przygotowany półfabrykat'}</p>{issue&&<p className="cam-error" role="status">{issue}</p>}<button className="cam-primary" disabled={!!issue||!oriented} onClick={generate}>Generuj ścieżki testowe</button>{error&&<p role="alert" className="cam-error">{error}</p>}</div>
   </section>
  </aside>
  <section className="cam-panel cam-viewport"><div className="cam-viewbar"><SectionTitle number="04" title="Widok 3D" sub={plan?'Ścieżki wygenerowane':'Podgląd geometrii'}/>{effectiveView==='paths'&&<label className="cam-toggle"><input type="checkbox" checked={showRapids} onChange={e=>setShowRapids(e.target.checked)}/> Przejazdy G0</label>}</div>
   {simulation&&<div className="cam-view-switch" role="group" aria-label="Tryb podglądu"><button type="button" aria-pressed={effectiveView==='stock'} onClick={()=>setViewMode('stock')}>Materiał 3D</button><button type="button" aria-pressed={effectiveView==='paths'} onClick={()=>setViewMode('paths')} >Model i ścieżki</button>{comparison&&<button type="button" aria-pressed={effectiveView==='map'} onClick={()=>{setPlaying(false);setViewMode('map');}}>Mapa wysokości</button>}</div>}
   {stockResult.error&&<p role="status" className="cam-error">{stockResult.error} Podgląd ścieżek nadal dostępny.</p>}
   <div className="cam-canvas">{oriented?<ModelView key={oriented.uuid+(plan?'plan':'model')} geometry={oriented} plan={plan} p={p} showRapids={showRapids} toolPoint={toolPoint} simulation={simulation} frame={frame} viewMode={effectiveView} activeTool={activeTool} comparison={comparison}/>:<div className="cam-empty">Wczytaj model STL lub trąbkę testową.</div>}</div>
   <div className="cam-legend">{effectiveView==='map'?<span>● Porównanie końcowych wysokości Z</span>:effectiveView==='stock'?<span>● Półfabrykat po obróbce (przybliżenie)</span>:<><span>● Model STL</span><span className="cam-cut">● Ścieżki G1</span><span className="cam-rapid">● Przejazdy G0</span></>}<small>Obrót: przeciągnij · Zoom: rolka</small></div>
   {effectiveView==='map'&&comparison&&<div className="cam-map-legend"><span style={{color:'#22c55e'}}>● ±{comparison.tolerance} mm: zgodność próbki</span><span style={{color:'#f59e0b'}}>● Pozostały materiał</span><span style={{color:'#ef4444'}}>● Poniżej docelowej wysokości</span><span style={{color:'#94a3b8'}}>● Brak odniesienia</span><p>Maks. różnica +{comparison.maxExtra.toFixed(2)} / −{comparison.maxBelow.toFixed(2)} mm. Pomiar siatkowy od góry, nie kontrola tolerancji 3D.</p></div>}
   {comparisonResult.error&&<p className="cam-error">{comparisonResult.error}</p>}
   {simulation&&frame&&<div className="cam-removal"><div><small>Usunięty materiał · szacunek</small><strong>{((effectiveView==='map'?simulation.frames.at(-1):frame).removed/1000).toFixed(1)} cm³ / {(simulation.volume/1000).toFixed(1)} cm³</strong></div><div><strong>{(100*(effectiveView==='map'?simulation.frames.at(-1):frame).removed/simulation.volume).toFixed(1)}%</strong><progress value={(effectiveView==='map'?simulation.frames.at(-1):frame).removed} max={simulation.volume}/></div></div>}
   {timeline&&effectiveView!=='map'&&<div className="cam-player"><div className="cam-player-actions"><button onClick={()=>{if(time>=timeline.seconds)setTime(0);setPlaying(v=>!v);}}>{playing?'Pauza':'Odtwórz'}</button><button onClick={()=>{setPlaying(false);setTime(0);}}>Reset</button><label>Tempo<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,5,10,25,50,100].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><span>{formatDuration(time)} / {formatDuration(timeline.seconds)}</span></div><input aria-label="Pozycja na ścieżce" type="range" min="0" max={timeline.seconds||1} step=".1" value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/><p>{simulation?'Ubytek materiału: siatka wysokościowa, 61 klatek, brak podcięć i kontroli kolizji. Czas przybliżony.':'Animacja ruchu bez usuwania materiału. Czas przybliżony.'}</p></div>}
  </section>
  <section className="cam-panel cam-results"><SectionTitle number="05" title="Wynik i eksport" sub="Podsumowanie programu symulacyjnego"/>
   {plan?<><div className="cam-metrics">{[['Czas szacowany',formatDuration(timeline?.seconds)],['Ruchy',plan.segments.length.toLocaleString('pl-PL')],['Długość G1',Math.round(plan.cutDistance).toLocaleString('pl-PL')+' mm'],[plan.strategy==='rough'?'Warstwy Z':'Rzędy',plan.strategy==='rough'?plan.layers:plan.rows]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
   {plan.operations&&<div className="cam-operation-summary">{plan.operations.map((op,i)=><div key={i}><strong>{i+1}. {op.name}</strong><small>Ø {op.diameter} mm · {op.layers} warstw(y)</small></div>)}</div>}<details className="cam-code-details"><summary>Podgląd G-code (.NC)</summary><CodePreview code={plan.gcode}/></details><div className="cam-export"><label className="cam-ack"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> Rozumiem: plik jest wyłącznie do symulatora, nie do sterowania frezarką.</label><button className="cam-primary" disabled={!ack} onClick={download}>Eksport .NC – symulacja</button></div></>:<div className="cam-empty-result">Ustaw parametry i wygeneruj ścieżki. Tutaj pojawią się czas, statystyki i plik NC.</div>}
   <a className="cam-external" href="https://camotics.org/" target="_blank" rel="noreferrer">Otwórz CAMotics ↗</a>
  </section>
 </div>
 </main></div>;
}
