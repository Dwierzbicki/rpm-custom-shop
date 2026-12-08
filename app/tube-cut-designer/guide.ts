import {calculateCut} from "./model";
/** Quarter-degree circumferential sampling, shared by jig, STL, 3MF and steel preview. */
export const GUIDE_SEGMENTS=1440;
const TAU=2*Math.PI;
const thetaAt=(i:number)=>i*TAU/GUIDE_SEGMENTS;
export type GuideParams={mode:"merge"|"saddle"|"miter";diameter:number;main:number;angle:number;count:number;offset:number;clearance:number;thickness:number;grip:number;outletPlane?:number;fullMerge?:boolean;mergeWall?:number};
export const DEFAULT_GUIDE:GuideParams={mode:"merge",diameter:42.4,main:60.3,angle:20,count:6,offset:0,clearance:.4,thickness:3,grip:15,outletPlane:54.6,fullMerge:false,mergeWall:2};
type V=[number,number,number];
export type GuideMesh={vertices:V[];triangles:V[];height:number;outer:number;inner:number;depth:number;volume:number;profile:number[]};
export function nominalCut(p:GuideParams,radius:number,t:number){
 if(p.mode==="merge")return mergeProfile({...p,diameter:2*radius},t);
 const a=p.angle*Math.PI/180;
 if(p.mode==="miter")return -radius*Math.cos(t)*Math.cos(a)/Math.sin(a);
 const y=p.offset+radius*Math.sin(t);
 return (Math.sqrt(Math.max(0,(p.main/2)**2-y*y))-radius*Math.cos(t)*Math.cos(a))/Math.sin(a);
}
export function mergeCut(diameter:number,count:number,angle:number,theta:number){
 const a=angle*Math.PI/180,r=diameter/2;
 // Runner axis (sin(a),0,cos(a)), local radial basis (cos(a),0,-sin(a)), (0,1,0).
 // The two neighbouring radial bisector planes bound the runner's retained wedge.
 const cot=count===2?0:1/Math.tan(Math.PI/count);
 return r*(-Math.cos(theta)*Math.cos(a)+Math.abs(Math.sin(theta))*cot)/Math.sin(a);
}
/** Cut each runner at the first retained point of the wedge AND the collector outlet plane.
 * Outlet plane Z is measured from the virtual common intersection of all runner axes.
 * Positive Z moves toward the runners. The guide traces the nominal pipe surface.
 */
export function mergeProfile(p:GuideParams,theta:number){
 const wedge=mergeCut(p.diameter,p.count,p.angle,theta);
 if(p.fullMerge)return wedge;
 const a=p.angle*Math.PI/180,r=p.diameter/2;
 const plane=((p.outletPlane??20)+r*Math.sin(a)*Math.cos(theta))/Math.cos(a);
 return Math.max(wedge,plane);
}
/** Fraction of nominal circumference controlled by the merge planes. */
export function mergeCoverage(p:GuideParams){
 if(p.fullMerge)return 1;
 return Array.from({length:GUIDE_SEGMENTS},(_,i)=>thetaAt(i)).filter(t=>mergeCut(p.diameter,p.count,p.angle,t)>=mergeProfile(p,t)-1e-7).length/GUIDE_SEGMENTS;
}
/** Conservative common-outlet criterion: the nominal inner cylinder must
 * reach the collector axis at the outlet plane, with a radial reserve.
 * This does not guarantee a circular outer boundary or physical weld fit.
 */
