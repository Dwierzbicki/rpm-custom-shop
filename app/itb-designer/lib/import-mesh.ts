import * as THREE from "three";
import {STLLoader} from "three/examples/jsm/loaders/STLLoader.js";
import {mergeVertices} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {MAX_IMPORT_BYTES,packagePath,readZip} from "./import-zip";
export const MAX_TRIANGLES=500_000;
const CORE="http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const units:Record<string,number>={micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000};
export function unitFactor(unit:string){const f=units[unit];if(!Object.hasOwn(units,unit)||!f)throw Error("Nieobsługiwana jednostka 3MF.");return f;}
export function transformMatrix(raw:string|null){
 if(raw===null)return new THREE.Matrix4();
 const a=raw.trim().split(/\s+/).map(Number);
 if(a.length!==12||!a.every(Number.isFinite))throw Error("Nieprawidłowa transformacja 3MF.");
 const m=new THREE.Matrix4().set(a[0],a[3],a[6],a[9],a[1],a[4],a[7],a[10],a[2],a[5],a[8],a[11],0,0,0,1);
 if(Math.abs(m.determinant())<1e-12||!Number.isFinite(m.determinant()))throw Error("Osobliwa transformacja 3MF.");
 return m;
}
const children=(e:Element,name:string)=>Array.from(e.children).filter(x=>x.localName===name);
const one=(e:Element,name:string)=>{const a=children(e,name);if(a.length!==1)throw Error("Brak lub powielony element 3MF: "+name);return a[0];};
function number(e:Element,name:string){const raw=e.getAttribute(name);if(raw===null||!raw.trim()||!Number.isFinite(Number(raw)))throw Error("Nieprawidłowa liczba 3MF: "+name);return Number(raw);}
function parseXml(bytes:Uint8Array){
 const xml=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("DTD i encje XML nie są obsługiwane.");
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 if(doc.getElementsByTagNameNS("*","parsererror").length)throw Error("Nieprawidłowy XML 3MF.");
 return doc.documentElement;
}
export async function import3mf(buffer:ArrayBuffer){
 const zip=readZip(buffer),rels=parseXml(await zip.read("_rels/.rels"));
 const roots=children(rels,"Relationship").filter(e=>e.getAttribute("Type")==="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel");
 if(roots.length!==1||roots[0].getAttribute("TargetMode")==="External")throw Error("Brak jednoznacznego głównego modelu 3MF.");
 const rootPath=packagePath(roots[0].getAttribute("Target")??"");
 type Part={unit:number;objects:Map<string,Element>;root:Element};
 const parts=new Map<string,Part>();
 async function part(path:string){
  const saved=parts.get(path);if(saved)return saved;
  if(parts.size>=128)throw Error("Za dużo części 3MF.");
  const root=parseXml(await zip.read(path));if(root.localName!=="model"||root.namespaceURI!==CORE)throw Error("Nieobsługiwana wersja 3MF.");
  const required=(root.getAttribute("requiredextensions")??"").trim().split(/\s+/).filter(Boolean);
  for(const prefix of required){if(root.lookupNamespaceURI(prefix)!=="http://schemas.microsoft.com/3dmanufacturing/production/2015/06")throw Error("Wymagane rozszerzenie 3MF nie jest obsługiwane: "+prefix);}
  const objects=new Map<string,Element>();for(const obj of children(one(root,"resources"),"object")){const id=obj.getAttribute("id");if(!id||objects.has(id))throw Error("Nieprawidłowy identyfikator obiektu 3MF.");objects.set(id,obj);}
  const p={unit:unitFactor(root.getAttribute("unit")??"millimeter"),objects,root};parts.set(path,p);return p;
 }
 const root=await part(rootPath),positions:number[]=[],indices:number[]=[],active=new Set<string>();let instances=0;
 async function append(path:string,id:string,matrix:THREE.Matrix4,depth:number){
  if(depth>32||++instances>4096)throw Error("Zbyt złożona struktura 3MF.");
  const key=path+"#"+id;if(active.has(key))throw Error("Cykliczne komponenty 3MF.");active.add(key);
  try{
   const p=await part(path),obj=p.objects.get(id);if(!obj)throw Error("Brak obiektu 3MF: "+id);
   if(obj.getAttribute("type")&&obj.getAttribute("type")!=="model"&&obj.getAttribute("type")!=="solid")throw Error("Nieobsługiwany typ obiektu 3MF.");
   const meshes=children(obj,"mesh"),comps=children(obj,"components");
   if(meshes.length+comps.length!==1)throw Error("Nieobsługiwany obiekt 3MF.");
   if(comps.length){
    for(const comp of children(comps[0],"component")){
     const external=comp.getAttributeNS("http://schemas.microsoft.com/3dmanufacturing/production/2015/06","path");
     const target=external?packagePath(external,path.slice(0,path.lastIndexOf("/")+1)):path;
     const child=await part(target);
     if(child.unit!==p.unit)throw Error("Różne jednostki komponentów 3MF nie są obsługiwane.");
     await append(target,comp.getAttribute("objectid")??"",matrix.clone().multiply(transformMatrix(comp.getAttribute("transform"))),depth+1);
    }
   }else{
    const mesh=meshes[0],vertices=children(one(mesh,"vertices"),"vertex"),triangles=children(one(mesh,"triangles"),"triangle");
    if(!vertices.length||!triangles.length||positions.length/3+vertices.length>MAX_TRIANGLES*3||indices.length/3+triangles.length>MAX_TRIANGLES)throw Error("Limit 500 000 trójkątów lub brak geometrii.");
    const offset=positions.length/3,v=new THREE.Vector3();
    for(const e of vertices){v.set(number(e,"x"),number(e,"y"),number(e,"z")).applyMatrix4(matrix).multiplyScalar(root.unit);positions.push(v.x,v.y,v.z);}
    const reversed=matrix.determinant()<0;
    for(const e of triangles){const a=number(e,"v1"),b=number(e,"v2"),c=number(e,"v3");if(![a,b,c].every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length)||a===b||b===c||a===c)throw Error("Nieprawidłowy trójkąt 3MF.");indices.push(offset+a,offset+(reversed?c:b),offset+(reversed?b:c));}
   }
  }finally{active.delete(key);}
 }
 for(const item of children(one(root.root,"build"),"item")){
  const external=item.getAttributeNS("http://schemas.microsoft.com/3dmanufacturing/production/2015/06","path");
  const target=external?packagePath(external,rootPath.slice(0,rootPath.lastIndexOf("/")+1)):rootPath;
  if((await part(target)).unit!==root.unit)throw Error("Różne jednostki komponentów 3MF nie są obsługiwane.");
  await append(target,item.getAttribute("objectid")??"",transformMatrix(item.getAttribute("transform")),0);
 }
 const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);return finish(g);
}
function finish(g:THREE.BufferGeometry){
 try{
  const p=g.getAttribute("position"),idx=g.getIndex();if(!p?.count||!idx?.count||idx.count/3>MAX_TRIANGLES)throw Error("Brak geometrii lub przekroczony limit.");
  for(let i=0;i<p.count;i++)if(![p.getX(i),p.getY(i),p.getZ(i)].every(v=>Number.isFinite(v)&&Math.abs(v)<1e7))throw Error("Nieprawidłowe współrzędne modelu.");
  g.computeBoundingBox();const s=g.boundingBox!.getSize(new THREE.Vector3());
  if(Math.min(s.x,s.y,s.z)<.001||Math.max(s.x,s.y,s.z)>2000)throw Error("Model musi mieć przestrzenne wymiary od 0,001 do 2000 mm.");
  g.center();g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }catch(e){g.dispose();throw e;}
}
export async function importMesh(file:File){
 if(file.size>MAX_IMPORT_BYTES||file.size===0)throw Error("Wybierz plik do 40 MB.");
 const ext=file.name.split(".").at(-1)?.toLowerCase(),data=await file.arrayBuffer();
 if(ext==="3mf")return import3mf(data);
 if(ext!=="stl")throw Error("Obsługiwane formaty: 3MF, STL.");
 // Reject corrupt oversized binary triangle counts before allocating in STLLoader.
 if(data.byteLength>=84){const n=new DataView(data).getUint32(80,true);if(84+50*n===data.byteLength&&n>MAX_TRIANGLES)throw Error("Limit 500 000 trójkątów.");}
 const raw=new STLLoader().parse(data);
 try{
  if(raw.getAttribute("position").count/3>MAX_TRIANGLES)throw Error("Limit 500 000 trójkątów.");
  raw.deleteAttribute("normal");raw.deleteAttribute("color");return finish(mergeVertices(raw,1e-6));
 }finally{raw.dispose();}
}
export type MeshEdit={scale:[number,number,number];rotation:[number,number,number]};
export const INITIAL_EDIT:MeshEdit={scale:[1,1,1],rotation:[0,0,0]};
export function editedGeometry(source:THREE.BufferGeometry,edit:MeshEdit){
 if(!edit.scale.every(v=>Number.isFinite(v)&&v>=.01&&v<=100)||!edit.rotation.every(v=>Number.isFinite(v)&&Math.abs(v)<=360))throw Error("Nieprawidłowe parametry edycji.");
 const g=source.clone();
 g.scale(...edit.scale);g.rotateX(THREE.MathUtils.degToRad(edit.rotation[0]));g.rotateY(THREE.MathUtils.degToRad(edit.rotation[1]));g.rotateZ(THREE.MathUtils.degToRad(edit.rotation[2]));
 g.computeBoundingBox();g.computeBoundingSphere();return g;
}
