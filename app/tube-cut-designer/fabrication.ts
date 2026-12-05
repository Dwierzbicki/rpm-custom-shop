import {createGuide,DEFAULT_GUIDE,type GuideMesh} from "./guide";
type V=[number,number,number];
export type Surface=Pick<GuideMesh,"vertices"|"triangles">&{groups?:number[]};
export type Part=Surface&{width:number;depth:number;height:number;volume:number};
export const ELBOW_DEFAULT={diameter:42.4,radius:63.6,bend:90,cut:45,grip:15,clearance:.4,thickness:3,wall:2,gaugeWidth:10};
export type ElbowParams=typeof ELBOW_DEFAULT;
export const PIE_DEFAULT={diameter:63.5,radius:95.25,angle:90,count:9,clearance:.4,thickness:3,grip:15,wall:2};
export type PieParams=typeof PIE_DEFAULT;
const rad=(v:number)=>v*Math.PI/180;
function validate(values:number[]){if(!values.every(Number.isFinite))throw Error("PARAMETERS");}
function checkPart(m:Surface):Part{
 let volume=0;const edges=new Map<number,number>();const n=m.vertices.length;
 const edge=(a:number,b:number)=>{const k=Math.min(a,b)*n+Math.max(a,b);edges.set(k,(edges.get(k)??0)+(a<b?5:3));};
 let min:V=[Infinity,Infinity,Infinity],max:V=[-Infinity,-Infinity,-Infinity];
 for(const p of m.vertices){if(!p.every(Number.isFinite))throw Error("MESH");for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j]);}}
 for(const [a,b,c] of m.triangles){const A=m.vertices[a],B=m.vertices[b],C=m.vertices[c],u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-10)throw Error("MESH");volume+=(A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]))/6;edge(a,b);edge(b,c);edge(c,a);}
 if(!Number.isFinite(volume)||volume<=0||[...edges.values()].some(v=>v!==8))throw Error("MESH");
 return {...m,width:max[0]-min[0],depth:max[1]-min[1],height:max[2]-min[2],volume};
}
function sweep(R:number,angle:number,inner:number,outer:number):Surface{
 if(R<=outer||angle<=0||inner<=0||outer<=inner)throw Error("PARAMETERS");
 // 720 samples around the tube. Along bend: sagitta <= 0.015 mm, maximum 1 degree.
 const N=720,M=Math.max(1,Math.ceil(angle/Math.min(Math.PI/180,2*Math.acos(1-.015/(R+outer)))));
 const vertices:V[]=[],triangles:V[]=[],groups:number[]=[];
 const at=(side:number,j:number,i:number)=>side*(M+1)*N+j*N+(i%N);
 const face=(g:number,a:number,b:number,c:number)=>{triangles.push([a,b,c]);groups.push(g);};
 for(let side=0;side<2;side++)for(let j=0;j<=M;j++){const a=angle*j/M;for(let i=0;i<N;i++){const t=2*Math.PI*i/N,r=side?inner:outer,x=r*Math.cos(t);vertices.push([R*(1-Math.cos(a))+x*Math.cos(a),r*Math.sin(t),R*Math.sin(a)-x*Math.sin(a)]);}}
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
function elbowCheck(p:ElbowParams){
 validate(Object.values(p));const r=p.diameter/2;
 if(p.diameter<15||p.diameter>150||p.radius<=r+p.clearance/2+p.thickness||p.radius>300||p.bend<15||p.bend>180||p.cut<5||p.cut>p.bend||p.grip<8||p.grip>40||p.clearance<0||p.clearance>2||p.thickness<1.5||p.thickness>8||p.wall<.5||p.wall>=r||p.gaugeWidth<4||p.gaugeWidth>25||p.radius-r-p.clearance/2-p.gaugeWidth<2)throw Error("PARAMETERS");
}
/** Flat intrados gauge: radial end faces locate start and selected cut. Inner edge ticks every 5 degrees. */
function angleGauge(p:ElbowParams):Part{
 const ro=p.radius-p.diameter/2-p.clearance/2,ri=ro-p.gaugeWidth;
 const tickList=Array.from({length:Math.floor(p.cut/5)},(_,i)=>(i+1)*5).filter(v=>v<p.cut-.15);
 const angles=new Set<number>([0,p.cut]);for(let i=0;i<=Math.ceil(p.cut*4);i++)angles.add(p.cut*i/Math.ceil(p.cut*4));
 const half=Math.min(.65,180/Math.PI*.6/ri);
 for(const t of tickList)for(const d of [-half,0,half])if(t+d>0&&t+d<p.cut)angles.add(t+d);
 const values=[...angles].sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-8),vertices:V[]=[],triangles:V[]=[],groups:number[]=[];
 const face=(g:number,a:number,b:number,c:number)=>{triangles.push([a,b,c]);groups.push(g);};
 for(const t of values){const r=ri+Math.max(0,...tickList.map(v=>(v%10===0?2:1.2)*Math.max(0,1-Math.abs(t-v)/half))),c=Math.cos(rad(t)),s=Math.sin(rad(t));vertices.push([ro*c,ro*s,0],[r*c,r*s,0],[ro*c,ro*s,p.thickness],[r*c,r*s,p.thickness]);}
 for(let i=0;i<values.length-1;i++){const j=i*4,k=j+4;face(0,j,k,j+2);face(0,k,k+2,j+2);face(1,j+1,j+3,k+1);face(1,k+1,j+3,k+3);face(2,j,j+1,k);face(2,k,j+1,k+1);face(3,j+2,k+2,j+3);face(3,k+2,k+3,j+3);}
 const q=(values.length-1)*4;face(4,0,2,1);face(4,1,2,3);face(5,q,q+1,q+2);face(5,q+1,q+3,q+2);
 // Gauge local X/Y is the flat print plane; subtract XY offset only.
 const part=checkPart({vertices,triangles,groups});return part;
}
export function elbowParts(p:ElbowParams){
 elbowCheck(p);
 const r=p.diameter/2,gripAngle=Math.min(rad(p.cut),p.grip/p.radius);
 const sleeve=checkPart(sweep(p.radius,gripAngle,r+p.clearance/2,r+p.clearance/2+p.thickness));
 const gauge=angleGauge(p);
 return {sleeve,gauge,gripAngle:gripAngle*180/Math.PI,arcLength:p.radius*rad(p.cut),actualGrip:p.radius*gripAngle};
}
export function elbowPreview(p:ElbowParams,full=false){elbowCheck(p);return sweep(p.radius,rad(full?p.bend:p.cut),p.diameter/2-p.wall,p.diameter/2);}
export function pieParts(p:PieParams){
 validate(Object.values(p));const r=p.diameter/2;
 if(p.diameter<15||p.diameter>150||p.radius<=r||p.radius>300||p.angle<10||p.angle>180||!Number.isInteger(p.count)||p.count<2||p.count>24||p.angle/p.count>45||p.clearance<0||p.clearance>2||p.thickness<1.5||p.thickness>8||p.grip<8||p.grip>40||p.wall<.5||p.wall>=r)throw Error("PARAMETERS");
 const delta=p.angle/p.count,h=Math.tan(rad(delta/2)),center=2*p.radius*h,short=2*(p.radius-r)*h,long=2*(p.radius+r)*h;
 const jig=createGuide({...DEFAULT_GUIDE,mode:"miter",diameter:p.diameter,angle:90-delta/2,clearance:p.clearance,thickness:p.thickness,grip:p.grip,offset:0});
 return {jig,delta,half:delta/2,center,short,long,total:center*p.count};
}
export function piePreview(p:PieParams){
 const v=pieParts(p),N=720,h=Math.tan(rad(v.half)),r=p.diameter/2;
 return Array.from({length:p.count},(_,k)=>{
  const a=rad((k+.5)*v.delta),c=Math.cos(a),s=Math.sin(a),vertices:V[]=[],triangles:V[]=[];
  for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){const t=i*2*Math.PI/N,rr=ring<2?r:r-p.wall,x=rr*Math.cos(t),y=rr*Math.sin(t),z=(ring%2?1:-1)*(p.radius-x)*h;vertices.push([p.radius*(1-c)+x*c+z*s,y,p.radius*s-x*s+z*c]);}
  for(let i=0;i<N;i++){const j=(i+1)%N,ob=i,pb=j,ot=N+i,pt=N+j,ib=2*N+i,jb=2*N+j,it=3*N+i,jt=3*N+j;triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);}
  return {vertices,triangles};
 });
}

