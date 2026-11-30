import type {Surface} from "./fabrication";
export type Vec=[number,number,number];
export type Segment={kind:"straight"|"45"|"90";length:number;roll:number;radius:number};
export type RunnerProject={diameter:number;wall:number;segments:Segment[]};
export type Frame={p:Vec;u:Vec;v:Vec;t:Vec};
export const MAX_SEGMENTS=12;
export const DEFAULT_RUNNER:RunnerProject={diameter:42.4,wall:2,segments:[{kind:"straight",length:40,roll:0,radius:63.6},{kind:"90",length:40,roll:0,radius:63.6},{kind:"45",length:40,roll:90,radius:63.6}]};
const add=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:Vec,k:number):Vec=>[a[0]*k,a[1]*k,a[2]*k];
const distance=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const rad=(v:number)=>v*Math.PI/180;
const startFrame=():Frame=>({p:[0,0,0],u:[1,0,0],v:[0,1,0],t:[0,0,1]});
export function validRunner(p:RunnerProject){
 return !!p&&Number.isFinite(p.diameter)&&p.diameter>=15&&p.diameter<=150&&Number.isFinite(p.wall)&&p.wall>=.5&&p.wall<=8&&p.wall<p.diameter/2&&Array.isArray(p.segments)&&p.segments.length<=MAX_SEGMENTS&&p.segments.every(s=>s&&["straight","45","90"].includes(s.kind)&&[s.length,s.roll,s.radius].every(Number.isFinite)&&s.length>=5&&s.length<=500&&s.roll>=-180&&s.roll<=180&&s.radius>=p.diameter/2+1&&s.radius<=300);
}
export function normalizeRunner(p:RunnerProject):RunnerProject{
 const diameter=Math.max(15,Math.min(150,p.diameter)),wall=Math.min(p.wall,8,Math.floor((diameter/2-.1)*10)/10);
 return {...p,diameter,wall,segments:p.segments.map(s=>({...s,radius:Math.max(s.radius,Math.ceil((diameter/2+1)*10)/10)}))};
}
function station(f:Frame,s:Segment,q:number):Frame{
 if(s.kind==="straight")return {...f,p:add(f.p,mul(f.t,s.length*q))};
 const a=rad(Number(s.kind))*q,b=rad(s.roll),u=add(mul(f.u,Math.cos(b)),mul(f.v,Math.sin(b))),v=add(mul(f.u,-Math.sin(b)),mul(f.v,Math.cos(b)));
 return {p:add(f.p,add(mul(u,s.radius*(1-Math.cos(a))),mul(f.t,s.radius*Math.sin(a)))),u:add(mul(u,Math.cos(a)),mul(f.t,-Math.sin(a))),v,t:add(mul(f.t,Math.cos(a)),mul(u,Math.sin(a)))};
}
export function runnerMesh(f:Frame,s:Segment,diameter:number,wall:number):Surface{
 const N=720,r=diameter/2,angle=s.kind==="straight"?0:rad(Number(s.kind));
 const M=angle===0?1:Math.max(1,Math.ceil(angle/Math.min(rad(1.5),2*Math.acos(1-.025/(s.radius+r)))));
 const vertices:Vec[]=[],triangles:Vec[]=[],groups:number[]=[];
 const at=(side:number,j:number,i:number)=>side*(M+1)*N+j*N+(i%N);
 const face=(g:number,a:number,b:number,c:number)=>{triangles.push([a,b,c]);groups.push(g);};
 const frames=Array.from({length:M+1},(_,j)=>station(f,s,j/M));
 for(let side=0;side<2;side++)for(const frame of frames)for(let i=0;i<N;i++){
  const t=2*Math.PI*i/N,rr=r-side*wall;
  vertices.push(add(frame.p,add(mul(frame.u,rr*Math.cos(t)),mul(frame.v,rr*Math.sin(t)))));
 }
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){
  const a=at(0,j,i),b=at(0,j,i+1),c=at(0,j+1,i),d=at(0,j+1,i+1);
  face(0,a,b,c);face(0,b,d,c);
  const A=at(1,j,i),B=at(1,j,i+1),C=at(1,j+1,i),D=at(1,j+1,i+1);
  face(1,A,C,B);face(1,B,C,D);
 }
 for(let i=0;i<N;i++){
  const a=at(0,0,i),b=at(0,0,i+1),c=at(1,0,i),d=at(1,0,i+1);
  face(2,a,c,b);face(2,b,c,d);
  const A=at(0,M,i),B=at(0,M,i+1),C=at(1,M,i),D=at(1,M,i+1);
  face(3,A,B,C);face(3,B,D,C);
 }
 return {vertices,triangles,groups};
}
export function buildRunner(p:RunnerProject){
 if(!validRunner(p))throw Error("PARAMETERS");
 let frame=startFrame(),length=0,straight=0;const segments:{start:Frame;end:Frame;length:number;mesh:Surface;samples:Vec[]}[]=[],stock:Record<string,{kind:Segment["kind"];radius:number;quantity:number;length:number}>={};
 for(const s of p.segments){
  const start=frame,end=station(start,s,1),l=s.kind==="straight"?s.length:s.radius*rad(Number(s.kind));
  const n=Math.max(1,Math.ceil(l/Math.min(5,p.diameter/4))),samples=Array.from({length:n+1},(_,i)=>station(start,s,i/n).p);
  segments.push({start,end,length:l,mesh:runnerMesh(start,s,p.diameter,p.wall),samples});
  length+=l;if(s.kind==="straight")straight+=l;
  const key=s.kind==="straight"?"straight":s.kind+":"+s.radius;
  const entry=stock[key]??{kind:s.kind,radius:s.kind==="straight"?0:s.radius,quantity:0,length:0};entry.quantity++;entry.length+=l;stock[key]=entry;
  frame=end;
 }
 // Broad-phase sampled centreline screening for non-neighbouring pieces only.
 // This is advisory, not a proof of clearance (or engine-bay fit).
 const possibleContacts:[number,number][]=[];
 for(let i=0;i<segments.length;i++)for(let j=i+2;j<segments.length;j++){
  if(segments[i].samples.some(a=>segments[j].samples.some(b=>distance(a,b)<p.diameter-.1)))possibleContacts.push([i+1,j+1]);
 }
 return {segments,length,straight,stock:Object.values(stock),end:frame,displacement:distance(frame.p,[0,0,0]),possibleContacts};
}
export function standaloneRunnerPart(p:RunnerProject,index:number):Surface{
 if(!validRunner(p)||!p.segments[index])throw Error("PARAMETERS");
 const s=p.segments[index],mesh=runnerMesh(startFrame(),{...s,roll:0},p.diameter,p.wall);
 let z=Infinity;for(const v of mesh.vertices)z=Math.min(z,v[2]);
 return {...mesh,vertices:mesh.vertices.map(([x,y,h]):Vec=>[x,y,h-z])};
}
