"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { ItbParams } from "../lib/itb-design";
import { innerLipRadius, outerWallRadius, lipAxialDepth } from "../lib/itb-geometry";

const WIDTH=510, HEIGHT=244, LEFT=30, RIGHT=484, CENTER=121;
const W=RIGHT-LEFT;
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));

function profilePath(params:ItbParams,skin:"inner"|"outer",positive:boolean) {
  const segments=100;
  const maxRadius=Math.max(params.bell/2+params.lipRoll,params.diameter/2+params.wall+2)+8;
  const unit=90/maxRadius;
  const trunkWidth=W*params.length/(params.length+lipAxialDepth(params)+1);
  return Array.from({length:segments+1},(_,i)=>{
    const t=i/segments;
    const r=skin==="outer"?outerWallRadius(params,t):innerLipRadius(params,t);
    const x=LEFT+t*trunkWidth;
    const y=CENTER+(positive?1:-1)*r*unit;
    return `${i?"L":"M"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
}

export default function ProfileEditor({params,onChangeFlareStart,onChangeFlareCurve,compact=false}:{
  params:ItbParams; onChangeFlareStart:(value:number)=>void; onChangeFlareCurve:(value:number)=>void; compact?:boolean;
}) {
  // Live 2D preview on every move, but rebuild the expensive 3D mesh at
  // most ~10 times/s. This avoids the original render-depth cascade.
  const activePointer=useRef<number|null>(null);
  const lastPublished=useRef<{percent:number;at:number}>({percent:params.flareStart,at:0});
  const [draftPercent,setDraftPercent]=useState<number|null>(null);
  const previewParams=draftPercent===null ? params : {...params,flareStart:draftPercent};
  const maxRadius=Math.max(params.bell/2+params.lipRoll,params.diameter/2+params.wall+2)+8;
  const radiusScale=90/maxRadius;
  const trunkWidth=W*params.length/(params.length+lipAxialDepth(params)+1);
  const startX=LEFT+trunkWidth*previewParams.flareStart/100;
  const throatY=CENTER-params.diameter/2*radiusScale;
  const rimY=CENTER-outerWallRadius(params,1)*radiusScale;
  const tipX=LEFT+trunkWidth;
  const curvedTip=(positive:boolean)=>{
    const inner=innerLipRadius(params,1);
    const outer=outerWallRadius(params,1);
    const bulge=lipAxialDepth(params);
    return Array.from({length:25},(_,i)=>{
      const phi=i*Math.PI/24;
      const radius=inner+(outer-inner)*(1-Math.cos(phi))/2;
      const x=tipX+bulge*Math.sin(phi)*trunkWidth/params.length;
      const y=CENTER+(positive?1:-1)*radius*radiusScale;
      return `${i?"L":"M"}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(" ");
  };
  const p=profilePath(previewParams,"outer",false);
  const inner=profilePath(previewParams,"inner",false);
  const lowerOuter=profilePath(previewParams,"outer",true);
  const lowerInner=profilePath(previewParams,"inner",true);

  const percentFromPointer=(event:PointerEvent<SVGSVGElement>):number|null=>{
    const bounds=event.currentTarget.getBoundingClientRect();
    if(bounds.width<=0)return null;
    const x=(event.clientX-bounds.left)*WIDTH/bounds.width;
    return Math.round(clamp((x-LEFT)/trunkWidth*100,15,80));
  };

  const publishTo3D=(percent:number,force=false)=>{
    if(percent===lastPublished.current.percent)return;
    const now=performance.now();
    if(!force && now-lastPublished.current.at<100)return;
    lastPublished.current={percent,at:now};
    onChangeFlareStart(percent);
  };

  const stopDragging=()=>{
    activePointer.current=null;
    setDraftPercent(null);
  };

  const releasePointer=(event:PointerEvent<SVGSVGElement>)=>{
    if(activePointer.current!==event.pointerId)return;
    const next=percentFromPointer(event);
    // Publish the final value even if it falls between throttled 3D updates.
    // Don't publish the same value again during pointer capture cleanup.
    if(next!==null)publishTo3D(next,true);
    stopDragging();
    if(event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return <div className={compact
    ? "min-w-0 rounded-lg border border-white/10 bg-[#121317] p-2"
    : "mb-5 rounded-xl border border-white/15 bg-[#121317] p-3"}>
    <div className="flex justify-between items-center gap-2 mb-2">
      <span className="text-xs font-bold text-zinc-200">Profil osiowy · przekrój 2D</span>
      <span className="text-[11px] text-rpm-300">{previewParams.flareStart}% długości · Live 3D</span>
    </div>
    <div className="mb-2 flex items-center gap-2 rounded-md border border-white/10 bg-[#1c1e24] px-2 py-1.5">
      <label htmlFor="axial-flare-curve" className="shrink-0 text-[11px] font-semibold text-zinc-300">Krzywizna kielicha</label>
      <input id="axial-flare-curve" type="range" min={1} max={4.5} step={0.01}
        value={params.flareCurve} onChange={event=>onChangeFlareCurve(Number(event.target.value))}
        className="min-w-0 flex-1 cursor-pointer accent-rpm-500"/>
      <input type="number" aria-label="Wartość krzywizny kielicha" min={1} max={4.5} step={0.01}
        value={params.flareCurve} onChange={event=>{
          const next=Number(event.target.value);
          if(Number.isFinite(next))onChangeFlareCurve(clamp(next,1,4.5));
        }}
        className="w-14 rounded border border-white/20 bg-[#090a0d] px-1 py-1 text-center text-xs text-rpm-200"/>
    </div>
    <svg className={compact
      ? "block max-h-[155px] w-full touch-none cursor-crosshair select-none"
      : "block w-full touch-none cursor-crosshair select-none"} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img" aria-label="Przekrój poprzeczny wzdłuż osi trąbki. Przeciągnij pionowy znacznik początku kielicha."
      onPointerDown={event=>{
        if(event.button!==0 || activePointer.current!==null)return;
        const next=percentFromPointer(event);
        if(next===null)return;
        activePointer.current=event.pointerId;
        lastPublished.current={percent:params.flareStart,at:Number.NEGATIVE_INFINITY};
        event.currentTarget.setPointerCapture(event.pointerId);
        setDraftPercent(next);
        publishTo3D(next);
      }}
      onPointerMove={event=>{
        if(activePointer.current!==event.pointerId)return;
        const next=percentFromPointer(event);
        if(next!==null){
          setDraftPercent(prev=>prev===next?prev:next);
          publishTo3D(next);
        }
      }}
      onPointerUp={releasePointer}
      onPointerCancel={stopDragging}
      onLostPointerCapture={stopDragging}>
      <defs>
        <linearGradient id="rpm-profile-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8b9c" stopOpacity=".8"/>
          <stop offset="1" stopColor="#f12748" stopOpacity=".28"/>
        </linearGradient>
      </defs>
      <rect x={LEFT} y={21} width={W} height={197} fill="none" stroke="#334155" strokeDasharray="2 5"/>
      <line x1={LEFT} y1={CENTER} x2={RIGHT} y2={CENTER} stroke="#64748b" strokeDasharray="6 5" strokeWidth="1"/>
      <path d={p} fill="none" stroke="#ff4865" strokeWidth="4" strokeLinecap="round"/>
      <path d={inner} fill="none" stroke="#ff9aaa" strokeWidth="2" strokeLinecap="round"/>
      <path d={lowerOuter} fill="none" stroke="#ff4865" strokeWidth="4" strokeLinecap="round"/>
      <path d={lowerInner} fill="none" stroke="#ff9aaa" strokeWidth="2" strokeLinecap="round"/>
      {params.lipRoll>0 && <>
        <path d={curvedTip(false)} fill="none" stroke="#f12748" strokeWidth="4" strokeLinecap="round"/>
        <path d={curvedTip(true)} fill="none" stroke="#f12748" strokeWidth="4" strokeLinecap="round"/>
      </>}
      <path d={`M${LEFT},${CENTER-params.diameter/2*radiusScale} L${LEFT},${CENTER-(params.diameter/2+params.wall)*radiusScale}`}
        stroke="#f12748" strokeWidth="4"/>
      <line x1={startX} y1={27} x2={startX} y2={211} stroke="#22d3ee" strokeDasharray="5 4" strokeWidth="1.7"/>
      <circle cx={startX} cy={throatY-params.wall*radiusScale} r="8" fill="#22d3ee" stroke="#071d2b" strokeWidth="3"/>
      <text x={LEFT} y="13" fill="#94a3b8" fontSize="12">Wylot / runner</text>
      <text x={RIGHT} y="13" fill="#94a3b8" fontSize="12" textAnchor="end">Kielich</text>
      <text x={LEFT} y="238" fill="#94a3b8" fontSize="12">Ø {params.diameter} mm</text>
      <text x={RIGHT} y="238" fill="#94a3b8" fontSize="12" textAnchor="end">Ø {(2*innerLipRadius(params,1)).toFixed(1)} / {(2*outerWallRadius(params,1)).toFixed(1)} mm (wew./zew.)</text>
      <text x={Math.min(startX+10,RIGHT-140)} y={Math.max(35,rimY-8)} fill="#67e8f9" fontSize="11">Początek rozszerzenia</text>
    </svg>
    {!compact && <p className="mt-2 text-[11px] text-zinc-400 leading-relaxed">Przeciągaj turkusową linię, aby zmieniać kształt 2D i 3D na żywo. Model 3D odświeża się płynnie, z ograniczoną częstotliwością dla wydajności. Krzywiznę kielicha ustawisz suwakiem poniżej. Widok pokazuje wklęsłe podcięcie od środka wywiniętej wargi oraz profil korpusu, bez prowadnic wewnętrznych.</p>}
  </div>;
}
