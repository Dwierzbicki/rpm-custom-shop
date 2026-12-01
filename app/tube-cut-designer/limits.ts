import {mergeOutletAnalysis,type GuideParams} from "./guide";
import type {ElbowParams,PieParams,YParams} from "./fabrication";
import type {CutParams} from "./model";
export type Range={min:number;max:number};
const up=(n:number)=>Math.ceil((n-1e-9)*10)/10;
const down=(n:number)=>Math.floor((n+1e-9)*10)/10;
export function bounded(value:number,range:Range,fallback:number){return Number.isFinite(value)?Math.min(range.max,Math.max(range.min,value)):fallback;}
export function mergeLimits(p:GuideParams){
 const a=mergeOutletAnalysis(p),minHeight=up(a.minHeight);
 return {outlet:{min:0,max:a.max},target:{min:Math.max(20,minHeight),max:Math.max(250,minHeight)}};
}
export function guideRange(p:GuideParams,key:string,base:Range):Range{
 const offset=Math.abs(p.offset);
 if(p.mode==="saddle"){
  if(key==="diameter")return {min:base.min,max:Math.min(base.max,down(p.main-2*offset))};
  if(key==="main")return {max:base.max,min:Math.max(base.min,up(p.diameter+2*offset))};
  if(key==="offset"){const max=down(Math.max(0,(p.main-p.diameter)/2));return {min:-max,max};}
 }
 return {min:base.min,max:base.max};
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
 if(key==="diameter")return {max:base.max,min:Math.max(base.min,up(2*p.wall+.1))};
 return {min:base.min,max:base.max};
}
export function normalizeGuideMode(p:GuideParams):GuideParams{
 if(p.mode!=="saddle")return p;
 return {...p,main:Math.max(p.main,p.diameter),offset:bounded(p.offset,guideRange({...p,main:Math.max(p.main,p.diameter)},"offset",{min:-150,max:150}),0)};
}

export type ClrMode=1|1.5|2|"manual";
export const clrRadius=(diameter:number,mode:Exclude<ClrMode,"manual">)=>Math.round(diameter*mode*10+1e-8)/10;
export function linkedDiameter<T extends ElbowParams|PieParams>(p:T,diameter:number,mode:ClrMode):T|null{
 const candidate={...p,diameter,radius:mode==="manual"?p.radius:clrRadius(diameter,mode)};
 const range="bend" in candidate?elbowRange(candidate,"diameter",{min:15,max:150}):pieRange(candidate,"diameter",{min:15,max:150});
 const radii="bend" in candidate?elbowRange(candidate,"radius",{min:10,max:300}):pieRange(candidate,"radius",{min:10,max:300});
 return diameter>=range.min-1e-8&&diameter<=range.max+1e-8&&candidate.radius>=radii.min-1e-8&&candidate.radius<=radii.max+1e-8?candidate:null;
}
export function linkedDiameterRange(p:ElbowParams|PieParams,mode:ClrMode):Range{
 const normal="bend" in p?elbowRange(p,"diameter",{min:15,max:150}):pieRange(p,"diameter",{min:15,max:150});
 if(mode==="manual")return normal;
 const min=Math.max(15,up(2*p.wall+.1),"bend" in p?up((p.clearance/2+Math.max(p.thickness+.1,p.gaugeWidth+2))/(mode-.5)+.1):15);
 return {min,max:Math.min(150,down(300/mode))};
}
