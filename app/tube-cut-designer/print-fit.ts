import type {Surface} from "./fabrication";
type P=[number,number];
const cross=(a:P,b:P,c:P)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function hull(points:P[]):P[]{
 const p=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).filter((v,i,a)=>i===0||v[0]!==a[i-1][0]||v[1]!==a[i-1][1]);
 if(p.length<=2)return p;
 const half=(q:P[])=>{const h:P[]=[];for(const v of q){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],v)<=0)h.pop();h.push(v);}return h.slice(0,-1);};
 return [...half(p),...half([...p].reverse())];
}
/** Search flat-bed orientations on the actual mesh footprint (0.25 degree sampling).
 * No changes to geometry or scale. Nominal plate only; slicer exclusions and brim are separate.
 */
export function flatPrintFit(m:Surface,bed=256){
 if(!m.vertices.length||!Number.isFinite(bed)||bed<=0||m.vertices.some(v=>!v.every(Number.isFinite)))throw Error("PARAMETERS");
 const outline=hull(m.vertices.map(([x,y])=>[x,y]));
 let minZ=Infinity,maxZ=-Infinity;
 for(const v of m.vertices){minZ=Math.min(minZ,v[2]);maxZ=Math.max(maxZ,v[2]);}
 const height=maxZ-minZ;
 const bounds=(angle:number)=>{
  const t=angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const [x,y] of outline){const X=x*c-y*s,Y=x*s+y*c;minX=Math.min(minX,X);maxX=Math.max(maxX,X);minY=Math.min(minY,Y);maxY=Math.max(maxY,Y);}
  const width=maxX-minX,depth=maxY-minY;
  return {angle,width,depth,height,minX,minY,minZ,span:Math.max(width,depth)};
 };
 const initial=bounds(0);let best=initial;
 if(initial.span>bed+1e-8&&height<=bed+1e-8)for(let i=1;i<=360;i++){const q=bounds(i/4);if(q.span<best.span-1e-8)best=q;}
 const selected=initial.span<=bed+1e-8?initial:best;
 const fits=selected.span<=bed+1e-8&&height<=bed+1e-8;
 const t=selected.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
 const footprint=outline.map(([x,y]):P=>[x*c-y*s-selected.minX+(bed-selected.width)/2,x*s+y*c-selected.minY+(bed-selected.depth)/2]);
 return {...selected,fits,bed,footprint};
}
export function orientForPrint(m:Surface,fit:ReturnType<typeof flatPrintFit>):Surface{
 if(!fit.fits||fit.angle===0)return m;
 const t=fit.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
 return {...m,vertices:m.vertices.map(([x,y,z])=>[x*c-y*s-fit.minX,x*s+y*c-fit.minY,z-fit.minZ])};
}

const fitCache=new WeakMap<Surface,ReturnType<typeof flatPrintFit>>();
export function workshopPrintFit(m:Surface){
 let fit=fitCache.get(m);
 if(!fit){fit=flatPrintFit(m);fitCache.set(m,fit);}
 return fit;
}
export function workshopPrintMesh(m:Surface){return orientForPrint(m,workshopPrintFit(m));}
