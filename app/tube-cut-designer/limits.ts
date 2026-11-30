import {GUIDE_SEGMENTS,mergeCut,mergeProfile,type GuideParams} from "./guide";
import type {ElbowParams,PieParams,YParams} from "./fabrication";
import type {CutParams} from "./model";
export type Range={min:number;max:number};
const up=(n:number)=>Math.ceil((n-1e-9)*10)/10;
const down=(n:number)=>Math.floor((n+1e-9)*10)/10;
export function bounded(value:number,range:Range,fallback:number){return Number.isFinite(value)?Math.min(range.max,Math.max(range.min,value)):fallback;}
export function mergeLimits(p:GuideParams){
 const a=p.angle*Math.PI/180,r=p.diameter/2,c=Math.cos(a),q=r*Math.sin(a);
 const samples=Array.from({length:GUIDE_SEGMENTS},(_,i)=>{const t=i*2*Math.PI/GUIDE_SEGMENTS;return {w:mergeCut(p.diameter,p.count,p.angle,t),x:q*Math.cos(t)};});
 const thresholds=samples.map(v=>v.w*c-v.x).sort((a,b)=>b-a);
 const max=Math.max(0,Math.min(200,down(thresholds[Math.ceil(.05*GUIDE_SEGMENTS)-1])));
 // Maximum of all profiles changes slope at this intersection. Before it height
 // is nonincreasing; after it height is nondecreasing.
 const z=Math.max(0,Math.min(max,Math.max(...samples.map(v=>v.w))*c-q));
 const h=samples.map((_,i)=>mergeProfile({...p,fullMerge:false,outletPlane:z},i*2*Math.PI/GUIDE_SEGMENTS));
 const minHeight=up(p.grip+Math.max(...h)-Math.min(...h));
 return {outlet:{min:0,max},target:{min:Math.max(20,minHeight),max:Math.max(250,minHeight)}};
}
export function guideRange(p:GuideParams,key:string,base:Range):Range{
 const offset=Math.abs(p.offset);
 if(p.mode==="saddle"){
  if(key==="diameter")return {...base,max:Math.min(base.max,down(p.main-2*offset))};
  if(key==="main")return {...base,min:Math.max(base.min,up(p.diameter+2*offset))};
  if(key==="offset"){const max=down(Math.max(0,(p.main-p.diameter)/2));return {min:-max,max};}
 }
 return base;
}
export function paperRange(p:CutParams,key:string,base:Range):Range{
 let min=base.min,max=base.max;
 if(key==="branch"){min=Math.max(min,down(2*p.wall)+.1);if(p.mode==="saddle")max=Math.min(max,down(p.main-2*Math.abs(p.offset)));}
 if(key==="wall")max=Math.min(max,down(p.branch/2-.1));
 if(p.mode==="saddle"&&key==="main")min=Math.max(min,up(p.branch+2*Math.abs(p.offset)));
 if(p.mode==="saddle"&&key==="offset"){max=down(Math.max(0,(p.main-p.branch)/2));min=-max;}
 return {min,max};
}
export function steelWallRange(diameter:number,maximum=8):Range{return {min:.5,max:Math.min(maximum,down(diameter/2-.1))};}
export function elbowRange(p:ElbowParams,key:string,base:Range):Range{
 let {min,max}=base;const r=p.diameter/2,c=p.clearance/2;
 if(key==="radius")min=Math.max(min,up(r+c+Math.max(p.thickness+.1,p.gaugeWidth+2)));
 if(key==="diameter"){min=Math.max(min,up(2*p.wall+.1));max=Math.min(max,down(2*(p.radius-c-Math.max(p.thickness+.1,p.gaugeWidth+2))));}
 if(key==="clearance")max=Math.min(max,down(2*(p.radius-r-Math.max(p.thickness+.1,p.gaugeWidth+2))));
 if(key==="thickness")max=Math.min(max,down(p.radius-r-c-.1));
 if(key==="gaugeWidth")max=Math.min(max,Math.floor(p.radius-r-c-2+1e-9));
 if(key==="wall")max=steelWallRange(p.diameter).max;
 if(key==="cut")max=p.bend;
 return {min,max};
}
export function pieRange(p:PieParams,key:string,base:Range):Range{
 let {min,max}=base;
 if(key==="count")min=Math.max(min,Math.ceil(p.angle/45));
 if(key==="angle")max=Math.min(max,45*p.count);
 if(key==="radius")min=Math.max(min,up(p.diameter/2+.1));
 if(key==="diameter"){min=Math.max(min,up(2*p.wall+.1));max=Math.min(max,down(2*(p.radius-.1)));}
 if(key==="wall")max=steelWallRange(p.diameter).max;
 return {min,max};
}
export function yRange(p:YParams,key:string,base:Range):Range{
 if(key==="wall")return steelWallRange(p.diameter);
 if(key==="diameter")return {...base,min:Math.max(base.min,up(2*p.wall+.1))};
 return base;
}
export function normalizeGuideMode(p:GuideParams):GuideParams{
 if(p.mode!=="saddle")return p;
 return {...p,main:Math.max(p.main,p.diameter),offset:bounded(p.offset,guideRange({...p,main:Math.max(p.main,p.diameter)},"offset",{min:-150,max:150}),0)};
}