export const Y_DEFAULT={diameter:50.8,angle:35,wall:2,clearance:.4,thickness:3,grip:15};
export type YParams=typeof Y_DEFAULT;
const Y_N=1440;
/** Three coplanar axes sharing an origin; branch angle measured from the continuation of the outlet. */
export function yAxes(p:YParams):V[]{const a=rad(p.angle);return [[Math.sin(a),0,Math.cos(a)],[-Math.sin(a),0,Math.cos(a)],[0,0,-1]];}
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const normal=(d:V):V=>[d[2],0,-d[0]];
function jointCut(axes:V[],k:number,r:number,t:number){
 const d=axes[k],n=normal(d);
 // Exact equal-OD cylinder bisector planes. Each tube is retained in its axis Voronoi sector.
 return Math.max(...axes.filter((_,i)=>i!==k).map(e=>{const v=sub(d,e);return -r*Math.cos(t)*dot(v,n)/dot(v,d);}));
}
export function yCut(p:YParams,k:number,r:number,t:number){return jointCut(yAxes(p),k,r,t);}
function yCheck(p:YParams){
 validate(Object.values(p));if(p.diameter<15||p.diameter>150||p.angle<15||p.angle>75||p.wall<.5||p.wall>8||p.wall>=p.diameter/2||p.clearance<0||p.clearance>2||p.thickness<1.5||p.thickness>8||p.grip<8||p.grip>40)throw Error("PARAMETERS");
}
function jointJig(p:YParams,k:number,axes:V[]){
 const r=p.diameter/2,inner=r+p.clearance/2,outer=inner+p.thickness,N=Y_N;
 const raw=Array.from({length:N},(_,i)=>jointCut(axes,k,r,i*2*Math.PI/N)),max=Math.max(...raw),min=Math.min(...raw);
 const vertices:V[]=[],triangles:V[]=[];
 for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){const t=i*2*Math.PI/N,rr=ring<2?inner:outer;vertices.push([rr*Math.cos(t),rr*Math.sin(t),ring%2?p.grip+max-raw[i]:0]);}
 for(let i=0;i<N;i++){const j=(i+1)%N,ib=i,jb=j,it=N+i,jt=N+j,ob=2*N+i,pb=2*N+j,ot=3*N+i,pt=3*N+j;triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);}
 return {...checkPart({vertices,triangles}),cutDepth:max-min,inner:2*inner,profile:raw.map(v=>p.grip+max-v)};
}
export function yParts(p:YParams){yCheck(p);return {branch:jointJig(p,0,yAxes(p)),outlet:jointJig(p,2,yAxes(p)),included:2*p.angle};}
function jointPreview(p:YParams,axes:V[],only?:number){
 const r=p.diameter/2,N=Y_N;
 return axes.map((d,k)=>{
  const n=normal(d),outer=Array.from({length:N},(_,i)=>jointCut(axes,k,r,i*2*Math.PI/N)),inner=Array.from({length:N},(_,i)=>jointCut(axes,k,r-p.wall,i*2*Math.PI/N)),end=Math.max(...outer,...inner)+Math.max(30,p.diameter);
  const vertices:V[]=[],triangles:V[]=[];
  for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++){
   const t=i*2*Math.PI/N,rr=ring<2?r:r-p.wall,s=ring%2?end:(ring<2?outer[i]:inner[i]),x=rr*Math.cos(t),y=rr*Math.sin(t);
   vertices.push([s*d[0]+x*n[0],y,s*d[2]+x*n[2]]);
  }
  for(let i=0;i<N;i++){const j=(i+1)%N,ob=i,pb=j,ot=N+i,pt=N+j,ib=2*N+i,jb=2*N+j,it=3*N+i,jt=3*N+j;triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);}
  return {vertices,triangles};
 }).filter((_,k)=>only===undefined||k===only);
}

