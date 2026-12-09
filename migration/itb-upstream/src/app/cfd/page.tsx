"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import RpmBrand from "../../components/RpmBrand";

export type CfdPoint={x:number;y:number;z:number;speed:number};
export type CfdTrack={id:string;points:CfdPoint[]};
const Viewer=dynamic(()=>import("./viewer"),{ssr:false,loading:()=> <div className="p-8 text-zinc-400">Ładowanie podglądu 3D…</div>});

function parseCsv(raw:string):CfdTrack[]{
  const lines=raw.trim().split(/\r?\n/);
  if(lines.length<3)throw Error("Plik CSV nie zawiera wystarczającej liczby punktów.");
  const header=lines.shift()!.split(",").map(v=>v.trim().replace(/^"|"$/g,"").toLowerCase());
  const find=(names:string[])=>header.findIndex(h=>names.includes(h));
  const ix=find(["x","points:0","points_0"]),iy=find(["y","points:1","points_1"]),iz=find(["z","points:2","points_2"]);
  const iv=find(["speed","velocity magnitude","velocity_magnitude","u_magnitude","velocity"]);
  const it=find(["track","track_id","seed","seed_id","integrationtime","particleid","particle_id"]);
  if([ix,iy,iz].some(v=>v<0)||it<0)throw Error("CSV musi zawierać kolumny x,y,z i track_id (lub particle_id). Opcjonalnie speed.");
  const tracks=new Map<string,CfdPoint[]>();
  for(const line of lines){
    if(!line.trim())continue;
    const v=line.split(",").map(x=>x.trim().replace(/^"|"$/g,""));
    const p={x:Number(v[ix]),y:Number(v[iy]),z:Number(v[iz]),speed:iv<0?0:Number(v[iv])};
    if(![p.x,p.y,p.z,p.speed].every(Number.isFinite))continue;
    const id=v[it];if(!id)continue;
    if(!tracks.has(id))tracks.set(id,[]);
    tracks.get(id)!.push(p);
  }
  const result=Array.from(tracks,([id,points])=>({id,points})).filter(t=>t.points.length>=2);
  if(!result.length)throw Error("Nie znaleziono ścieżek z co najmniej dwoma punktami.");
  return result.slice(0,250);
}
export default function CfdPage(){
  const [tracks,setTracks]=useState<CfdTrack[]>([]);
  const [error,setError]=useState("");
  const [playing,setPlaying]=useState(true);
  const [rate,setRate]=useState(1);
  const [opacity,setOpacity]=useState(.24);
  const [showModel,setShowModel]=useState(true);
  const count=useMemo(()=>tracks.reduce((s,t)=>s+t.points.length,0),[tracks]);
  return <main className="min-h-screen bg-[#090a0d] px-3 py-5 text-white md:px-8">
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><a href={(process.env.NEXT_PUBLIC_ITB_BASE_PATH ?? "") + "/"} className="text-xs text-rpm-300 hover:underline">← ITB Designer</a><div className="mt-2 flex flex-wrap items-center gap-3"><RpmBrand/><h1 className="border-l border-white/15 pl-3 text-lg font-black tracking-wide">CFD <span className="text-rpm-400">VIEWER</span></h1></div><p className="text-sm text-zinc-400">Wizualizacja ścieżek przepływu z rzeczywistych danych CFD</p></div>
        <label className="cursor-pointer rounded-lg bg-rpm-500 px-4 py-3 text-sm font-bold text-white hover:bg-rpm-400">Wczytaj ścieżki CSV<input className="sr-only" type="file" accept=".csv,text/csv" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>25_000_000)throw Error("CSV jest zbyt duży (limit 25 MB).");setTracks(parseCsv(await file.text()));setError("");}catch(err){setError(err instanceof Error?err.message:String(err));}e.target.value="";}}/></label>
      </div>
      {error&&<p role="alert" className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="h-[55dvh] min-h-[350px] overflow-hidden rounded-xl border border-white/15 bg-[#17191e] lg:h-[76dvh]">
          {tracks.length?<Viewer tracks={tracks} playing={playing} rate={rate} opacity={opacity} showModel={showModel}/>:<div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"><div className="text-5xl">🌬️</div><h2 className="text-lg font-bold">Czekam na dane przepływu</h2><p className="max-w-lg text-sm text-zinc-400">Wyeksportuj ścieżki Stream Tracer z ParaView jako CSV. To nie jest symulacja na żywo: odtwarzamy trajektorie z wcześniej policzonego pola prędkości.</p></div>}
        </section>
        <aside className="space-y-4 rounded-xl border border-white/15 bg-[#17191e] p-4">
          <h2 className="font-bold">Sterowanie animacją</h2>
          <button type="button" disabled={!tracks.length} onClick={()=>setPlaying(p=>!p)} className="w-full rounded-lg bg-rpm-500 px-4 py-3 font-bold text-white disabled:opacity-40">{playing?"⏸ Pauza":"▶ Odtwórz"}</button>
          <label className="block text-sm">Prędkość animacji: {rate.toFixed(1)}×<input type="range" min=".2" max="3" step=".2" value={rate} onChange={e=>setRate(Number(e.target.value))} className="mt-2 w-full accent-rpm-500"/></label>
          <label className="block text-sm">Widoczność ścieżek: {Math.round(opacity*100)}%<input type="range" min="0" max="1" step=".05" value={opacity} onChange={e=>setOpacity(Number(e.target.value))} className="mt-2 w-full accent-rpm-500"/></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showModel} onChange={e=>setShowModel(e.target.checked)} className="accent-rpm-500"/> Pokaż przezroczystą trąbkę ITB</label>
          <p className="text-xs text-amber-200">Rzeczywisty model CAD trąbki (GLB). Wstępne dopasowanie współrzędnych; wymaga weryfikacji względem oryginalnego układu SimScale.</p>
          <div className="border-t border-white/10 pt-3 text-sm text-zinc-300"><p>Ścieżki: <strong>{tracks.length}</strong></p><p>Punkty: <strong>{count.toLocaleString("pl-PL")}</strong></p></div>
          <div className="border-t border-white/10 pt-3 text-xs leading-relaxed text-zinc-400"><strong className="text-zinc-200">Format CSV:</strong> kolumny <code>x,y,z,track_id,speed</code>. Każdy wiersz to kolejny punkt tej samej ścieżki. Jednostki współrzędnych muszą być spójne. Importuj wyeksportowane strugi, nie pełny plik OpenFOAM 1 GB.</div>
          <p className="text-xs leading-relaxed text-amber-200">To odtwarzacz danych post-processingu, a nie solver CFD. Kolory odpowiadają wartościom prędkości z pliku, jeśli kolumna speed jest obecna.</p>
        </aside>
      </div>
    </div>
  </main>;
}
