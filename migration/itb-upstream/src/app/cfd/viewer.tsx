"use client";
import { Canvas,useFrame,useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { useEffect,useMemo,useRef } from "react";
import * as THREE from "three";
import type { CfdTrack } from "./page";

function ItbModel({tracks}:{tracks:CfdTrack[]}){
 const {scene}=useGLTF("/itb-designer/models/RPM_ITB_Real_Model.glb");
 const model=useMemo(()=>{
   const copy=scene.clone(true);
   copy.traverse(obj=>{
     if(obj instanceof THREE.Mesh){
       obj.material=new THREE.MeshStandardMaterial({color:"#a8cce6",metalness:.3,roughness:.4,side:THREE.DoubleSide,transparent:true,opacity:.23,depthWrite:false});
     }
   });
   const all=tracks.flatMap(t=>t.points);
   const bounds=new THREE.Box3();
   all.forEach(p=>bounds.expandByPoint(new THREE.Vector3(p.x,p.y,p.z)));
   const center=bounds.getCenter(new THREE.Vector3());
   const size=bounds.getSize(new THREE.Vector3());
   const scale=4/Math.max(size.x,size.y,size.z,1e-9);
   // CAD GLB uses meters, Z=0 at the runner outlet, Z=0.1565 at the lip.
   // This is a preliminary alignment; validate against the original SimScale CAD origin.
   copy.scale.setScalar(scale);
   copy.position.set(-center.x*scale,-center.y*scale,-center.z*scale);
   return copy;
 },[scene,tracks]);
 return <primitive object={model}/>;
}
function CameraSetup(){
 const {camera}=useThree();
 useEffect(()=>{camera.up.set(0,0,1);camera.position.set(3,-5,2.5);camera.lookAt(0,0,0);camera.updateProjectionMatrix();},[camera]);
 return null;
}
function Flow({tracks,playing,rate,opacity}:{tracks:CfdTrack[];playing:boolean;rate:number;opacity:number}){
 const clock=useRef(0);
 const markerRefs=useRef<(THREE.Mesh|null)[]>([]);
 const data=useMemo(()=>{
   const all=tracks.flatMap(t=>t.points);
   const bounds=new THREE.Box3();
   all.forEach(p=>bounds.expandByPoint(new THREE.Vector3(p.x,p.y,p.z)));
   const center=bounds.getCenter(new THREE.Vector3());
   const size=bounds.getSize(new THREE.Vector3());
   const scale=4/Math.max(size.x,size.y,size.z,1e-9);
   const speeds=all.map(p=>p.speed);
   let min=Infinity,max=-Infinity;for(const v of speeds){if(v<min)min=v;if(v>max)max=v;}
   const color=(v:number)=>new THREE.Color().setHSL((1-Math.min(1,Math.max(0,(v-min)/(max-min||1))))*.67,.95,.52);
   return tracks.map(t=>{
     const pts=t.points.map(p=>new THREE.Vector3((p.x-center.x)*scale,(p.y-center.y)*scale,(p.z-center.z)*scale));
     const geom=new THREE.BufferGeometry().setFromPoints(pts);
     const colors=t.points.flatMap(p=>{const c=color(p.speed);return [c.r,c.g,c.b]});
     geom.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
     return {geom,pts,colors:t.points.map(p=>color(p.speed))};
   });
 },[tracks]);
 useFrame((_,delta)=>{
   if(playing)clock.current+=Math.min(delta,.1)*rate*.18;
   data.forEach((t,i)=>{
     const m=markerRefs.current[i];if(!m||!t.pts.length)return;
     const pos=(clock.current+i*.137)%1*(t.pts.length-1);
     const j=Math.floor(pos),alpha=pos-j;
     m.position.copy(t.pts[j]).lerp(t.pts[Math.min(j+1,t.pts.length-1)],alpha);
     (m.material as THREE.MeshBasicMaterial).color.copy(t.colors[j]);
   });
 });
 return <group>
   {data.map((t,i)=><group key={i}>

     <primitive object={new THREE.Line(t.geom,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity}))}/>
     <mesh ref={el=>{markerRefs.current[i]=el}}><sphereGeometry args={[.022,7,7]}/><meshBasicMaterial color="#44ccff"/></mesh>
   </group>)}
 </group>;
}
export default function Viewer({tracks,playing,rate,opacity,showModel=true}:{tracks:CfdTrack[];playing:boolean;rate:number;opacity:number;showModel?:boolean}){
 return <Canvas camera={{position:[5,4,6],fov:50}} gl={{antialias:true}}><color attach="background" args={["#17191e"]}/><ambientLight intensity={1}/><directionalLight position={[3,-4,6]} intensity={2}/><CameraSetup/>{showModel&&<ItbModel tracks={tracks}/>}<Flow tracks={tracks} playing={playing} rate={rate} opacity={opacity}/><OrbitControls makeDefault enableDamping/></Canvas>;
}