export function yPreview(p:YParams,only?:number){yCheck(p);return jointPreview(p,yAxes(p),only);}
/** Equal-OD coplanar X: four half-tubes partitioned by exact angular bisectors. */
export const X_DEFAULT={...Y_DEFAULT,angle:40,diameter:63.5};
export type XParams=typeof X_DEFAULT;
export function xAxes(p:XParams):V[]{
 const a=rad(p.angle/2),x=Math.sin(a),z=Math.cos(a);
 return [[x,0,z],[-x,0,z],[-x,0,-z],[x,0,-z]];
}
function xCheck(p:XParams){
 validate(Object.values(p));
 if(p.angle<15||p.angle>90)throw Error("PARAMETERS");
 yCheck({...p,angle:Math.min(p.angle,75)});
}
export function xCut(p:XParams,k:number,r:number,t:number){return jointCut(xAxes(p),k,r,t);}
export function xParts(p:XParams){
 xCheck(p);const axes=xAxes(p),jig=jointJig(p,0,axes);
 // Arms 0 and 2 have identical local profiles; 1 and 3 use a 180 degree clocking.
 const depth=jig.cutDepth,minimumStock=p.grip+depth;
 return {jig,depth,minimumStock,acute:p.angle,obtuse:180-p.angle};
}
export function xPreview(p:XParams,only?:number){xCheck(p);return jointPreview(p,xAxes(p),only);}


