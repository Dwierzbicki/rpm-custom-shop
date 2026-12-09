"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, Lightformer, Grid } from "@react-three/drei";
import { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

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

export default function ItbScene({geometry}:{geometry:THREE.BufferGeometry}) {
  const controls=useRef<OrbitControlsImpl>(null);
  const [view,setView]=useState<View>("iso");
  const [revision,setRevision]=useState(0);
  const [transparent,setTransparent]=useState(false);
  const [cut,setCut]=useState(false);
  const [axis,setAxis]=useState<"x"|"y"|"z">("x");
  const [position,setPosition]=useState(50);
  const [flip,setFlip]=useState(false);
  const clip=useMemo(()=>{
    geometry.computeBoundingBox();const b=geometry.boundingBox!;
    const at=b.min[axis]+(b.max[axis]-b.min[axis])*position/100;
    const normal=new THREE.Vector3(axis==="x"?1:0,axis==="y"?1:0,axis==="z"?1:0);
    if(flip)normal.negate();
    return new THREE.Plane(normal,flip?at:-at);
  },[geometry,axis,position,flip]);
  const choose=(next:View)=>{setView(next);setRevision(v=>v+1);};
  return <div className="relative flex h-full w-full min-h-0 flex-col xl:block">
    <div className="relative min-h-0 flex-1 xl:h-full" onDoubleClick={()=>choose("iso")}>
    <Canvas camera={{position:[200,150,250],fov:42,near:.1,far:2000}} gl={{antialias:true,localClippingEnabled:true}}>
      <ambientLight intensity={1.8}/>
      <directionalLight position={[70,90,100]} intensity={3.6}/>
      <pointLight position={[0,0,110]} intensity={2500} distance={350}/>
      <directionalLight position={[-80,-30,-60]} intensity={1.5}/>
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#b9c4d0" metalness={transparent?.28:.78}
          roughness={transparent?.45:.38} side={THREE.DoubleSide}
          transparent={transparent&&!cut} opacity={transparent&&!cut ? .28 : 1} depthWrite={!transparent||cut} clippingPlanes={cut?[clip]:[]}/>
      </mesh>
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.08}
        minDistance={12} maxDistance={900} enableRotate enablePan enableZoom
        mouseButtons={{LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.PAN}}
        screenSpacePanning/>
      <CameraRig view={view} revision={revision} controls={controls} geometry={geometry}/>
      <Grid infiniteGrid fadeDistance={500} sectionColor="#353941"
        cellColor="#22252c" position={[0,-90,0]}/>
      <Environment resolution={128} frames={1}><Lightformer intensity={2} position={[0,100,100]} scale={[100,50,1]}/><Lightformer intensity={1} position={[-100,0,20]} rotation={[0,Math.PI/2,0]} scale={[50,100,1]}/></Environment>
    </Canvas>
    </div>
    {/* Mobile/tablet: actions occupy their own strip BELOW the WebGL viewport,
        never overlap the model. Desktop keeps the original floating controls. */}
    <div role="toolbar" aria-label="Narzędzia podglądu 3D"
      className="relative z-10 flex w-full shrink-0 flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain border-t border-white/10 bg-[#1c1e24] px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:absolute xl:right-3 xl:top-[54px] xl:w-auto xl:max-w-[390px] xl:flex-wrap xl:justify-end xl:gap-1.5 xl:overflow-visible xl:border-0 xl:bg-transparent xl:p-0 2xl:right-5 2xl:top-5">
      <button onClick={()=>choose(view)} title="Dopasuj cały model do okna 3D" className="shrink-0 whitespace-nowrap rounded-md border border-white/20 bg-[#17191e]/95 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#292d35] xl:px-3 xl:py-2 xl:text-xs xl:shadow-lg">⛶ Dopasuj</button>
      <button onClick={()=>setTransparent(v=>!v)}
        className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm xl:px-3 xl:py-2 xl:text-xs xl:shadow-lg ${transparent?"border-cyan-400 bg-cyan-500/20 text-cyan-200":"border-white/20 bg-[#17191e]/95 text-white"}`}>
        {transparent?"Prześwit: WŁ.":"Prześwit: WYŁ."}
      </button>
      <button onClick={()=>setCut(v=>!v)} aria-pressed={cut} className={"shrink-0 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold "+(cut?"border-rpm-400 bg-rpm-500/20 text-rpm-200":"border-white/20 bg-[#17191e]/95 text-white")}>Przekrój 3D</button>
    </div>
    {cut&&<div className="relative z-10 flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#17191e] px-2 py-1 text-[11px] xl:absolute xl:bottom-3 xl:left-3 xl:right-3 xl:rounded-md xl:border">
      {(["x","y","z"] as const).map(v=><button key={v} onClick={()=>setAxis(v)} aria-pressed={axis===v} className={"rounded border px-2 py-1 "+(axis===v?"border-rpm-400 text-rpm-200":"border-white/20")}>{v.toUpperCase()}</button>)}
      <input aria-label="Pozycja płaszczyzny cięcia" type="range" min={0} max={100} value={position} onChange={e=>setPosition(Number(e.target.value))} className="min-w-0 flex-1 accent-rpm-500"/>
      <button onClick={()=>setFlip(v=>!v)} className="shrink-0 rounded border border-white/20 px-2 py-1">Odwróć</button>
    </div>}
  </div>;
}
