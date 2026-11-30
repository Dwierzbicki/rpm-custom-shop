"use client";
import {useEffect,useMemo} from "react";
import {Canvas} from "@react-three/fiber";
import {OrbitControls,Bounds} from "@react-three/drei";
import * as THREE from "three";
import type {GuideMesh} from "./guide";
function Mesh({data}:{data:GuideMesh}){
 const g=useMemo(()=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(data.vertices.flat(),3));g.setIndex(data.triangles.flat());g.computeVertexNormals();return g;},[data]);
 useEffect(()=>()=>g.dispose(),[g]);
 return <mesh geometry={g} rotation={[-Math.PI/2,0,0]}><meshStandardMaterial color="#e72d4b" roughness={.53} metalness={.15}/></mesh>;
}
export default function GuideScene({data}:{data:GuideMesh}){
 return <Canvas orthographic camera={{position:[140,100,150],zoom:1,near:.1,far:3000}} dpr={[1,1.5]}><color attach="background" args={["#111318"]}/><ambientLight intensity={1.6}/><directionalLight position={[80,150,100]} intensity={3}/><directionalLight position={[-90,30,-100]} intensity={1.5}/><Bounds fit clip observe margin={1.07}><Mesh data={data}/></Bounds><OrbitControls makeDefault enableDamping/></Canvas>;
}
