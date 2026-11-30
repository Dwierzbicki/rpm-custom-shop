import type {Part,Surface} from "./fabrication";
type V=[number,number,number];
export const BEND_X_DEFAULT={diameter:63.5,radius:95.25,bend:90,wall:2,cut:16,clearance:.4,base:5,margin:5};
export type BendXParams=typeof BEND_X_DEFAULT;
type Range={min:number;max:number};
const rad=(v:number)=>v*Math.PI/180;
const up=(v:number)=>Math.ceil((v-1e-8)*10)/10;
const down=(v:number)=>Math.floor((v+1e-8)*10)/10;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function bendXRange(p:BendXParams,key:keyof BendXParams):Range{
 const r=p.diameter/2,k=1-Math.cos(rad(p.bend/2));
 const maxCut=down(Math.min(r-.5,(p.radius+r)*k-.5));
 switch(key){
  case "diameter":return {min:Math.max(25,up(2*(p.wall+1)),up(2*((p.wall+1.1)/k-p.radius))),max:Math.min(150,down(p.radius))};
  case "radius":return {min:Math.max(p.diameter,up((p.wall+1.1)/k-r)),max:300};
  case "bend":return {min:Math.max(60,up(2*Math.acos(clamp(1-(p.wall+1.1)/(p.radius+r),-1,1))*180/Math.PI)),max:120};
  case "wall":return {min:.5,max:Math.min(8,down(maxCut-.5))};
  case "cut":return {min:up(p.wall+.5),max:maxCut};
  case "clearance":return {min:0,max:1.5};
  case "base":return {min:3,max:12};
  case "margin":return {min:3,max:8};
 }
}
export function updateBendX(p:BendXParams,key:keyof BendXParams,value:number){
 if(!Number.isFinite(value))return p;
 const range=bendXRange(p,key),n={...p,[key]:clamp(value,range.min,range.max)};
 const depth=bendXRange(n,"cut");n.cut=clamp(n.cut,depth.min,depth.max);return n;
}
function check(p:BendXParams){
 if(!Object.values(p).every(Number.isFinite)||p.diameter<25||p.diameter>150||p.radius<p.diameter||p.radius>300||p.bend<60||p.bend>120||p.wall<.5||p.wall>8||p.cut<p.wall+.5-1e-8||p.cut>bendXRange(p,"cut").max+1e-8||p.clearance<0||p.clearance>1.5||p.base<3||p.base>12||p.margin<3||p.margin>8)throw Error("PARAMETERS");
}
function builder(){
 const vertices:V[]=[],triangles:V[]=[],groups:number[]=[];
 const vertex=(v:V)=>{vertices.push(v);return vertices.length-1;};
 const face=(g:number,a:number,b:number,c:number)=>{triangles.push([a,b,c]);groups.push(g);};
 const quad=(g:number,a:number,b:number,c:number,d:number)=>{face(g,a,b,c);face(g,a,c,d);};
 return {vertices,triangles,groups,vertex,face,quad};
}
function solid(m:Surface):Part{
 let volume=0;const edges=new Map<number,number>(),n=m.vertices.length;
 const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity];
 for(const p of m.vertices){if(!p.every(Number.isFinite))throw Error("MESH");for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j]);}}
 for(const [a,b,c] of m.triangles){const A=m.vertices[a],B=m.vertices[b],C=m.vertices[c],u=B.map((v,j)=>v-A[j]),v=C.map((v,j)=>v-A[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-11)throw Error("MESH");volume+=(A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]))/6;for(const [i,j] of [[a,b],[b,c],[c,a]]){const k=Math.min(i,j)*n+Math.max(i,j);edges.set(k,(edges.get(k)??0)+(i<j?5:3));}}
 if(!Number.isFinite(volume)||Math.abs(volume)<1e-8||[...edges.values()].some(v=>v!==8))throw Error("MESH");
 if(volume<0){m.triangles=m.triangles.map(([a,b,c])=>[a,c,b]);volume=-volume;}
 return {...m,width:hi[0]-lo[0],depth:hi[1]-lo[1],height:hi[2]-lo[2],volume};
}
const unique=(v:number[])=>v.sort((a,b)=>a-b).filter((x,i,a)=>i===0||x-a[i-1]>1e-9);
function arcAngles(p:BendXParams,radii:number[]){
 const h=rad(p.bend/2),C=p.radius+p.diameter/2-p.cut;
 const n=Math.ceil(p.bend/.5),v=Array.from({length:n+1},(_,i)=>-h+2*h*i/n);
 for(const r of radii){if(r>C){const a=Math.acos(C/r);if(a<h)v.push(-a,a);}}
 return unique(v);
}
/** Open-top, flat-bottom cradle. Plane x=0 is the actual marking datum.
 * The groove is the lower half of an enlarged torus, not an approximated circular pocket.
 */
