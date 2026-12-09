import type * as THREE from "three";
export function validateMesh(g:THREE.BufferGeometry){
 const pos=g.getAttribute("position"),idx=g.getIndex();
 if(!pos||!idx||!idx.count||idx.count%3)throw Error("Nieprawidłowa siatka indeksowana.");
 const edges=new Map<number,number>();let volume=0;
 const edge=(a:number,b:number)=>{
   const key=Math.min(a,b)*pos.count+Math.max(a,b);
   // Count and signed orientation packed in a number: 4 per incidence, +/-1 for direction.
   edges.set(key,(edges.get(key)??0)+4+(a<b?1:-1));
 };
 for(let i=0;i<pos.count;i++)if(![pos.getX(i),pos.getY(i),pos.getZ(i)].every(Number.isFinite))throw Error("Siatka zawiera nieprawidłowe współrzędne.");
 for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
   if(a<0||b<0||c<0||a>=pos.count||b>=pos.count||c>=pos.count||a===b||b===c||a===c)throw Error("Nieprawidłowy indeks trójkąta.");
   const ax=pos.getX(a),ay=pos.getY(a),az=pos.getZ(a),bx=pos.getX(b),by=pos.getY(b),bz=pos.getZ(b),cx=pos.getX(c),cy=pos.getY(c),cz=pos.getZ(c);
   const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
   if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-8)throw Error("Siatka zawiera zdegenerowany trójkąt.");
   edge(a,b);edge(b,c);edge(c,a);
   volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
 }
 for(const v of edges.values())if(v!==8)throw Error("Siatka nieszczelna lub niepoprawna orientacja krawędzi.");
 if(!Number.isFinite(volume)||volume<=0)throw Error("Niepoprawna objętość siatki.");
 return {triangles:idx.count/3,volume};
}
export function assertValidMesh(g:THREE.BufferGeometry){return validateMesh(g);}
