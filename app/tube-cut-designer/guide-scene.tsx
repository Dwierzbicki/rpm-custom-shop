"use client";
import {useEffect,useMemo} from "react";
import {Canvas} from "@react-three/fiber";
import {OrbitControls,Bounds} from "@react-three/drei";
import * as THREE from "three";
import type {GuideMesh} from "./guide";
type Surface=Pick<GuideMesh,"vertices"|"triangles">&{groups?:number[]};
export type GuideCamera="iso"|"side"|"outlet"|"top";
const cameras:Record<GuideCamera,{position:[number,number,number];up:[number,number,number]}>={iso:{position:[140,100,150],up:[0,1,0]},side:{position:[0,0,220],up:[0,1,0]},outlet:{position:[0,-220,0],up:[0,0,1]},top:{position:[0,220,0],up:[0,0,-1]}};
function Mesh({data,color="#e72d4b"}:{data:Surface;color?:string}){
 const g=useMemo(()=>{
  // Each pair of triangles is one of four distinct tube surfaces. Split render vertices
  // at surface boundaries so the cut lip stays sharp while curved walls shade smoothly.
  // This changes shading only, never the watertight manufacturing mesh.
  const positions:number[]=[],indices:number[]=[],map=new Map<number,number>();
  data.triangles.forEach((face,i)=>{
   const surface=data.groups?.[i]??Math.floor(i%8/2);
   for(const v of face){
    const key=surface*data.vertices.length+v;
    let index=map.get(key);
    if(index===undefined){index=positions.length/3;positions.push(...data.vertices[v]);map.set(key,index);}
    indices.push(index);
   }
  });
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
 },[data]);
 useEffect(()=>()=>g.dispose(),[g]);
 return <mesh geometry={g} rotation={[-Math.PI/2,0,0]}><meshStandardMaterial color={color} roughness={color==="#e72d4b"?.56:.32} metalness={color==="#e72d4b"?.08:.48}/></mesh>;
}
export default function GuideScene({data,assembly,colors,camera="iso",cameraRevision=0}:{data:Surface;assembly?:Surface[];colors?:string[];camera?:GuideCamera;cameraRevision?:number}){
 return <Canvas key={camera+":"+cameraRevision} orthographic camera={{...cameras[camera],zoom:1,near:.1,far:5000}} dpr={[1,2]} gl={{antialias:true}}><color attach="background" args={["#111318"]}/><ambientLight intensity={1.6}/><directionalLight position={[80,150,100]} intensity={3}/><directionalLight position={[-90,30,-100]} intensity={1.5}/><Bounds key={assembly?"assembly":"jig"} fit clip observe margin={1.07}>{assembly?assembly.map((piece,i)=><Mesh key={i} data={piece} color={colors?.[i]??["#aab5c2","#758393","#b9c3cf","#8997a7"][i%4]}/>):<Mesh data={data}/>}</Bounds><OrbitControls makeDefault enableDamping/></Canvas>;
}
