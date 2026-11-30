'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Canvas} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {surfacePlan} from './surface-plan.mjs';
import {readItbTransfer} from './itb-transfer.mjs';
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
function ModelView({geometry,plan,p,showRapids}){
 const shift=plan?.shift||[0,0,0],center=plan?.stockCenter||geometry.boundingBox.getCenter(new THREE.Vector3()).toArray();
 const span=Math.max(...geometry.boundingBox.getSize(new THREE.Vector3()).toArray(),plan?p.width:0,plan?p.length:0,plan?p.height:0,10);
 return <Canvas key={geometry.uuid} camera={{position:[center[0]+span*1.5,center[1]-span*1.5,center[2]+span*1.35],up:[0,0,1],fov:48,near:.1,far:Math.max(10000,span*20)}} dpr={[1,1.5]}>
 <color attach="background" args={['#111820']}/><ambientLight intensity={1.6}/><directionalLight position={[100,-80,150]} intensity={3}/>
 <mesh geometry={geometry} position={shift}><meshStandardMaterial color="#a9b5c3" metalness={.3} roughness={.45} side={THREE.DoubleSide} transparent opacity={plan ? .72 : 1}/></mesh>
 {plan&&<><mesh position={center}><boxGeometry args={[p.width,p.length,p.height]}/><meshBasicMaterial color="#8798aa" wireframe transparent opacity={.35}/></mesh><Lines segments={plan.segments} rapid={false}/>{showRapids&&<Lines segments={plan.segments} rapid/>}</>}
 <axesHelper args={[span*.4]}/><OrbitControls makeDefault target={center}/>
 </Canvas>;
}
export default function CamStudio(){
 const [geometry,setGeometry]=useState(null),[name,setName]=useState(''),[p,setP]=useState(defaults),[plan,setPlan]=useState(null),[error,setError]=useState(''),[ack,setAck]=useState(false),[showRapids,setShowRapids]=useState(true),[material,setMaterial]=useState(''),[source,setSource]=useState('');
 const input=useRef(null),request=useRef(0);
 useEffect(()=>()=>geometry?.dispose(),[geometry]);
 const invalidate=()=>{setPlan(null);setAck(false);setError('');};
 const load=async (file,fromItb=false)=>{if(!file)return;const id=++request.current;invalidate();setSource('');setGeometry(null);setName('Wczytywanie…');try{if(!/\.stl$/i.test(file.name)||file.size>30*1024*1024)throw Error('Wybierz STL do 30 MB.');const data=await file.arrayBuffer();if(id!==request.current)return;const g=new STLLoader().parse(data);if(!g.getAttribute('position')?.count||g.getAttribute('position').count%3){g.dispose();throw Error('Nieprawidłowy STL.');}g.computeBoundingBox();const b=g.boundingBox;if(!b||![...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)){g.dispose();throw Error('Nieprawidłowe wymiary STL.');}setGeometry(g);setName(file.name);setSource(fromItb?'ITB Designer · geometria STL w mm':'Plik STL');}catch(e){if(id===request.current){setError(e instanceof Error?e.message:'Błąd importu');setName('Brak modelu');}}finally{if(input.current)input.current.value='';}};
 useEffect(()=>{
  let cancelled=false;
  const id=new URLSearchParams(window.location.search).get('itb');
  if(!id){setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');return;}
  setName('Odbieranie projektu ITB…');
  const current=request.current;
  readItbTransfer(id).then(file=>{if(!cancelled&&current===request.current)void load(file,true);}).catch(e=>{if(!cancelled&&current===request.current){setError(e instanceof Error?e.message:'Nie udało się odebrać projektu ITB.');setName('Brak modelu');}});
  return()=>{cancelled=true;};
 },[]);
 const generate=()=>{invalidate();try{if(!geometry)throw Error('Najpierw wczytaj model.');setPlan(surfacePlan(geometry.getAttribute('position').array,p));}catch(e){setError(e instanceof Error?e.message:'Błąd obliczeń');}};
 const download=()=>{if(!plan||!ack)return;const url=URL.createObjectURL(new Blob([plan.gcode],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='RPM_SIMULATION_ONLY.nc';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const size=geometry?.boundingBox?.getSize(new THREE.Vector3());
 return <div className="rpm-cam-page"><StandaloneStorefrontHeader/><main className="rpm-cam"><MotoLabNavigation active="cam"/><header className="cam-head"><div><small className="cam-kicker">RPM CUSTOM / MOTOLAB / CNC</small><h1>CAM <em>Studio</em> <span>ALPHA</span></h1><p>Geometria 3D → ścieżki XYZ → plik symulacyjny Mach3</p></div><a className="cam-tool-link" href="/itb-designer">ITB Designer ↗</a></header>
 <div className="cam-warning"><strong>Tryb eksperymentalny – tylko symulacja.</strong> Nie uruchamiaj wygenerowanego programu na maszynie. Brak kontroli oprawek, mocowań, limitów osi, podcięć i obróbki zgrubnej. Algorytm górnej obwiedni pozostawia materiał, nie odwzorowuje wszystkich powierzchni.</div>
 <div className="cam-workspace"><aside className="cam-panel"><h2>01 / Geometria</h2><input ref={input} type="file" accept=".stl" onChange={e=>void load(e.target.files?.[0])}/><button onClick={()=>{request.current++;invalidate();setSource('');setGeometry(demo());setName('Trąbka prosta – model demonstracyjny');}}>Wczytaj model testowy</button><p className="cam-name">{name}</p>{source&&<p role="status">{source}</p>}<p>{size?size.toArray().map(v=>v.toFixed(2)).join(' × ')+' mm':''}</p><p>STL bez jednostek – interpretacja w mm. Oś Z pozostaje zgodna z plikiem.</p><h2>02 / Ustawienia</h2><label>Materiał (informacyjnie)<input value={material} placeholder="np. aluminium 6082" onChange={e=>setMaterial(e.target.value)}/></label><div className="cam-fields">{fields.map(([key,label])=><label key={key}>{label}<input type="number" step="any" value={Number.isFinite(p[key])?p[key]:''} onChange={e=>{invalidate();setP(v=>({...v,[key]:e.target.value===''?NaN:Number(e.target.value)}));}}/></label>)}</div><label>Zero XY<select value={p.origin} onChange={e=>{invalidate();setP(v=>({...v,origin:e.target.value}));}}><option value="center">Środek półfabrykatu</option><option value="corner">Lewy dolny narożnik</option></select></label><p>Z0 na górze półfabrykatu; model centrowany XY. Wartości startowe są demonstracyjne, nie są zaleceniami skrawania.</p><button className="cam-primary" disabled={!geometry} onClick={generate}>Generuj ścieżki testowe</button>{error&&<p role="alert" className="cam-error">{error}</p>}</aside>
 <section className="cam-panel cam-viewport"><div className="cam-viewbar"><h2>03 / Widok 3D</h2><label><input type="checkbox" checked={showRapids} onChange={e=>setShowRapids(e.target.checked)}/> Przejazdy jałowe</label></div><div className="cam-canvas">{geometry&&<ModelView key={geometry.uuid+(plan?'plan':'model')} geometry={geometry} plan={plan} p={p} showRapids={showRapids}/>}</div><div className="cam-legend"><span>● Model STL</span><span style={{color:'#38d9a9'}}>● Ścieżki robocze</span><span style={{color:'#fbbf24'}}>● Przejazdy G0</span></div></section>
 <aside className="cam-panel"><h2>04 / Wynik</h2><p>Strategia: raster powierzchni od góry, frez płaski. Przygotowany półfabrykat po obróbce zgrubnej.</p>{plan?<><p>Rzędy: <strong>{plan.rows}</strong><br/>Ruchy: <strong>{plan.segments.length}</strong><br/>Długość G1: <strong>{Math.round(plan.cutDistance)} mm</strong></p><pre className="cam-code">{plan.gcode}</pre><label className="cam-ack"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> Rozumiem: plik wyłącznie do symulatora, nie do sterowania frezarką.</label><button className="cam-primary" disabled={!ack} onClick={download}>Eksport .NC – symulacja</button></>:<p>Wygeneruj ścieżki, aby zobaczyć G-code.</p>}<a href="https://camotics.org/" target="_blank" rel="noreferrer">Otwórz CAMotics ↗</a></aside></div></main></div>;
}