export function mergeBoreLimit(p:GuideParams){
 const inner=p.diameter/2-(p.mergeWall??2);
 if(!Number.isFinite(inner)||inner<=0)return 0;
 const reserve=Math.min(.5,inner*.25);
 return Math.max(0,Math.floor(((inner-reserve)/Math.sin(p.angle*Math.PI/180)+1e-9)*10)/10);
}
/** Exact extrema of the sampled profile, constrained by the inner bore. */
export function mergeOutletAnalysis(p:GuideParams){
 const a=p.angle*Math.PI/180,c=Math.cos(a),r=p.diameter/2,q=r*Math.sin(a);
 const samples=Array.from({length:GUIDE_SEGMENTS},(_,i)=>{const t=thetaAt(i);return [mergeCut(p.diameter,p.count,p.angle,t),q*Math.cos(t)] as const;});
 const thresholds=samples.map(([w,x])=>w*c-x).sort((a,b)=>b-a);
 const max=Math.max(0,Math.min(200,mergeBoreLimit(p),Math.floor((thresholds[Math.ceil(.05*GUIDE_SEGMENTS)-1]+1e-9)*10)/10));
 const best=Math.max(0,Math.min(max,Math.max(...samples.map(v=>v[0]))*c-q));
 const height=(z:number)=>{let lo=Infinity,hi=-Infinity;for(const [w,x] of samples){const v=Math.max(w,(z+x)/c);lo=Math.min(lo,v);hi=Math.max(hi,v);}return p.grip+hi-lo;};
 return {max,best,minHeight:height(best),height};
}
/** First flat outlet that fits the requested height, never removes the merge entirely. */
export function compactOutlet(p:GuideParams,target:number):number|null{
 if(p.mode!=="merge"||!Number.isFinite(target)||target<=p.grip||![p.diameter,p.angle,p.grip].every(Number.isFinite)||p.diameter<15||p.diameter>150||p.angle<5||p.angle>45||p.grip<8||p.grip>50||![2,3,4,5,6,8].includes(p.count))return null;
 const a=mergeOutletAnalysis(p);
 if(a.minHeight>target+1e-8)return null;
 if(a.height(0)<=target)return 0;
 let lo=0,hi=a.best;
 for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(a.height(mid)<=target)hi=mid;else lo=mid;}
 const rounded=Math.ceil(hi*10)/10;
 if(rounded<=a.max&&a.height(rounded)<=target+1e-8)return rounded;
 const fine=Math.ceil(hi*100)/100;
 if(fine<=a.max&&a.height(fine)<=target+1e-8)return fine;
 return hi;
}
/** Refit only after an explicit configuration change or when the old outlet is no longer usable.
 * Invalid numeric inputs are left untouched for normal validation. A manual outlet edit
 * does not call this helper; it must never be silently changed while being typed.
 */
