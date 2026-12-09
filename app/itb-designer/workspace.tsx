"use client";

import { useEffect, useState, useReducer, useCallback } from "react";
import dynamic from "next/dynamic";
import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { createTechnicalPdf } from "./lib/export-pdf";
import { export3MF } from "./lib/export-3mf";
import { createItbGeometry, innerLipRadius, outerWallRadius, lipAxialDepth } from "./lib/itb-geometry";
import {
  DEFAULT_ITB, ITB_FIELDS, itbFileStem, normalizeItbParams, serializeItbParams, maxBendAngle, withSafeBend, withSafeMount, bendDimensions, hasPartialBend, MESH_PRESETS,
  type ItbField, type ItbParams, type NumericItbKey,
} from "./lib/itb-design";
import { exportFusionPackage } from "./lib/fusion-package";
import ProfileEditor from "./profile-editor";

import TechnicalDrawing from "./technical-drawing";
import {drawingSvg} from "./lib/technical-drawing";
import {historyReducer, initialHistory} from "./lib/project-history";
import {assertValidMesh} from "./lib/mesh-validation";
import ProjectLibrary from "./project-library";
import ImportedModelWorkspace from "./imported-model-workspace";

const Scene=dynamic(()=>import("./itb-scene"),{
  ssr:false,
  loading:()=> <div className="flex h-full items-center justify-center text-zinc-400">Ładowanie modelu 3D…</div>,
});
const STORAGE_KEY="rpm-itb-v1";

