"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Environment, Lightformer, Grid, Line } from "@react-three/drei";
import { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import {measurePoints,type Point3,type MeasureMode} from "./lib/measurement";
import type {ItbParams} from "./lib/itb-design";
import {innerLipRadius,outerWallRadius} from "./lib/itb-geometry";

type View="iso"|"front"|"back"|"side"|"top";
const views:Record<View,[number,number,number]>={
  iso:[110,85,135],front:[0,0,170],back:[0,0,-170],
  side:[170,0,0],top:[0,170,0.01],
};

function CameraRig({view,revision,controls,geometry}:{
  view:View;
  revision:number;
  controls:React.RefObject<OrbitControlsImpl|null>;
  geometry:THREE.BufferGeometry;
}) {
  const {camera,invalidate,size}=useThree();
  const lastFitKey=useRef("");

  useEffect(()=>{
    // Don't reset a manual zoom after each slider change.
    // Fit only at startup, when selecting a view/reset, or on viewport resize.
    const fitKey=`${view}:${revision}:${size.width}:${size.height}`;
    if(lastFitKey.current===fitKey)return;
    const ctrl=controls.current;
    if(!ctrl || !(camera instanceof THREE.PerspectiveCamera))return;

    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    const bounds=geometry.boundingSphere;
    if(!bounds)return;

    const verticalHalfFov=Math.tan(THREE.MathUtils.degToRad(camera.fov)/2);
    const horizontalHalfFov=verticalHalfFov * size.width/Math.max(1,size.height);
    const tightestFov=Math.max(.08,Math.min(verticalHalfFov,horizontalHalfFov));
    // Leave generous margins around the model, regardless of its dimensions.
    const distance=Math.max(25,bounds.radius/tightestFov*1.85);
    const direction=new THREE.Vector3(...views[view]).normalize();

    ctrl.target.copy(bounds.center);
    camera.position.copy(bounds.center).addScaledVector(direction,distance);
    camera.up.set(0,1,0);
    camera.lookAt(bounds.center);
    camera.updateProjectionMatrix();
    ctrl.update();
    invalidate();
    lastFitKey.current=fitKey;
  },[camera,controls,geometry,invalidate,revision,size.width,size.height,view]);
  return null;
}

export default function ItbScene({geometry,params}:{geometry:THREE.BufferGeometry;params?:ItbParams}) {
  const controls=useRef<OrbitControlsImpl>(null);
  const [view,setView]=useState<View>("iso");
  const [revision,setRevision]=useState(0);
  const [transparent,setTransparent]=useState(false);
  const [cut,setCut]=useState(false);
  const [axis,setAxis]=useState<"x"|"y"|"z">("x");
  const [position,setPosition]=useState(50);
  const [flip,setFlip]=useState(false);
  const [mode,setMode]=useState<MeasureMode|"off">("off");
  const [selection,setSelection]=useState<{geometry:THREE.BufferGeometry;points:Point3[]}|null>(null);
  const points=selection?.geometry===geometry?selection.points:[];
  const result=mode==="off"?null:measurePoints(mode,points);
  const reset=()=>setSelection(null);
  const chooseMode=(next:MeasureMode|"off")=>{reset();setMode(next)};
  const clip=useMemo(()=>{
    geometry.computeBoundingBox();const b=geometry.boundingBox!;
    const at=b.min[axis]+(b.max[axis]-b.min[axis])*position/100;
    const normal=new THREE.Vector3(axis==="x"?1:0,axis==="y"?1:0,axis==="z"?1:0);
    if(flip)normal.negate();
    return new THREE.Plane(normal,flip?at:-at);
  },[geometry,axis,position,flip]);
  useEffect(()=>{setSelection(null)},[geometry,cut,axis,position,flip]);
  const pick=(event:ThreeEvent<MouseEvent>)=>{
    if(mode==="off"||event.delta>5)return;
    event.stopPropagation();
    // R3F deduplicates intersections for an object. Recast the ray when clipped
    // so the nearest *visible* surface is picked even behind a discarded face.
    const hits=cut?new THREE.Raycaster(event.ray.origin,event.ray.direction).intersectObject(event.object,false):event.intersections;
    const hit=hits.find(i=>i.object===event.object&&(!cut||clip.distanceToPoint(i.point)>=-1e-6));
    if(!hit)return;
    const point:Point3=[hit.point.x,hit.point.y,hit.point.z];
    setSelection(previous=>{
      const existing=previous?.geometry===geometry?previous.points:[];
      const count=mode==="distance"?2:3;
      return {geometry,points:existing.length>=count?[point]:[...existing,point]};
    });
  };
  const choose=(next:View)=>{setView(next);setRevision(v=>v+1);};
  return <div className="relative flex h-full w-full min-h-0 flex-col">
    <div className="relative min-h-0 flex-1" onDoubleClick={()=>{if(mode==="off")choose("iso")}}>
    <Canvas camera={{position:[200,150,250],fov:42,near:.1,far:2000}} gl={{antialias:true,localClippingEnabled:true}}>
      <ambientLight intensity={1.8}/>
      <directionalLight position={[70,90,100]} intensity={3.6}/>
      <pointLight position={[0,0,110]} intensity={2500} distance={350}/>
      <directionalLight position={[-80,-30,-60]} intensity={1.5}/>
      <mesh geometry={geometry} onClick={pick}>
        <meshStandardMaterial color="#b9c4d0" metalness={transparent?.28:.78}
          roughness={transparent?.45:.38} side={THREE.DoubleSide}
          transparent={transparent&&!cut} opacity={transparent&&!cut ? .28 : 1} depthWrite={!transparent||cut} clippingPlanes={cut?[clip]:[]}/>
      </mesh>
      {mode!=="off"&&points.map((point,i)=><mesh key={i} position={point} raycast={()=>{}} renderOrder={20}><sphereGeometry args={[1.3,12,8]}/><meshBasicMaterial color="#38e6ec" depthTest={false} depthWrite={false}/></mesh>)}
      {mode==="distance"&&points.length===2&&<Line points={points} color="#38e6ec" lineWidth={2} depthTest={false} depthWrite={false} raycast={()=>{}}/>}
      {mode==="diameter"&&result?.circle&&<Line points={result.circle} color="#38e6ec" lineWidth={2} depthTest={false} depthWrite={false} raycast={()=>{}}/>}
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.08}
        minDistance={12} maxDistance={900} enableRotate={mode==="off"} enablePan enableZoom
        mouseButtons={{LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN}}
        screenSpacePanning/>
      <CameraRig view={view} revision={revision} controls={controls} geometry={geometry}/>
      <Grid infiniteGrid fadeDistance={500} sectionColor="#353941"
        cellColor="#22252c" position={[0,-90,0]}/>
      <Environment resolution={128} frames={1}><Lightformer intensity={2} position={[0,100,100]} scale={[100,50,1]}/><Lightformer intensity={1} position={[-100,0,20]} rotation={[0,Math.PI/2,0]} scale={[50,100,1]}/></Environment>
    </Canvas>
    </div>
    {/* Toolbar below the WebGL viewport on all screen sizes. */}
    <div role="toolbar" aria-label="Narzędzia podglądu 3D"
      className="relative z-10 flex w-full shrink-0 flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain border-t border-white/10 bg-[#1c1e24] px-2 py-1.5 xl:flex-wrap">
      <button onClick={()=>chooseMode(mode==="distance"?"off":"distance")} aria-pressed={mode==="distance"} className={"shrink-0 rounded border px-2 py-1.5 text-xs "+(mode==="distance"?"border-cyan-400 text-cyan-200":"border-white/20")}>Miarka</button>
      <button onClick={()=>chooseMode(mode==="diameter"?"off":"diameter")} aria-pressed={mode==="diameter"} className={"shrink-0 rounded border px-2 py-1.5 text-xs "+(mode==="diameter"?"border-cyan-400 text-cyan-200":"border-white/20")}>Ø z 3 pkt</button>
      <select aria-label="Widok modelu 3D" value={view} onChange={e=>choose(e.target.value as View)} className="shrink-0 rounded border border-white/20 bg-[#17191e] px-2 py-1.5 text-xs text-white"><option value="iso">Izometria</option><option value="front">Od wlotu (+Z)</option><option value="back">Od podstawy (−Z)</option><option value="side">Bok (+X)</option><option value="top">Bok (+Y)</option></select>
      <button onClick={()=>choose(view)} title="Dopasuj cały model do okna 3D" className="shrink-0 whitespace-nowrap rounded-md border border-white/20 bg-[#17191e]/95 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#292d35] xl:px-3 xl:py-2 xl:text-xs xl:shadow-lg">⛶ Dopasuj</button>
      <button onClick={()=>setTransparent(v=>!v)}
        className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm xl:px-3 xl:py-2 xl:text-xs xl:shadow-lg ${transparent?"border-cyan-400 bg-cyan-500/20 text-cyan-200":"border-white/20 bg-[#17191e]/95 text-white"}`}>
        {transparent?"Prześwit: WŁ.":"Prześwit: WYŁ."}
      </button>
      <button onClick={()=>setCut(v=>!v)} aria-pressed={cut} className={"shrink-0 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold "+(cut?"border-rpm-400 bg-rpm-500/20 text-rpm-200":"border-white/20 bg-[#17191e]/95 text-white")}>Przekrój 3D</button>
    </div>
    {mode!=="off"&&<div className="shrink-0 border-t border-white/10 bg-[#17191e] px-2 py-1 text-[11px]" aria-live="polite">
      <div className="flex items-center justify-between gap-2"><strong className="text-cyan-200">{result?.value!==undefined?`${mode==="diameter"?"Ø ≈ ":"L = "}${result.value.toFixed(2)} mm`:result?.error??`Wskaż punkt ${points.length+1} z ${mode==="distance"?2:3}`}</strong><button onClick={reset} className="rounded border border-white/20 px-2 py-1">Wyczyść</button><button onClick={()=>chooseMode("off")} className="rounded border border-white/20 px-2 py-1">Zakończ</button></div>
      <p className="text-[10px] text-zinc-400">Wybierz widok lub użyj zoomu. Obrót myszą jest wyłączony podczas wskazywania punktów.</p>
      <p className="text-[10px] text-zinc-400">{mode==="diameter"?"Wybierz 3 odległe punkty tej samej krawędzi. Wynik przybliżony z siatki, nie nominalny wymiar CAD.":"Odległość prosta pomiędzy punktami siatki 3D."}</p>
      {params&&<p className="text-[10px] text-zinc-300">Nominalne: kanał Ø {params.diameter.toFixed(2)} · wlot wew. Ø {(2*innerLipRadius(params,1)).toFixed(2)} · wlot zew. Ø {(2*outerWallRadius(params,1)).toFixed(2)} mm</p>}
    </div>}
    {cut&&<div className="relative z-10 flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#17191e] px-2 py-1 text-[11px]">
      {(["x","y","z"] as const).map(v=><button key={v} onClick={()=>setAxis(v)} aria-pressed={axis===v} className={"rounded border px-2 py-1 "+(axis===v?"border-rpm-400 text-rpm-200":"border-white/20")}>{v.toUpperCase()}</button>)}
      <input aria-label="Pozycja płaszczyzny cięcia" type="range" min={0} max={100} value={position} onChange={e=>setPosition(Number(e.target.value))} className="min-w-0 flex-1 accent-rpm-500"/>
      <button onClick={()=>setFlip(v=>!v)} className="shrink-0 rounded border border-white/20 px-2 py-1">Odwróć</button>
    </div>}
  </div>;
}