export function reconcileMergeOutlet(p:GuideParams,target:number,refit=false):GuideParams{
 if(p.mode!=="merge"||p.fullMerge||![p.diameter,p.angle,p.grip].every(Number.isFinite)||p.diameter<15||p.diameter>150||p.angle<5||p.angle>45||p.grip<8||p.grip>50||![2,3,4,5,6,8].includes(p.count))return p;
 const z=p.outletPlane??20,analysis=mergeOutletAnalysis(p),valid=Number.isFinite(z)&&z>=0&&z<=analysis.max+1e-8&&mergeCoverage(p)>=.05;
 if(valid&&!refit)return p;
 const fitted=compactOutlet(p,target);
 if(fitted!==null)return {...p,outletPlane:fitted};
 // Preserve a real common outlet even if the requested height is impossible.
 return {...p,outletPlane:analysis.best};
}
export function createGuide(p:GuideParams):GuideMesh{
 if(![p.diameter,p.main,p.angle,p.count,p.offset,p.clearance,p.thickness,p.grip].every(Number.isFinite)||p.diameter<15||p.diameter>150||p.clearance<0||p.clearance>2||p.thickness<1.5||p.thickness>8||p.grip<8||p.grip>50)throw Error("PARAMETERS");
 if(p.mode==="merge"&&(![2,3,4,5,6,8].includes(p.count)||p.angle<5||p.angle>45||!Number.isFinite(p.outletPlane??20)||(p.outletPlane??20)<0||(p.outletPlane??20)>200))throw Error("PARAMETERS");
 if(p.mode!=="merge"&&(!["saddle","miter"].includes(p.mode)||p.angle<15||p.angle>90))throw Error("PARAMETERS");
 if(p.mode==="merge"&&(!Number.isFinite(p.mergeWall??2)||(p.mergeWall??2)<.5||(p.mergeWall??2)>=p.diameter/2||(p.mergeWall??2)>8))throw Error("PARAMETERS");
 if(p.mode==="merge"&&!p.fullMerge&&(p.outletPlane??20)>mergeBoreLimit(p)+1e-8)throw Error("OUTLET_GAP");
 if(p.mode==="merge"&&!p.fullMerge&&mergeCoverage(p)<.05)throw Error("OUTLET_ONLY");
 const N=GUIDE_SEGMENTS,inner=(p.diameter+p.clearance)/2,outer=inner+p.thickness;
 if(p.mode!=="merge")calculateCut({mode:p.mode,main:p.main,branch:p.diameter,angle:p.angle,offset:p.mode==="miter"?0:p.offset,allowance:0,wall:1});
 const raw=Array.from({length:N},(_,i)=>nominalCut(p,p.diameter/2,thetaAt(i)));
 const max=Math.max(...raw),min=Math.min(...raw),profile=raw.map(v=>p.grip+max-v);
 const vertices:V[]=[],triangles:V[]=[];
 for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){const t=i*2*Math.PI/N,r=ring<2?inner:outer,z=ring%2?profile[i]:0;vertices.push([r*Math.cos(t),r*Math.sin(t),z]);}
 for(let i=0;i<N;i++){
  const j=(i+1)%N,ib=i,jb=j,it=N+i,jt=N+j,ob=2*N+i,pb=2*N+j,ot=3*N+i,pt=3*N+j;
  triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);
 }
 let volume=0;const edges=new Map<string,number>();
 const edge=(a:number,b:number)=>{const k=Math.min(a,b)+":"+Math.max(a,b);edges.set(k,(edges.get(k)??0)+(a<b?5:3));};
 for(const [a,b,c] of triangles){
  const A=vertices[a],B=vertices[b],C=vertices[c];
  const u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]);
  if(!A.every(Number.isFinite)||!B.every(Number.isFinite)||!C.every(Number.isFinite)||Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-9)throw Error("MESH");
  volume+=(A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]))/6;
  edge(a,b);edge(b,c);edge(c,a);
 }
 if(!Number.isFinite(volume)||volume<=0||[...edges.values()].some(v=>v!==8))throw Error("MESH");
 return {vertices,triangles,height:p.grip+max-min,outer:outer*2,inner:inner*2,depth:max-min,volume,profile};
}
/** Nominal cut runners, for assembly preview only. No Boolean union or weld geometry. */
export function mergeAssembly(p:GuideParams,wall=p.mergeWall??2){
 if(p.mode!=="merge"||!Number.isFinite(wall)||wall<=0||wall>=p.diameter/2)throw Error("PARAMETERS");
 createGuide({...p,mergeWall:wall});
 const a=p.angle*Math.PI/180,N=GUIDE_SEGMENTS,rad=p.diameter/2;
 const outer=Array.from({length:N},(_,i)=>mergeProfile(p,i*Math.PI*2/N));
 const inner=Array.from({length:N},(_,i)=>mergeProfile({...p,diameter:p.diameter-2*wall},i*Math.PI*2/N));
 const end=Math.max(...outer,...inner)+Math.max(p.diameter,25);
 const pieces=Array.from({length:p.count},(_,k)=>{
  const phi=k*Math.PI*2/p.count,c=Math.cos(phi),d=Math.sin(phi),vertices:V[]=[],triangles:V[]=[];
  for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){
   const t=i*Math.PI*2/N,r=ring<2?rad:rad-wall,s=ring%2?end:(ring<2?outer[i]:inner[i]);
   const x=s*Math.sin(a)+r*Math.cos(t)*Math.cos(a),y=r*Math.sin(t),z=s*Math.cos(a)-r*Math.cos(t)*Math.sin(a);
   vertices.push([x*c-y*d,x*d+y*c,z]);
  }
  for(let i=0;i<N;i++){
   const j=(i+1)%N,ob=i,pb=j,ot=N+i,pt=N+j,ib=2*N+i,jb=2*N+j,it=3*N+i,jt=3*N+j;
   triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);
  }
  return {vertices,triangles};
 });
 // A positive value means the outer nominal runner surfaces cannot reach the collector axis at this plane.
 const centralGap=p.fullMerge?0:Math.max(0,(p.outletPlane??20)*Math.tan(a)-rad/Math.cos(a));
 const boreGap=p.fullMerge?0:Math.max(0,(p.outletPlane??20)*Math.tan(a)-(rad-wall)/Math.cos(a));
 return {pieces,centralGap,boreGap,wall};
}
/** Steel tube after cutting, in its own axis coordinates, for all jig modes. */
export function cutRunner(p:GuideParams,wall=p.mergeWall??2){
 if(!Number.isFinite(wall)||wall<.5||wall>8||wall>=p.diameter/2)throw Error("PARAMETERS");
 const jig=createGuide(p.mode==="merge"?{...p,mergeWall:wall}:p),N=GUIDE_SEGMENTS,r=p.diameter/2;
 const cut=(radius:number,t:number)=>nominalCut(p,radius,t);
 const outer=Array.from({length:N},(_,i)=>cut(r,i*Math.PI*2/N)),inner=Array.from({length:N},(_,i)=>cut(r-wall,i*Math.PI*2/N));
 const start=Math.min(...outer,...inner),end=Math.max(...outer,...inner)+Math.max(p.diameter,25);
 const vertices:V[]=[],triangles:V[]=[];
 for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){
  const t=i*Math.PI*2/N,rad=ring<2?r:r-wall,z=(ring%2?end:ring<2?outer[i]:inner[i])-start;
  vertices.push([rad*Math.cos(t),rad*Math.sin(t),z]);
 }
 for(let i=0;i<N;i++){
  const j=(i+1)%N,ob=i,pb=j,ot=N+i,pt=N+j,ib=2*N+i,jb=2*N+j,it=3*N+i,jt=3*N+j;
  triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);
 }
 return {vertices,triangles,cutDepth:jig.depth,length:end-start,wall};
}
/** Validate the actual serialized coordinate precision, not just the source mesh.
 * This is an edge/volume check; it does not prove absence of self-intersections.
 */
