"use client";
import {useEffect,useRef,useState} from "react";
import dynamic from "next/dynamic";
import * as THREE from "three";
import {STLExporter} from "three/examples/jsm/exporters/STLExporter.js";
import {importMesh,editedGeometry,INITIAL_EDIT,type MeshEdit} from "./lib/import-mesh";
import {assertValidMesh} from "./lib/mesh-validation";
import {export3MF} from "./lib/export-3mf";
const Scene=dynamic(()=>import("./itb-scene"),{ssr:false});
const axes=["X","Y","Z"] as const;
function save(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function ImportedModelWorkspace({onClose}:{onClose:()=>void}){
 const [source,setSource]=useState<THREE.BufferGeometry|null>(null),[name,setName]=useState(""),[edit,setEdit]=useState<MeshEdit>(INITIAL_EDIT),[past,setPast]=useState<MeshEdit[]>([]),[future,setFuture]=useState<MeshEdit[]>([]),[uniform,setUniform]=useState(true),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const [view,setView]=useState<{source:THREE.BufferGeometry;edit:MeshEdit;geometry:THREE.BufferGeometry}|null>(null);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>()=>source?.dispose(),[source]);
 useEffect(()=>{if(!source){setView(null);return;}const geometry=editedGeometry(source,edit);setView({source,edit,geometry});return()=>geometry.dispose();},[source,edit]);
 const geometry=view?.source===source&&view?.edit===edit?view.geometry:null;
 const dims=source?.boundingBox?.getSize(new THREE.Vector3()).toArray();
 const bounds=geometry?.boundingBox?.getSize(new THREE.Vector3()).toArray();
 function change(next:MeshEdit){setPast(p=>[...p,edit].slice(-50));setEdit(next);setFuture([]);setMessage("");}
 async function load(file:File){
  setBusy(true);setMessage("");
  try{const mesh=await importMesh(file);if(!mounted.current){mesh.dispose();return;}setSource(mesh);setName(file.name);setEdit(INITIAL_EDIT);setPast([]);setFuture([]);setMessage("Model wczytany. Oryginalny plik nie został zmieniony.");}
  catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:String(e));}
  finally{if(mounted.current)setBusy(false);}
 }
 function scale(i:number,mm:number){if(!dims||!Number.isFinite(mm)||mm<=0)return;const v=mm/dims[i];if(v<.01||v>100){setMessage("Skala musi mieścić się w zakresie 1–10 000%.");return;}const next=[...edit.scale] as MeshEdit["scale"];if(uniform)next.fill(v);else next[i]=v;change({...edit,scale:next});}
 function rotate(i:number){const next=[...edit.rotation] as MeshEdit["rotation"];next[i]=(next[i]+90)%360;change({...edit,rotation:next});}
 function perform(kind:"check"|"3mf"|"stl"){
  if(!geometry)return;try{
   const result=assertValidMesh(geometry);
   if(kind==="check"){setMessage("Siatka szczelna i poprawnie zorientowana. Trójkąty: "+result.triangles.toLocaleString("pl-PL")+". Bez testu samoprzecięć.");return;}
   const stem=name.replace(/\.[^.]+$/,"").slice(0,100)+"-RPM";
   if(kind==="3mf")save(export3MF(geometry),stem+".3mf");
   else{const material=new THREE.MeshBasicMaterial();try{const mesh=new THREE.Mesh(geometry,material);mesh.position.z=-geometry.boundingBox!.min.z;mesh.updateMatrixWorld(true);save(new Blob([new STLExporter().parse(mesh,{binary:true}) as BlobPart],{type:"model/stl"}),stem+".stl");}finally{material.dispose();}}
   setMessage("Wyeksportowano zmodyfikowaną geometrię w mm.");
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}
 }
 const button="rounded-md border border-white/25 px-3 py-2 text-xs font-semibold hover:bg-white/10 disabled:opacity-40";
 return <main className="min-w-0 bg-[#090a0d] p-3 text-white">
  <header className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h1 className="text-lg font-bold">Import i edycja modelu 3D</h1><p className="text-xs text-zinc-400">3MF · STL · wymiary w mm</p></div><button className={button} onClick={()=>{if(!source||window.confirm("Wrócić do projektu parametrycznego? Wyeksportuj edytowany model, aby zachować zmiany."))onClose()}}>Wróć do ITB Designer</button></header>
  <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
   <section aria-label="Podgląd importowanego modelu" className="h-[420px] min-w-0 overflow-hidden rounded-xl border border-white/15 bg-[#17191e] lg:h-[650px]">
    {view&&view.source===source?<Scene key={name} geometry={view.geometry}/>:<div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-zinc-300"><strong>Wczytaj własny model 3D</strong><p className="text-xs">3MF lub STL · do 40 MB · maks. 500 000 trójkątów</p></div>}
   </section>
   <aside className="min-w-0 space-y-3 rounded-xl border border-white/15 bg-[#17191e] p-3">
    <label className="block cursor-pointer rounded-md border border-rpm-400 bg-rpm-500/10 p-3 text-center text-sm font-bold text-rpm-200">{busy?"Wczytywanie…":"Wybierz plik 3MF / STL"}<input aria-label="Wybierz plik 3MF lub STL" className="sr-only" type="file" accept=".3mf,.stl" disabled={busy} onChange={async e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(f){if(source&&!window.confirm("Zastąpić bieżący model?"))return;await load(f);}}}/></label>
    {name&&<p className="break-all text-xs text-zinc-300">{name}</p>}
    <p className="text-xs text-zinc-400">Edycja siatki: skala i orientacja całego modelu. Bez historii CAD, odtwarzania parametrów trąbki i ustawień slicera. STL jest interpretowany w mm. Plik pozostaje w przeglądarce.</p>
    {source&&dims&&<>
    <h2 className="text-sm font-bold">Wymiary przed obrotem</h2>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={uniform} onChange={e=>setUniform(e.target.checked)}/> Zachowaj proporcje</label>
    {axes.map((a,i)=><div className="flex items-center justify-between gap-2" key={a}><label htmlFor={"mesh-dim-"+a} className="text-xs">{a} [mm]</label><input id={"mesh-dim-"+a} aria-label={"Wymiar "+a+" mm"} key={a+":"+edit.scale[i]} type="number" step=".1" min=".001" defaultValue={+(dims[i]*edit.scale[i]).toFixed(3)} onBlur={e=>{const n=Number(e.currentTarget.value);if(Number.isFinite(n)&&Math.abs(n-dims[i]*edit.scale[i])>.0005)scale(i,n);}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}} className="w-28 rounded border border-white/20 bg-[#090a0d] p-2 text-right text-xs"/></div>)}
    <h2 className="text-sm font-bold">Obrót modelu</h2><div className="grid grid-cols-3 gap-1">{axes.map((a,i)=><button key={a} className={button} onClick={()=>rotate(i)}>{a} +90°</button>)}</div>
    <p className="text-xs text-zinc-300">Obrót: {edit.rotation.join(" / ")}°</p>
    {bounds&&<p className="text-xs text-zinc-300">Gabaryt po edycji: {bounds.map(v=>v.toFixed(2)).join(" × ")} mm</p>}
    <div className="grid grid-cols-3 gap-1"><button className={button} disabled={!past.length} onClick={()=>{setFuture(f=>[edit,...f]);setEdit(past.at(-1)!);setPast(p=>p.slice(0,-1));}}>Cofnij</button><button className={button} disabled={!future.length} onClick={()=>{setPast(p=>[...p,edit]);setEdit(future[0]);setFuture(f=>f.slice(1));}}>Ponów</button><button className={button} onClick={()=>change(INITIAL_EDIT)}>Reset</button></div>
    <button className={button+" w-full"} disabled={!geometry} onClick={()=>perform("check")}>Sprawdź siatkę</button>
    <div className="grid grid-cols-2 gap-2"><button className={button} disabled={!geometry} onClick={()=>perform("3mf")}>↓ 3MF</button><button className={button} disabled={!geometry} onClick={()=>perform("stl")}>↓ STL</button></div>
    <p className="text-xs text-zinc-400">Eksport wymaga szczelnej siatki. Zapisuje geometrię na Z=0, bez materiałów, kolorów i konfiguracji drukarki.</p>
    </>}
    {message&&<p role="status" className="break-words rounded border border-rpm-500/30 p-2 text-xs text-rpm-200">{message}</p>}
   </aside>
  </div>
 </main>
}
