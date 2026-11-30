'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {surfacePlan} from './surface-plan.mjs';
import {readItbTransfer} from './itb-transfer.mjs';
import {FLAT_TOOLS,DEFAULT_MACHINE,checkTravel,makeTimeline,pointAt} from './cam-workspace.mjs';
import MotoLabNavigation from '../components/storefront/MotoLabNavigation';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import './cam.css';

const defaults={width:100,length:100,height:80,bottom:2,diameter:6,step:1.5,clearance:10,feed:400,plunge:100,rpm:6000,origin:'center'};
const fields=[['width','Półfabrykat X [mm]'],['length','Półfabrykat Y [mm]'],['height','Półfabrykat Z [mm]'],['bottom','Naddatek pod modelem [mm]'],['diameter','Frez płaski Ø [mm]'],['step','Krok siatki XY [mm]'],['clearance','Bezpieczne Z [mm]'],['feed','Posuw XY [mm/min]'],['plunge','Posuw Z [mm/min]'],['rpm','Obroty (informacyjnie) [rpm]']];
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
function ModelView({geometry,plan,p,showRapids,toolPoint}){
 const shift=plan?.shift||[0,0,0],center=plan?.stockCenter||geometry.boundingBox.getCenter(new THREE.Vector3()).toArray();
 const span=Math.max(...geometry.boundingBox.getSize(new THREE.Vector3()).toArray(),plan?p.width:0,plan?p.length:0,plan?p.height:0,10);
 return <Canvas key={geometry.uuid} camera={{position:[center[0]+span*1.5,center[1]-span*1.5,center[2]+span*1.35],up:[0,0,1],fov:48,near:.1,far:Math.max(10000,span*20)}} dpr={[1,1.5]}>
 <color attach="background" args={['#111820']}/><ambientLight intensity={1.6}/><directionalLight position={[100,-80,150]} intensity={3}/>
 <mesh geometry={geometry} position={shift}><meshStandardMaterial color="#a9b5c3" metalness={.3} roughness={.45} side={THREE.DoubleSide} transparent opacity={plan ? .72 : 1}/></mesh>
 {plan&&<><mesh position={center}><boxGeometry args={[p.width,p.length,p.height]}/><meshBasicMaterial color="#8798aa" wireframe transparent opacity={.35}/></mesh><Lines segments={plan.segments} rapid={false}/>{showRapids&&<Lines segments={plan.segments} rapid/>}</>}
 {toolPoint&&<group position={toolPoint}><mesh rotation={[Math.PI/2,0,0]} position={[0,0,12]}><cylinderGeometry args={[p.diameter/2,p.diameter/2,24,24]}/><meshStandardMaterial color="#d8e3f0" metalness={.6} roughness={.35}/></mesh><mesh><sphereGeometry args={[Math.max(.35,p.diameter*.1),12,8]}/><meshBasicMaterial color="#ff5472"/></mesh></group>}
 <axesHelper args={[span*.4]}/><OrbitControls makeDefault target={center}/>
 </Canvas>;
}
export default function CamStudio(){
 const [geometry,setGeometry]=useState(null),[name,setName]=useState(''),[p,setP]=useState(defaults),[plan,setPlan]=useState(null),[error,setError]=useState(''),[ack,setAck]=useState(false),[showRapids,setShowRapids]=useState(true),[material,setMaterial]=useState(''),[source,setSource]=useState('');
 const input=useRef(null),request=useRef(0);
 const [rotation,setRotation]=useState([0,0,0]),[machine,setMachine]=useState(DEFAULT_MACHINE),[playing,setPlaying]=useState(false),[time,setTime]=useState(0),[speed,setSpeed]=useState(10),[saved,setSaved]=useState('');
 const oriented=useMemo(()=>{if(!geometry)return null;const g=geometry.clone();g.rotateX(rotation[0]*Math.PI/180);g.rotateY(rotation[1]*Math.PI/180);g.rotateZ(rotation[2]*Math.PI/180);g.computeBoundingBox();return g;},[geometry,rotation]);
 useEffect(()=>()=>oriented?.dispose(),[oriented]);
 const timeline=useMemo(()=>plan?makeTimeline(plan.segments,p,machine.rapid):null,[plan,p,machine.rapid]);
 const toolPoint=plan&&timeline?pointAt(plan.segments,timeline,time):null;
 useEffect(()=>{try{const m=JSON.parse(localStorage.getItem('rpm-cam-machine-v1')||'null');if(m&&typeof m.name==='string'&&[m.x,m.y,m.z,m.rapid].every(v=>Number.isFinite(v)&&v>0))setMachine(m);}catch{}},[]);
 useEffect(()=>{if(!playing||!timeline)return;let frame,last;const tick=now=>{if(last!==undefined)setTime(t=>Math.min(timeline.seconds,t+(now-last)/1000*speed));last=now;frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[playing,timeline,speed]);
 useEffect(()=>{if(timeline&&time>=timeline.seconds)setPlaying(false);},[time,timeline]);
 useEffect(()=>()=>geometry?.dispose(),[geometry]);
 const invalidate=()=>{setPlan(null);setAck(false);setError('');setPlaying(false);setTime(0);};
 const load=async (file,fromItb=false)=>{if(!file)return;const id=++request.current;invalidate();setSource('');setRotation([0,0,0]);setGeometry(null);setName('Wczytywanie…');try{if(!/\.stl$/i.test(file.name)||file.size>30*1024*1024)throw Error('Wybierz STL do 30 MB.');const data=await file.arrayBuffer();if(id!==request.current)return;const g=new STLLoader().parse(data);if(!g.getAttribute('position')?.count||g.getAttribute('position').count%3){g.dispose();throw Error('Nieprawidłowy STL.');}g.computeBoundingBox();const b=g.boundingBox;if(!b||![...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)){g.dispose();throw Error('Nieprawidłowe wymiary STL.');}setGeometry(g);setName(file.name);setSource(fromItb?'ITB Designer · geometria STL w mm':'Plik STL');}catch(e){if(id===request.current){setError(e instanceof Error?e.message:'Błąd importu');setName('Brak modelu');}}finally{if(input.current)input.current.value='';}};
 useEffect(()=>{
  let cancelled=false;
  const id=new URLSearchParams(window.location.search).get('itb');
  if(!id){setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');return;}
  setName('Odbieranie projektu ITB…');
  const current=request.current;
  readItbTransfer(id).then(file=>{if(!cancelled&&current===request.current)void load(file,true);}).catch(e=>{if(!cancelled&&current===request.current){setError(e instanceof Error?e.message:'Nie udało się odebrać projektu ITB.');setName('Brak modelu');}});
  return()=>{cancelled=true;};
 },[]);
 const generate=()=>{invalidate();try{if(!oriented)throw Error('Najpierw wczytaj model.');checkTravel(p,machine);setPlan(surfacePlan(oriented.getAttribute('position').array,p));}catch(e){setError(e instanceof Error?e.message:'Błąd obliczeń');}};
 const download=()=>{if(!plan||!ack)return;const url=URL.createObjectURL(new Blob([plan.gcode],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='RPM_SIMULATION_ONLY.nc';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const size=oriented?.boundingBox?.getSize(new THREE.Vector3());
 return <div className="rpm-cam-page"><StandaloneStorefrontHeader/><main className="rpm-cam"><MotoLabNavigation active="cam"/><header className="cam-head"><div><small className="cam-kicker">RPM CUSTOM / MOTOLAB / CNC</small><h1>CAM <em>Studio</em> <span>ALPHA</span></h1><p>Geometria 3D → ścieżki XYZ → plik symulacyjny Mach3</p></div><a className="cam-tool-link" href="/itb-designer">ITB Designer ↗</a></header>
 <div className="cam-warning"><strong>Tryb eksperymentalny – tylko symulacja.</strong> Nie uruchamiaj wygenerowanego programu na maszynie. Brak kontroli oprawek, mocowań, rzeczywistych współrzędnych maszyny, podcięć i obróbki zgrubnej. Algorytm górnej obwiedni pozostawia materiał, nie odwzorowuje wszystkich powierzchni.</div>
 <div className="cam-workspace"><aside className="cam-panel"><h2>01 / Geometria</h2><input ref={input} type="file" accept=".stl" onChange={e=>void load(e.target.files?.[0])}/><button onClick={()=>{request.current++;invalidate();setSource('');setRotation([0,0,0]);setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');}}>Wczytaj model testowy</button><p className="cam-name">{name}</p>{source&&<p role="status">{source}</p>}<p>{size?size.toArray().map(v=>v.toFixed(2)).join(' × ')+' mm':''}</p><p>STL bez jednostek – interpretacja w mm.</p><h3>Orientacja modelu</h3><div className="cam-rotation">{['X','Y','Z'].map((axis,i)=><label key={axis}>{axis} [°]<select value={rotation[i]} onChange={e=>{invalidate();setRotation(v=>v.map((a,j)=>j===i?Number(e.target.value):a));}}>{[0,90,180,270].map(a=><option key={a} value={a}>{a}°</option>)}</select></label>)}</div><button onClick={()=>{invalidate();setRotation([0,0,0]);}}>Reset orientacji</button><h2>02 / Ustawienia</h2><details className="cam-machine"><summary>Profil maszyny XYZ</summary><label>Nazwa<input value={machine.name} onChange={e=>{setSaved('');setMachine(m=>({...m,name:e.target.value}));}}/></label><div className="cam-fields">{[['x','Zakres X [mm]'],['y','Zakres Y [mm]'],['z','Zakres Z [mm]'],['rapid','G0 [mm/min]']].map(([key,label])=><label key={key}>{label}<input type="number" min="1" value={Number.isFinite(machine[key])?machine[key]:''} onChange={e=>{invalidate();setSaved('');setMachine(m=>({...m,[key]:e.target.valueAsNumber}));}}/></label>)}</div><button onClick={()=>{try{checkTravel(p,machine);localStorage.setItem('rpm-cam-machine-v1',JSON.stringify(machine));setSaved('Profil zapisany lokalnie.');}catch(e){setSaved(e.message);}}}>Zapisz profil</button>{saved&&<p role="status">{saved}</p>}<p>Przykładowe zakresy startowe. Kontrola gabarytów, nie rzeczywistej pozycji osi.</p></details><label>Biblioteka frezów<select value={FLAT_TOOLS.some(t=>t.diameter===p.diameter)?String(p.diameter):'custom'} onChange={e=>{if(e.target.value==='custom')return;invalidate();setP(v=>({...v,diameter:Number(e.target.value)}));}}><option value="custom">Własna średnica</option>{FLAT_TOOLS.map(t=><option key={t.id} value={t.diameter}>{t.name}</option>)}</select></label><label>Materiał (informacyjnie)<input value={material} placeholder="np. aluminium 6082" onChange={e=>setMaterial(e.target.value)}/></label><div className="cam-fields">{fields.map(([key,label])=><label key={key}>{label}<input type="number" step="any" value={Number.isFinite(p[key])?p[key]:''} onChange={e=>{invalidate();setP(v=>({...v,[key]:e.target.value===''?NaN:Number(e.target.value)}));}}/></label>)}</div><label>Zero XY<select value={p.origin} onChange={e=>{invalidate();setP(v=>({...v,origin:e.target.value}));}}><option value="center">Środek półfabrykatu</option><option value="corner">Lewy dolny narożnik</option></select></label><p>Z0 na górze półfabrykatu; model centrowany XY. Wartości startowe są demonstracyjne, nie są zaleceniami skrawania.</p><button className="cam-primary" disabled={!geometry} onClick={generate}>Generuj ścieżki testowe</button>{error&&<p role="alert" className="cam-error">{error}</p>}</aside>
 <section className="cam-panel cam-viewport"><div className="cam-viewbar"><h2>03 / Widok 3D</h2><label><input type="checkbox" checked={showRapids} onChange={e=>setShowRapids(e.target.checked)}/> Przejazdy jałowe</label></div><div className="cam-canvas">{oriented&&<ModelView key={oriented.uuid+(plan?'plan':'model')} geometry={oriented} plan={plan} p={p} showRapids={showRapids} toolPoint={toolPoint}/>}</div>{timeline&&<div className="cam-player"><div className="cam-player-actions"><button onClick={()=>{if(time>=timeline.seconds)setTime(0);setPlaying(v=>!v);}}>{playing?'Pauza':'Odtwórz'}</button><button onClick={()=>{setPlaying(false);setTime(0);}}>Reset</button><label>Prędkość<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,5,10,25,50,100].map(n=><option key={n} value={n}>{n}×</option>)}</select></label><span>{Math.floor(time)} / {Math.ceil(timeline.seconds)} s</span></div><input aria-label="Pozycja na ścieżce" type="range" min="0" max={timeline.seconds||1} step=".1" value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/><p>Podgląd ruchu, bez usuwania materiału. Czas nie uwzględnia przyspieszeń i wymiany narzędzia.</p></div>}<div className="cam-legend"><span>● Model STL</span><span style={{color:'#38d9a9'}}>● Ścieżki robocze</span><span style={{color:'#fbbf24'}}>● Przejazdy G0</span></div></section>
 <aside className="cam-panel"><h2>04 / Wynik</h2><p>Strategia: raster powierzchni od góry, frez płaski. Przygotowany półfabrykat po obróbce zgrubnej.</p>{plan?<><p>Rzędy: <strong>{plan.rows}</strong><br/>Ruchy: <strong>{plan.segments.length}</strong><br/>Długość G1: <strong>{Math.round(plan.cutDistance)} mm</strong></p><pre className="cam-code">{plan.gcode}</pre><label className="cam-ack"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> Rozumiem: plik wyłącznie do symulatora, nie do sterowania frezarką.</label><button className="cam-primary" disabled={!ack} onClick={download}>Eksport .NC – symulacja</button></>:<p>Wygeneruj ścieżki, aby zobaczyć G-code.</p>}<a href="https://camotics.org/" target="_blank" rel="noreferrer">Otwórz CAMotics ↗</a></aside></div></main></div>;
}