/** A symmetric two-runner merge with a separate, formed elliptical-to-round transition.
 * Straight circular runners alone cannot close a larger round outlet.
 * All dimensions are nominal; the transition is formed from two sheet half-shells. */
export const Y_REDUCER_DEFAULT={...Y_DEFAULT,diameter:38,outlet:50.8,angle:30,length:40};
export type YReducerParams=typeof Y_REDUCER_DEFAULT;
type V2=[number,number];
const ydist=(a:number[],b:number[])=>Math.hypot(...a.map((v,i)=>v-b[i]));
/** Shared seam x=0 and flat joining plane z=0, for the right-hand runner. */
export function yReducerCut(p:YReducerParams,r:number,t:number){
 const a=rad(p.angle),x=r*Math.cos(t);
 return Math.max(-x/Math.tan(a),x*Math.tan(a));
}
/** Point on ellipse with the specified outward normal; matching normals give a developable ruled midsurface. */
function ellipseNormal(a:number,b:number,t:number):V2{
 const c=Math.cos(t),s=Math.sin(t),h=Math.hypot(a*c,b*s);
 return [a*a*c/h,b*b*s/h];
}
function reducerCheckBase(p:YReducerParams){
 yCheck(p);
 if(p.angle>60||p.outlet<p.diameter||p.outlet>150||p.wall>=p.outlet/2)throw Error("PARAMETERS");
}
export function yReducerMinLength(p:YReducerParams){
 reducerCheckBase(p);
 const r=p.diameter/2,R=p.outlet/2,c=Math.cos(rad(p.angle));
 let shift=0;
 for(let i=0;i<Y_N;i++){
  const t=i*2*Math.PI/Y_N,e=ellipseNormal(r/c,r,t);
  shift=Math.max(shift,ydist(e,[R*Math.cos(t),R*Math.sin(t)]));
 }
 return Math.max(15,Math.ceil((shift/Math.tan(rad(30))+1e-8)*10)/10);
}
function reducerCheck(p:YReducerParams){
 const min=yReducerMinLength(p);
 if(p.length<min-1e-8||p.length>250)throw Error("TRANSITION_LENGTH");
 return min;
}
/** Four rings: outer start/end, inner start/end. The mesh contains both walls and both rims. */
function reducerShell(point:(ring:number,t:number)=>V):Surface{
 const N=Y_N,vertices:V[]=[],triangles:V[]=[];
 for(let ring=0;ring<4;ring++)for(let i=0;i<N;i++)vertices.push(point(ring,i*2*Math.PI/N));
 for(let i=0;i<N;i++){
  const j=(i+1)%N,ob=i,pb=j,ot=N+i,pt=N+j,ib=2*N+i,jb=2*N+j,it=3*N+i,jt=3*N+j;
  triangles.push([ob,pb,ot],[pb,pt,ot],[ib,it,jb],[jb,it,jt],[ib,jb,ob],[jb,pb,ob],[it,ot,jt],[jt,ot,pt]);
 }
 return {vertices,triangles};
}
function reducerBranchJig(p:YReducerParams){
 const r=p.diameter/2,inner=r+p.clearance/2,N=Y_N;
 const raw=Array.from({length:N},(_,i)=>yReducerCut(p,r,i*2*Math.PI/N)),max=Math.max(...raw),min=Math.min(...raw);
 const jig=checkPart(reducerShell((ring,t)=>{
  const rr=ring<2?inner+p.thickness:inner;
  return [rr*Math.cos(t),rr*Math.sin(t),ring%2?p.grip+max-yReducerCut(p,r,t):0];
 }));
 return {...jig,profile:raw.map(v=>p.grip+max-v),cutDepth:max-min,inner:2*inner};
}
function reducerEllipseGauge(p:YReducerParams){
 const r=p.diameter/2,c=Math.cos(rad(p.angle));
 return checkPart(reducerShell((ring,t)=>{
  const e=ellipseNormal(r/c,r,t),offset=p.clearance/2+(ring<2?p.thickness:0);
  return [e[0]+offset*Math.cos(t),e[1]+offset*Math.sin(t),ring%2?Math.min(p.grip,12):0];
 }));
}
function midPoints(p:YReducerParams,t:number):[V,V]{
 const r=(p.diameter-p.wall)/2,R=(p.outlet-p.wall)/2;
 const e=ellipseNormal(r/Math.cos(rad(p.angle)),r,t);
 return [[R*Math.cos(t),R*Math.sin(t),-p.length],[e[0],e[1],0]];
}
function unfoldPoint(a:V2,b:V2,da:number,db:number,side:number):V2{
 const d=ydist(a,b),x=(da*da-db*db+d*d)/(2*d),h2=da*da-x*x;
 if(d<1e-9||h2< -1e-7)throw Error("PATTERN");
 const h=Math.sqrt(Math.max(0,h2))*side,ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d;
 return [a[0]+ux*x-uy*h,a[1]+uy*x+ux*h];
}
function simpleOutline(v:V2[]){
 const orient=(a:V2,b:V2,c:V2)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(let i=0;i<v.length;i++)for(let j=i+2;j<v.length;j++){
  if(i===0&&j===v.length-1)continue;
  const a=v[i],b=v[(i+1)%v.length],c=v[j],d=v[(j+1)%v.length];
  if(orient(a,b,c)*orient(a,b,d)<-1e-9&&orient(c,d,a)*orient(c,d,b)<-1e-9)return false;
 }
 return true;
}
/** Nominal neutral-surface flat pattern of one half-shell. Cut two. No weld allowance. */
export function yReducerPattern(p:YReducerParams){
 reducerCheck(p);
 const N=180,lower:V2[]=[[0,0]],upper:V2[]=[];
 let [b,t]=midPoints(p,-Math.PI/2);
 upper.push([0,ydist(b,t)]);
 let maxError=0;
 for(let i=1;i<=N;i++){
  const [B,T]=midPoints(p,-Math.PI/2+i*Math.PI/N);
  const a=lower[i-1],u=upper[i-1];
  const next=unfoldPoint(a,u,ydist(b,B),ydist(t,B),-1);
  const top=unfoldPoint(u,next,ydist(t,T),ydist(B,T),1);
  maxError=Math.max(maxError,Math.abs(ydist(next,top)-ydist(B,T)),Math.abs(ydist(top,u)-ydist(T,t)),Math.abs(ydist(next,a)-ydist(B,b)));
  lower.push(next);upper.push(top);b=B;t=T;
 }
 const outline=[...lower,...[...upper].reverse()];
 if(!simpleOutline(outline)||maxError>1e-5)throw Error("PATTERN");
 const minX=Math.min(...outline.map(v=>v[0])),minY=Math.min(...outline.map(v=>v[1]));
 const width=Math.max(...outline.map(v=>v[0]))-minX,height=Math.max(...outline.map(v=>v[1]))-minY;
 return {outline:outline.map(([x,y]):V2=>[x-minX,y-minY]),width,height,maxError};
}
export function yReducerSvg(p:YReducerParams){
 const m=yReducerPattern(p),w=m.width+20,h=m.height+20;
 const fmt=(n:number)=>n.toFixed(5);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+fmt(w)+'mm" height="'+fmt(h)+'mm" viewBox="0 0 '+fmt(w)+' '+fmt(h)+'"><path d="M'+m.outline.map(([x,y])=>fmt(x+10)+' '+fmt(y+10)).join(' L')+' Z" fill="none" stroke="#111" stroke-width=".2"/><text x="2" y="5" font-size="3">RPM CUSTOM | CUT 2 | 1:1 | NOMINAL MID-SURFACE | NO ALLOWANCE</text></svg>';
}
export function yReducerParts(p:YReducerParams){
 const minLength=reducerCheck(p),r=p.diameter/2,R=p.outlet/2,c=Math.cos(rad(p.angle));
 return {branch:reducerBranchJig(p),gauge:reducerEllipseGauge(p),pattern:yReducerPattern(p),minLength,ellipseWidth:2*r/c,ellipseHeight:2*r,
  areaRatio:(R-p.wall)**2/(2*(r-p.wall)**2)};
}
export function yReducerPreview(p:YReducerParams,only?:"branch"|"transition"|"outlet"){
 reducerCheck(p);
 const r=p.diameter/2,R=p.outlet/2,a=rad(p.angle),c=Math.cos(a),s=Math.sin(a);
 const end=Math.max(r/Math.tan(a),r*Math.tan(a))+Math.max(30,p.diameter);
 const branch=reducerShell((ring,t)=>{
  const rr=ring<2?r:r-p.wall,ax=ring%2?end:yReducerCut(p,rr,t),x=rr*Math.cos(t);
  return [ax*s+x*c,rr*Math.sin(t),ax*c-x*s];
 });
 const opposite:Surface={...branch,vertices:branch.vertices.map(([x,y,z]):V=>[-x,-y,z])};
 const transition=reducerShell((ring,t)=>{
  const rr=ring<2?r:r-p.wall,RR=ring<2?R:R-p.wall;
  if(ring%2){const e=ellipseNormal(rr/c,rr,t);return [e[0],e[1],0];}
  return [RR*Math.cos(t),RR*Math.sin(t),-p.length];
 });
 const outlet=reducerShell((ring,t)=>{
  const rr=ring<2?R:R-p.wall;
  return [rr*Math.cos(t),rr*Math.sin(t),-p.length-(ring%2?0:Math.max(30,p.outlet))];
 });
 return only==="branch"?[branch]:only==="transition"?[transition]:only==="outlet"?[outlet]:[branch,opposite,transition,outlet];
}

/** Nominal curved sleeve positioned at the stock bend, without straight tails or ovalisation. */
export function elbowSleeveFit(p:ElbowParams,travel=1):Surface{
 elbowCheck(p);
 if(!Number.isFinite(travel)||travel<0||travel>1)throw Error("PARAMETERS");
 const parts=elbowParts(p),a=rad(p.cut-parts.gripAngle)*travel,c=Math.cos(a),s=Math.sin(a),R=p.radius;
 return {...parts.sleeve,vertices:parts.sleeve.vertices.map(([x,y,z]):V=>[R+(x-R)*c+z*s,y,-(x-R)*s+z*c])};
}