export function bendXJig(p:BendXParams):Part{
 check(p);const R=p.radius,r=p.diameter/2,rc=r+p.clearance/2,C=R+r-p.cut;
 const low=R-rc-p.margin,high=R+rc+p.margin;
 const angles=arcAngles(p,[R+rc,high]),M=angles.length-1,N=360,K=N+2,m=builder();
 // Exact groove angles instead of a linear radial grid: the 0.5 degree
 // cross-section spacing resolves the nearly vertical sides of the cradle.
 // The final flat plateau collapses to a shared vertex when clipped away.
 const rows=angles.map(a=>{
  const outer=Math.min(high,C/Math.cos(a));
  const stop=Math.acos(clamp((R-Math.min(outer,R+rc))/rc,-1,1));
  const stations=[{rho:low,z:p.base+rc},...Array.from({length:N+1},(_,i)=>{
   const t=stop*i/N;return {rho:R-rc*Math.cos(t),z:p.base+rc-rc*Math.sin(t)};
  })];
  const last=stations[stations.length-1];
  stations.push({rho:outer,z:p.base+rc});
  return {a,stations,collapsed:outer-last.rho<1e-8};
 });
 const ids:number[][][]=[[],[]];
 for(let layer=0;layer<2;layer++)for(let j=0;j<=M;j++){
  const row=rows[j],ring:number[]=[];
  for(let i=0;i<=K;i++){
   if(i===K&&row.collapsed){ring.push(ring[i-1]);continue;}
   const v=row.stations[i];ring.push(m.vertex([Math.max(0,C-v.rho*Math.cos(row.a)),v.rho*Math.sin(row.a),layer?v.z:0]));
  }
  ids[layer].push(ring);
 }
 const idx=(layer:number,j:number,i:number)=>ids[layer][j][i];
 const face=(g:number,a:number,b:number,c:number)=>{if(a!==b&&b!==c&&a!==c)m.face(g,a,b,c);};
 const quad=(g:number,a:number,b:number,c:number,d:number)=>{face(g,a,b,c);face(g,a,c,d);};
 for(let j=0;j<M;j++)for(let i=0;i<K;i++){
  quad(0,idx(0,j,i),idx(0,j,i+1),idx(0,j+1,i+1),idx(0,j+1,i));
  quad(1,idx(1,j,i),idx(1,j+1,i),idx(1,j+1,i+1),idx(1,j,i+1));
 }
 for(let j=0;j<M;j++){quad(2,idx(0,j,0),idx(0,j+1,0),idx(1,j+1,0),idx(1,j,0));quad(3,idx(0,j,K),idx(1,j,K),idx(1,j+1,K),idx(0,j+1,K));}
 for(let i=0;i<K;i++){quad(4,idx(0,0,i),idx(1,0,i),idx(1,0,i+1),idx(0,0,i+1));quad(5,idx(0,M,i),idx(0,M,i+1),idx(1,M,i+1),idx(1,M,i));}
 return solid({vertices:m.vertices,triangles:m.triangles,groups:m.groups});
}
/** Torus surfaces clipped analytically to the common datum. Steel preview only. */
export function bendXTube(p:BendXParams,cut=true,shift=0,cap=true):Surface{
 check(p);const R=p.radius,r=p.diameter/2,C=R+r-p.cut,N=720,m=builder(),angles=arcAngles(p,[R+r,R+r-p.wall]);
 const M=angles.length-1,idx=(layer:number,j:number,i:number)=>layer*(M+1)*(N+1)+j*(N+1)+i;
 for(let layer=0;layer<2;layer++)for(const a of angles){
  const rr=r-layer*p.wall,t0=cut?Math.acos(clamp((C/Math.cos(a)-R)/rr,-1,1)):0;
  for(let i=0;i<=N;i++){const t=t0+(2*Math.PI-2*t0)*i/N,rho=R+rr*Math.cos(t);m.vertex([C-rho*Math.cos(a),rho*Math.sin(a),rr*Math.sin(t)+shift]);}
 }
 for(let j=0;j<M;j++)for(let i=0;i<N;i++){
  m.quad(0,idx(0,j,i),idx(0,j,i+1),idx(0,j+1,i+1),idx(0,j+1,i));
  m.quad(1,idx(1,j,i),idx(1,j+1,i),idx(1,j+1,i+1),idx(1,j,i+1));
 }
 for(let i=0;i<N;i++){m.quad(2,idx(0,0,i),idx(1,0,i),idx(1,0,i+1),idx(0,0,i+1));m.quad(3,idx(0,M,i),idx(0,M,i+1),idx(1,M,i+1),idx(1,M,i));}
 if(cut&&cap){
  const yo=Math.sqrt(Math.max(0,(R+r)**2-C*C)),yi=Math.sqrt(Math.max(0,(R+r-p.wall)**2-C*C));
  const ys=unique([-yo,-yi,0,yi,yo,...Array.from({length:721},(_,i)=>yo*Math.sin(-Math.PI/2+Math.PI*i/720))]);
  const z=(y:number,rr:number)=>Math.sqrt(Math.max(0,rr*rr-(Math.hypot(C,y)-R)**2));
  for(let i=0;i<ys.length-1;i++){
   const a=ys[i],b=ys[i+1];
   for(const sign of [-1,1]){
    const v=[m.vertex([0,a,shift+sign*z(a,r)]),m.vertex([0,b,shift+sign*z(b,r)]),m.vertex([0,b,shift+sign*z(b,r-p.wall)]),m.vertex([0,a,shift+sign*z(a,r-p.wall)])];
    const capFace=(a:number,b:number,c:number)=>{const A=m.vertices[a],B=m.vertices[b],C=m.vertices[c];if(Math.abs((B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]))>1e-10)m.face(4,a,b,c);};
    if(sign===1){capFace(v[0],v[1],v[2]);capFace(v[0],v[2],v[3]);}else{capFace(v[3],v[2],v[1]);capFace(v[3],v[1],v[0]);}
   }
  }
 }
 return {vertices:m.vertices,triangles:m.triangles,groups:m.groups};
}
export function mirrorBendX(m:Surface):Surface{return {...m,vertices:m.vertices.map(([x,y,z])=>[-x,y,z]),triangles:m.triangles.map(([a,b,c])=>[a,c,b])};}
export function bendXMetrics(p:BendXParams){
 check(p);const R=p.radius,r=p.diameter/2,C=R+r-p.cut,ri=r-p.wall;
 const y=Math.sqrt((R+ri)**2-C*C),h=Math.sqrt(ri*ri-(C-R)**2);
 // Simpson integration of the actual common opening in the plane, not an ellipse estimate.
 const N=1000,f=(v:number)=>2*Math.sqrt(Math.max(0,ri*ri-(Math.hypot(C,v)-R)**2));
 let sum=f(0)+f(y);for(let i=1;i<N;i++)sum+=(i%2?4:2)*f(y*i/N);
 return {length:2*y,height:2*h,area:2*y*sum/(3*N),endSpacing:2*(C-R*Math.cos(rad(p.bend/2)))};
}