function saveBlob(blob:Blob,filename:string) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=filename;
  a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Slider({field,value,onChange,minOverride,maxOverride}:{
  field:ItbField; value:number; onChange:(value:number)=>void;
  minOverride?:number; maxOverride?:number;
}) {
  const [draft,setDraft]=useState(String(value));
  useEffect(()=>setDraft(String(value)),[value]);
  const min=Math.min(field.max,Math.max(field.min,minOverride??field.min));
  const max=Math.max(min,Math.min(field.max,maxOverride??field.max));
  // Accurate nudging independent of the physical length of the slider:
  // 0.1 mm, 0.01 for curve exponent, whole numbers for count/%/degrees.
  const nudge=["ribs","boltCount","mountType"].includes(field.key) || field.unit==="%" || field.unit==="°" ? 1
    : field.key==="flareCurve" ? 0.01 : 0.1;
  const normalize=(n:number)=>{
    const clamped=Math.max(min,Math.min(max,n));
    const rounded=Math.round(clamped*100)/100;
    return ["ribs","boltCount","mountType"].includes(field.key)?Math.round(rounded):rounded;
  };
  const apply=(n:number)=>{
    if(!Number.isFinite(n))return;
    onChange(normalize(n));
  };
  const commit=()=>{
    const n=Number(draft.trim().replace(",","."));
    if(!draft.trim() || !Number.isFinite(n)){setDraft(String(value));return;}
    const next=normalize(n);
    onChange(next);
    setDraft(String(next));
  };
  const id="itb-"+field.key;
  return <div className="mb-2.5 min-w-0">
    <div className="flex items-center justify-between gap-1.5">
      <label htmlFor={id} className="min-w-0 text-[11px] leading-tight text-zinc-300 xl:text-xs">
        {field.label}
      </label>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" disabled={value<=min}
          onClick={()=>apply(value-nudge)}
          aria-label={field.label+" — zmniejsz o "+nudge}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-white/20 text-sm font-bold text-white hover:border-rpm-400 hover:bg-rpm-500/15 disabled:opacity-30">−</button>
        <input type="text" inputMode="decimal" value={draft}
          aria-label={field.label+" — wpisz dokładną wartość"}
          onChange={event=>setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={event=>{if(event.key==="Enter")event.currentTarget.blur();if(event.key==="Escape")setDraft(String(value));}}
          className="h-9 w-[68px] rounded border border-rpm-400/45 bg-[#090a0d] px-1 text-center text-xs font-bold tabular-nums text-rpm-200 focus:border-rpm-300 focus:outline-none"/>
        <button type="button" disabled={value>=max}
          onClick={()=>apply(value+nudge)}
          aria-label={field.label+" — zwiększ o "+nudge}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-white/20 text-sm font-bold text-white hover:border-rpm-400 hover:bg-rpm-500/15 disabled:opacity-30">+</button>
        <span className="w-5 text-[10px] text-zinc-500">{field.unit}</span>
      </div>
    </div>
    <input id={id} type="range" min={min} max={max} step={nudge} value={Math.max(min,Math.min(max,value))}
      onChange={event=>apply(Number(event.target.value))}
      className="mt-1 block h-7 w-full cursor-pointer accent-rpm-500 touch-pan-x"
    />
  </div>;
}

export default function ItbWorkspace({customerId}:{customerId:string}){
  const storageKey=STORAGE_KEY+":"+customerId;
  const [history,dispatch]=useReducer(historyReducer,DEFAULT_ITB,initialHistory);
  const params=history.present;
  const setParams=useCallback((value:ItbParams|((prev:ItbParams)=>ItbParams),group?:string)=>dispatch({type:"change",value,group,at:Date.now()}),[]);
  const [ready,setReady]=useState(false);
  const [model,setModel]=useState<{params:ItbParams;geometry:THREE.BufferGeometry}|null>(null);
  const geometry=model?.params===params?model.geometry:null;
  const [exportingFusion,setExportingFusion]=useState(false);
  const [notice,setNotice]=useState("");
  const [showDrawing,setShowDrawing]=useState(false);
  const [importedMode,setImportedMode]=useState(false);

  useEffect(()=>{
    try {
      const saved=localStorage.getItem(storageKey);
      if(saved) dispatch({type:"restore",value:normalizeItbParams(JSON.parse(saved))});
    } catch { /* Discard outdated project format. */ }
    setReady(true);
  },[storageKey]);
  useEffect(()=>{
    if(ready)try{localStorage.setItem(storageKey,serializeItbParams(params));}catch{setNotice("Nie można zapisać projektu lokalnie. Pobierz JSON jako kopię.");}
  },[params,ready,storageKey]);
  useEffect(()=>{const g=createItbGeometry(params);setModel({params,geometry:g});return ()=>g.dispose();},[params]);
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(importedMode)return;
      const el=e.target as HTMLElement|null;
      if(el?.closest("input,textarea,select,[contenteditable=true]")||!(e.ctrlKey||e.metaKey)||e.altKey)return;
      if(e.key.toLowerCase()==="z"){e.preventDefault();dispatch({type:e.shiftKey?"redo":"undo"});}
      else if(e.key.toLowerCase()==="y"){e.preventDefault();dispatch({type:"redo"});}
    };
    window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);
  },[importedMode]);

  const update=(key:NumericItbKey)=>(value:number)=>setParams(prev=>{
    if(prev[key]===value)return prev;
    const next={...prev,[key]:value};
    if(key==="lipRoll" && next.lipRecess>next.lipRoll) next.lipRecess=next.lipRoll;
    if(key==="lipRecess") next.lipRecess=Math.min(next.lipRecess,next.lipRoll);
    if(key==="bendStart"&&next.bendStart>next.bendEnd-10)next.bendEnd=Math.min(100,next.bendStart+10);
    if(key==="bendEnd"&&next.bendEnd<next.bendStart+10)next.bendStart=Math.max(0,next.bendEnd-10);
    if(key==="ribStart" && next.ribStart>next.ribEnd-10)next.ribEnd=Math.min(100,next.ribStart+10);
    if(key==="ribEnd" && next.ribEnd<next.ribStart+10)next.ribStart=Math.max(0,next.ribEnd-10);
    const minBell=next.diameter+2*next.wall+4;
    if(next.bell<minBell)next.bell=minBell;
    return withSafeMount(withSafeBend(next));
  },key);
  const stem=itbFileStem(params);
  const curved=params.bendAngle>0;
  const bendInfo=bendDimensions(params);
  const safeExport=(fn:()=>void)=>{
    setNotice("");
    try{fn();}
    catch(error){setNotice(error instanceof Error?error.message:String(error));}
  };
  const exportPdf=()=>safeExport(()=>{
    if(!geometry)throw new Error("Geometria 3D nie jest gotowa.");
    saveBlob(createTechnicalPdf(geometry,params),stem+"_dokumentacja.pdf");
  });
  const makeStl=()=>{
    if(!geometry)throw new Error("Geometria 3D nie jest gotowa.");
    assertValidMesh(geometry);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial());
    // Like the 3MF export, place the bottom of the trumpet at Z=0.
    const position=geometry.getAttribute("position");
    let minZ=Infinity;
    for(let i=0;i<position.count;i++) minZ=Math.min(minZ,position.getZ(i));
    mesh.position.z=-minZ;
    mesh.updateMatrixWorld(true);
    try{
      const data=new STLExporter().parse(mesh,{binary:true});
      return new Blob([data as BlobPart],{type:"model/stl"});
    }finally{
      mesh.material.dispose();
    }
  };
  const exportStl=()=>safeExport(()=>saveBlob(makeStl(),stem+".stl"));
  const export3mf=()=>safeExport(()=>{
    if(!geometry)throw new Error("Geometria 3D nie jest gotowa.");
    assertValidMesh(geometry);
    saveBlob(export3MF(geometry),stem+".3mf");
  });
  const exportFusion=async(mode:"cad"|"test"="cad")=>{
    if(exportingFusion)return;
    setNotice("");
    setExportingFusion(true);
    try{
      if(!geometry)throw new Error("Geometria 3D nie jest gotowa.");
    assertValidMesh(geometry);
      const archive=await exportFusionPackage(params,mode==="test"?"body-only":"full");
      saveBlob(archive,stem+(mode==="test"?"_FUSION_TEST_KORPUS.zip":"_Fusion.zip"));
      setNotice(mode==="test"
          ? "Pobrano diagnostyczny model Fusion: sam korpus i warga, bez prowadnic. Ten test służy sprawdzeniu szybkości importu. Postęp znajdziesz w RPM_ITB_Import_progress.txt."
          : params.mountType>0||hasPartialBend(params)?"Paczka Fusion pobrana: gięcie odcinkowe lub mocowanie w referencyjnym STL (siatka, nie STEP).":curved?"Paczka Fusion pobrana: wygięty CAD Loft/Cut + referencyjny STL. Otwórz README_BEND.txt.":"Paczka Fusion pobrana. Zawiera skrypt CAD, ustawienia projektu oraz instrukcję importu.");
    }catch(error){
      setNotice(error instanceof Error?error.message:String(error));
    }finally{
      setExportingFusion(false);
    }
  };
  const saveProject=()=>safeExport(()=>{
    saveBlob(new Blob([serializeItbParams(params)],{type:"application/json"}),"rpm-itb-project.json");
  });
  const loadProject=async(file:File)=>{
    try{
      if(file.size>500_000)throw new Error("Plik projektu jest zbyt duży.");
      setParams(normalizeItbParams(JSON.parse(await file.text())));
      setNotice("Projekt został wczytany.");
    }catch(error){
      setNotice("Nie udało się wczytać projektu: "+(error instanceof Error?error.message:String(error)));
    }
  };
  const controls=(group:"shape"|"profile"|"lip"|"ribs"|"bend")=>ITB_FIELDS.filter(field=>field.group===group).map(field=>
    <Slider key={field.key} field={field} value={params[field.key]} onChange={update(field.key)}
      minOverride={field.key==="bell"?params.diameter+2*params.wall+4:undefined}
      maxOverride={field.key==="lipRecess"?params.lipRoll:field.key==="bendAngle"?maxBendAngle(params):undefined}/>
  );

  if(importedMode)return <ImportedModelWorkspace onClose={()=>setImportedMode(false)}/>;
  return <main className="bg-[#090a0d] text-white xl:flex xl:min-h-[760px] xl:h-[calc(100dvh-120px)] xl:flex-col xl:overflow-hidden">
    <header className="rpm-header flex min-h-[62px] flex-wrap items-center justify-between gap-3 border-b border-white/10 px-3 py-2 lg:px-5">
      <div className="flex items-center gap-3">
        <h1 className="m-0 text-lg font-bold tracking-tight">ITB Designer</h1>
        <span className="hidden border-l border-white/20 pl-3 text-[11px] tracking-widest text-zinc-400 sm:block">ITB DESIGNER · CAD V2</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={()=>setImportedMode(true)} className="rounded-md border border-rpm-400 bg-rpm-500/15 px-3 py-2 text-xs font-bold text-rpm-200">Import 3MF / STL</button>
        <button title="Cofnij (Ctrl/⌘+Z)" aria-label="Cofnij" disabled={!history.past.length} onClick={()=>dispatch({type:"undo"})} className="rounded-md border border-white/25 px-3 py-2 text-xs font-bold disabled:opacity-30">↶</button>
        <button title="Ponów (Ctrl/⌘+Shift+Z)" aria-label="Ponów" disabled={!history.future.length} onClick={()=>dispatch({type:"redo"})} className="rounded-md border border-white/25 px-3 py-2 text-xs font-bold disabled:opacity-30">↷</button>
        <button onClick={()=>setShowDrawing(true)} disabled={!geometry} className="rounded-md border border-white/25 px-3 py-2 text-xs font-semibold hover:bg-white/10 disabled:opacity-40">Rysunek 2D</button>
        <button onClick={exportPdf} disabled={!geometry} className="rounded-md border border-white/25 px-3 py-2 text-xs font-semibold hover:bg-white/10 disabled:opacity-40">↓ PDF</button>
        <button onClick={exportStl} disabled={!geometry} className="rounded-md border border-white/25 px-3 py-2 text-xs font-semibold hover:bg-white/10 disabled:opacity-40">↓ STL</button>
        <button onClick={export3mf} disabled={!geometry} className="rounded-md border border-rpm-500/60 px-3 py-2 text-xs font-semibold text-rpm-300 hover:bg-rpm-500/10 disabled:opacity-40">↓ 3MF</button>
        <button onClick={()=>void exportFusion()} disabled={exportingFusion||!geometry}
          className="rounded-md bg-rpm-500 px-3 py-2 text-xs font-bold text-white hover:bg-rpm-400 disabled:opacity-40">
          {exportingFusion?"Pakowanie…":"↓ FUSION 360"}
        </button>
      </div>
    </header>

    {showDrawing && geometry && <div role="dialog" aria-modal="true" aria-label="Rysunek techniczny" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3" onClick={()=>setShowDrawing(false)}>
      <section className="max-h-[95dvh] w-full max-w-[1500px] overflow-auto rounded-xl border border-white/20 bg-[#17191e] p-3" onClick={e=>e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold">Rysunek techniczny · A3 · mm</h2><button className="rounded border border-white/25 px-3 py-2 text-xs" onClick={()=>setShowDrawing(false)}>Zamknij ✕</button></div>
        <TechnicalDrawing params={params} geometry={geometry}/>
        <div className="mt-3 flex flex-wrap gap-2"><button className="rounded bg-rpm-500 px-4 py-2 text-sm font-bold" onClick={exportPdf}>↓ PDF wektorowy A3</button><button className="rounded border border-white/25 px-4 py-2 text-sm font-bold" onClick={()=>safeExport(()=>saveBlob(new Blob([drawingSvg(params,geometry)],{type:"image/svg+xml"}),stem+"_rysunek.svg"))}>↓ SVG</button></div>
      </section>
    </div>}
    {notice && <div role="status" className="border-b border-rpm-500/30 bg-rpm-500/10 px-3 py-2 text-xs text-rpm-200">{notice}</div>}

    <div className="grid items-stretch gap-2 p-2 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(320px,360px)_minmax(0,1fr)_minmax(320px,360px)] xl:overflow-hidden 2xl:grid-cols-[minmax(345px,395px)_minmax(0,1fr)_minmax(345px,395px)]">
      <aside aria-label="Geometria, profil kielicha i warga"
        className="order-2 min-w-0 rounded-xl border border-white/10 bg-[#17191e] p-3 xl:order-1 xl:h-full xl:overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Geometria</h2>
          <span className="text-[10px] text-zinc-500">mm</span>
        </div>
        <div className="mt-1">{controls("shape")}</div>
        <div className="my-2 border-t border-white/10"/>
        <h2 className="text-sm font-bold">Wygięcie osi trąbki</h2>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button type="button" onClick={()=>update("bendAngle")(0)} className={"rounded-md border px-2 py-2 text-xs font-semibold "+(!curved?"border-rpm-400 bg-rpm-500/20 text-rpm-200":"border-white/20 text-zinc-300 hover:bg-white/10")}>Prosta</button>
          <button type="button" onClick={()=>update("bendAngle")(30)} className={"rounded-md border px-2 py-2 text-xs font-semibold "+(curved?"border-rpm-400 bg-rpm-500/20 text-rpm-200":"border-white/20 text-zinc-300 hover:bg-white/10")}>Wygięta · 30°</button>
        </div>
        <div className="mt-1">{controls("bend")}</div>
        <p className="mb-2 text-[10px] text-zinc-400">Przed i za zakresem gięcia pozostają odcinki proste. Skrócenie łuku może ograniczyć maksymalny kąt.</p>
        <div className="space-y-1 rounded-md border border-rpm-500/20 bg-rpm-500/5 p-2 text-[11px] text-zinc-300">
          <div className="flex justify-between gap-2"><span>Promień osi</span><strong className="text-rpm-200">{curved?bendInfo.radius.toFixed(1)+" mm":"—"}</strong></div>
          <div className="flex justify-between gap-2"><span>Przesunięcie środka wlotu</span><strong>{bendInfo.offset.toFixed(1)} mm</strong></div>
          <div className="flex justify-between gap-2"><span>Wysokość osi od podstawy</span><strong>{bendInfo.projection.toFixed(1)} mm</strong></div>
          <div className="flex justify-between gap-2"><span>Maks. kąt dla wymiarów</span><strong>{maxBendAngle(params)}°</strong></div>
        </div>
        <p className="mt-1 text-[10px] leading-snug text-zinc-400">Długość mierzona po osi. Kierunek: 0° = +X, 90° = +Y. Podstawa pozostaje płaska, wlot jest prostopadły do końca łuku. Kąt ograniczany automatycznie, aby zachować bezpieczny promień.</p>
        {curved && <p className="mt-2 text-[11px] text-amber-300">{hasPartialBend(params)?"Gięcie odcinkowe: Fusion importuje referencyjny STL, nie natywny STEP.":"Tryb wygięty: STL, 3MF, PDF, JSON i Fusion (Loft/Cut + referencyjny STL). Model CAD wygięcia jest eksperymentalny."}</p>}
        <div className="my-2 border-t border-white/10"/>
        <h2 className="text-sm font-bold">Wywinięta warga</h2>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button type="button" onClick={()=>update("lipRoll")(0)}
            className={params.lipRoll===0
              ? "rounded-md border border-rpm-400 bg-rpm-500/20 px-2 py-2 text-xs font-semibold text-rpm-200"
              : "rounded-md border border-white/20 px-2 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"}>
            Prosta
          </button>
          <button type="button" onClick={()=>setParams(prev=>prev.lipRoll>0?prev:withSafeBend({...prev,lipRoll:4,lipRecess:2.5,lipBlendLength:-15}))}
            className={params.lipRoll>0
              ? "rounded-md border border-rpm-400 bg-rpm-500/20 px-2 py-2 text-xs font-semibold text-rpm-200"
              : "rounded-md border border-white/20 px-2 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"}>
            Wywinięta
          </button>
        </div>
        <div className="mt-1">{controls("lip")}</div>
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          <button type="button" onClick={()=>setParams(prev=>withSafeBend({...prev,lipRoll:Math.max(4,prev.lipRoll),lipBlendLength:-15}))}
            className={params.lipBlendLength<0
              ? "rounded-md border border-cyan-400/55 bg-cyan-500/10 px-2 py-1.5 text-[11px] font-semibold text-cyan-200"
              : "rounded-md border border-white/15 px-2 py-1.5 text-[11px] text-zinc-400 hover:bg-white/10"}>
            ↶ Podwinięty −15
          </button>
          <button type="button" onClick={()=>setParams(prev=>withSafeBend({...prev,lipRoll:Math.max(4,prev.lipRoll),lipBlendLength:10}))}
            className={params.lipBlendLength>=0
              ? "rounded-md border border-rpm-400/50 bg-rpm-500/10 px-2 py-1.5 text-[11px] font-semibold text-rpm-200"
              : "rounded-md border border-white/15 px-2 py-1.5 text-[11px] text-zinc-400 hover:bg-white/10"}>
            Łagodny +10
          </button>
        </div>
        <p className="mt-1 text-[10px] text-zinc-500">
          Minus = podwinięcie pod wargę · Plus = rozciągnięte przejście
        </p>
        <div className="mt-2 space-y-1 rounded-md border border-rpm-500/20 bg-rpm-500/5 px-3 py-2 text-[11px] text-zinc-300">
          <div className="flex justify-between gap-2"><span>Ø zewnętrzna z wargą</span><strong className="text-rpm-200">{(2*outerWallRadius(params,1)).toFixed(2)} mm</strong></div>
          <div className="flex justify-between gap-2"><span>Ø wewnętrzna wlotu</span><strong className="text-cyan-200">{(2*innerLipRadius(params,1)).toFixed(2)} mm</strong></div>
          {params.lipRoll>0 && <div className="flex justify-between gap-2"><span>Wysunięcie rantu</span><strong className="text-rpm-200">{lipAxialDepth(params).toFixed(2)} mm</strong></div>}
        </div>
      </aside>

      <div className="contents xl:order-2 xl:flex xl:h-full xl:min-h-0 xl:min-w-0 xl:flex-col xl:gap-2">
        <section aria-label="Podgląd modelu 3D"
          className="sticky top-0 z-20 order-1 h-[clamp(245px,38dvh,370px)] min-h-[245px] max-h-[46dvh] min-w-0 self-start overflow-hidden rounded-xl border border-rpm-500/25 bg-[radial-gradient(ellipse_at_center,#292d35_0%,#090a0d_70%)] shadow-[0_12px_28px_rgba(0,0,0,.72)] xl:relative xl:top-auto xl:z-auto xl:h-auto xl:max-h-none xl:min-h-[300px] xl:flex-1 xl:self-stretch xl:border-white/10 xl:shadow-none">
          <div className="pointer-events-none absolute left-3 top-2 z-10 sm:top-3">
            <div className="text-[11px] font-bold tracking-wider text-rpm-400">MODEL 3D · LIVE</div>
            <div className="mt-1 hidden text-[10px] text-zinc-400 sm:block">Obrót · zoom · Dopasuj</div>
          </div>
          {geometry?<Scene geometry={geometry} params={params}/>:<div className="flex h-full items-center justify-center text-sm text-zinc-400">Przygotowywanie geometrii 3D…</div>}
        </section>
        <section aria-label="Profil osiowy 2D i gotowe krzywizny"
          className="order-3 grid min-w-0 gap-2 rounded-xl border border-white/10 bg-[#17191e] p-2 md:grid-cols-[minmax(0,1fr)_155px] xl:h-[226px] xl:flex-none">
          <div className="min-w-0 overflow-hidden">
            <ProfileEditor compact params={params} onChangeFlareStart={update("flareStart")} onChangeFlareCurve={update("flareCurve")}/>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="text-xs font-bold text-rpm-300">Krzywizna kielicha</h3>
            {curved && <p className="text-[10px] text-amber-300">Profil 2D rozwinięty wzdłuż osi; wygięcie widoczne w 3D.</p>}
            {([
              ["Łagodny",32,1.35],
              ["Standard",46,2.15],
              ["Późny",63,3.2],
            ] as const).map(([label,start,curve])=>
              <button key={label} type="button" onClick={()=>setParams(prev=>({...prev,flareStart:start,flareCurve:curve}))}
                className={params.flareStart===start && params.flareCurve===curve
                  ? "rounded-md border border-rpm-400 bg-rpm-500/20 px-2 py-1.5 text-[11px] font-semibold text-rpm-200"
                  : "rounded-md border border-white/20 px-2 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/10"}>
                {label}
              </button>
            )}
            <p className="mt-1 text-[10px] leading-snug text-zinc-500">Przesuń turkusową linię na przekroju, aby zmieniać kształt na żywo.</p>
          </div>
        </section>
      </div>

      <aside aria-label="Prowadnice i projekt"
        className="order-4 min-w-0 rounded-xl border border-white/10 bg-[#17191e] p-3 xl:order-3 xl:h-full xl:overflow-y-auto">
        {params.mountType>0 && <div className="mb-3 rounded border border-amber-400/30 bg-amber-400/5 p-2 text-xs text-amber-200">
          <p>Wczytany projekt zawiera wcześniejsze mocowanie. Zachowano je, aby nie zmieniać zapisanej geometrii. Nowe projekty są bez mocowania.</p>
          <button type="button" className="mt-2 w-full rounded border border-white/25 px-2 py-2 font-semibold text-white hover:bg-white/10" onClick={()=>update("mountType")(0)}>Usuń mocowanie z tego projektu</button>
        </div>}
        <h2 className="text-sm font-bold">Spiralne prowadnice</h2>
        <div className="mt-1">{controls("ribs")}</div>
        <div className="my-2 border-t border-white/10"/>
        <h2 className="mb-2 text-sm font-bold">Dokładność siatki</h2>
        <div className="grid grid-cols-3 gap-1">{MESH_PRESETS.map((preset,i)=><button key={i} onClick={()=>update("meshQuality")(i)} aria-pressed={params.meshQuality===i} className={"rounded border px-1 py-2 text-[11px] font-semibold "+(params.meshQuality===i?"border-rpm-400 bg-rpm-500/20 text-rpm-200":"border-white/20 text-zinc-300")}>{preset.label}</button>)}</div>
        <p className="mt-1 text-[10px] text-zinc-400">{geometry?(geometry.getIndex()!.count/3).toLocaleString("pl-PL"):"—"} trójkątów · podgląd i eksport STL/3MF</p>
        <button type="button" className="mt-2 w-full rounded-md border border-white/20 px-2 py-2 text-xs hover:bg-white/10" disabled={!geometry} onClick={()=>safeExport(()=>{if(!geometry)throw new Error("Geometria 3D nie jest gotowa.");const info=assertValidMesh(geometry);setNotice("Siatka poprawna topologicznie: "+info.triangles.toLocaleString("pl-PL")+" trójkątów. Nie sprawdzono samoprzecięć ani wytrzymałości.");})}>Sprawdź siatkę</button>
        <div className="my-2 border-t border-white/10"/>
        <h2 className="mb-2 text-sm font-bold">Projekt</h2>
        <ProjectLibrary customerId={customerId} params={params} onLoad={p=>{setParams(p);setNotice("Wczytano projekt z biblioteki.");}}/>
        <button type="button" className="mb-2 w-full rounded border border-white/20 py-2 text-xs" onClick={()=>safeExport(()=>{const raw=localStorage.getItem(STORAGE_KEY);if(!raw)throw Error("Brak starego projektu w tej przeglądarce.");if(window.confirm("Wczytać dawny projekt zapisany lokalnie w tej przeglądarce?")){setParams(normalizeItbParams(JSON.parse(raw)));setNotice("Wczytano kopię dawnego projektu.");}})}>Importuj dawny projekt</button>
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={saveProject} className="rounded-md border border-white/20 px-2 py-2 text-xs hover:bg-white/10">↓ Zapisz JSON</button>
          <label className="cursor-pointer rounded-md border border-white/20 px-2 py-2 text-center text-xs hover:bg-white/10">
            ↑ Wczytaj JSON
            <input className="sr-only" type="file" accept=".json,application/json"
              onChange={async e=>{const file=e.target.files?.[0];if(file)await loadProject(file);e.target.value="";}}/>
          </label>
        </div>
        <button onClick={()=>{setParams({...DEFAULT_ITB});setNotice("");}}
          className="mt-1.5 w-full rounded-md border border-white/10 px-2 py-1.5 text-[11px] text-zinc-400 hover:bg-white/10 hover:text-white">
          Przywróć ustawienia domyślne
        </button>
      </aside>
    </div>
  </main>;
}