export function validateExportMesh(m:Pick<GuideMesh,"vertices"|"triangles">,format:"stl"|"3mf"){
 const n=m.vertices.length;
 if(n<4||m.triangles.length<4||!Number.isSafeInteger(n*n))throw Error("MESH");
 const round=format==="stl"?Math.fround:(x:number)=>Number(x.toFixed(5));
 const vertices=m.vertices.map(p=>{
  if(p.length!==3||!p.every(Number.isFinite))throw Error("MESH");
  const v=p.map(round) as V;if(!v.every(Number.isFinite))throw Error("MESH");return v;
 });
 const edges=new Map<number,number>();const origin=vertices[0];let volume=0;
 const edge=(a:number,b:number)=>{const k=Math.min(a,b)*n+Math.max(a,b);edges.set(k,(edges.get(k)??0)+(a<b?5:3));};
 for(const t of m.triangles){
  if(t.length!==3||!t.every(i=>Number.isSafeInteger(i)&&i>=0&&i<n)||new Set(t).size!==3)throw Error("MESH");
  const [a,b,c]=t,A=vertices[a],B=vertices[b],C=vertices[c];
  const u=B.map((x,i)=>x-A[i]),v=C.map((x,i)=>x-A[i]);
  const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(!Number.isFinite(Math.hypot(...cross))||Math.hypot(...cross)<=1e-10)throw Error("MESH");
  volume+=cross.reduce((sum,x,i)=>sum+x*(A[i]-origin[i]),0)/6;
  edge(a,b);edge(b,c);edge(c,a);
 }
 if(!Number.isFinite(volume)||volume<=0||[...edges.values()].some(v=>v!==8))throw Error("MESH");
 return vertices;
}
export function guideStl(m:Pick<GuideMesh,"vertices"|"triangles">):ArrayBuffer{
 const vertices=validateExportMesh(m,"stl");
 const buf=new ArrayBuffer(84+m.triangles.length*50),dv=new DataView(buf);
 const title=new TextEncoder().encode("RPM CUSTOM - marking jig - millimetres");new Uint8Array(buf).set(title);
 dv.setUint32(80,m.triangles.length,true);
 m.triangles.forEach(([a,b,c],i)=>{
  const A=vertices[a],B=vertices[b],C=vertices[c],u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  const off=84+i*50;[...n.map(x=>x/l),...A,...B,...C].forEach((x,j)=>dv.setFloat32(off+j*4,x,true));
 });
 return buf;
}
function crc32(data:Uint8Array){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
export function guide3mf(m:Pick<GuideMesh,"vertices"|"triangles">):ArrayBuffer{
 const vertices=validateExportMesh(m,"3mf");
 const enc=new TextEncoder(),files=[
  ["[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
  ["_rels/.rels",'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>'],
  ["3D/3dmodel.model",'<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model" name="RPM Custom marking jig"><mesh><vertices>'+vertices.map(([x,y,z])=>'<vertex x="'+x.toFixed(5)+'" y="'+y.toFixed(5)+'" z="'+z.toFixed(5)+'"/>').join("")+'</vertices><triangles>'+m.triangles.map(([a,b,c])=>'<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>').join("")+'</triangles></mesh></object></resources><build><item objectid="1"/></build></model>']
 ];
 const chunks:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
 for(const [name,xml] of files){const n=enc.encode(name),data=enc.encode(xml),crc=crc32(data);
  const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);
  const d=new Uint8Array(46+n.length),w=new DataView(d.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);d.set(n,46);
  chunks.push(h,data);central.push(d);offset+=h.length+data.length;
 }
 const size=central.reduce((a,b)=>a+b.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 const out=new Uint8Array(offset+size+22);let at=0;for(const part of [...chunks,...central,end]){out.set(part,at);at+=part.length;}return out.buffer;
}
