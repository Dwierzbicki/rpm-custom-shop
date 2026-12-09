export type Point3=[number,number,number];
export type MeasureMode="distance"|"diameter";
type Result={value?:number;error?:string;circle?:Point3[]};
const sub=(a:Point3,b:Point3):Point3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a:Point3,b:Point3):Point3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:Point3,k:number):Point3=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a:Point3,b:Point3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Point3,b:Point3):Point3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:Point3)=>Math.hypot(...a);
export function measurePoints(mode:MeasureMode,points:Point3[]):Result|null{
 const count=mode==="distance"?2:3;
 if(points.length!==count)return null;
 if(!points.every(p=>p.every(Number.isFinite)))return {error:"Nieprawidłowe punkty."};
 const a=points[0],u=sub(points[1],a),l=norm(u);
 if(mode==="distance")return Number.isFinite(l)?{value:l}:{error:"Nieprawidłowa odległość."};
 const v=sub(points[2],a),n=cross(u,v),n2=dot(n,n);
 if(l<1e-6||norm(v)<1e-6||norm(sub(points[2],points[1]))<1e-6||n2<1e-8*dot(u,u)*dot(v,v))return {error:"Punkty są zbyt blisko lub współliniowe. Wybierz inne."};
 const center=add(a,mul(add(mul(cross(v,n),dot(u,u)),mul(cross(n,u),dot(v,v))),1/(2*n2)));
 const radius=norm(sub(a,center));
 if(!Number.isFinite(radius)||radius<=0)return {error:"Nie można wyznaczyć okręgu."};
 const e=mul(sub(a,center),1/radius),f=cross(mul(n,1/Math.sqrt(n2)),e);
 const circle=Array.from({length:97},(_,i)=>{const t=2*Math.PI*i/96;return add(center,add(mul(e,radius*Math.cos(t)),mul(f,radius*Math.sin(t))))});
 return {value:2*radius,circle};
}
