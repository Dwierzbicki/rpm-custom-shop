"use client";
import {useEffect,useState} from "react";
import {normalizeItbParams,type ItbParams} from "../lib/itb-design";
const KEY="rpm-itb-library-v1";
type Saved={id:string;name:string;params:ItbParams;updated:string};
export default function ProjectLibrary({params,onLoad}:{params:ItbParams;onLoad:(p:ItbParams)=>void}){
 const [items,setItems]=useState<Saved[]>([]),[name,setName]=useState(""),[message,setMessage]=useState(""),[ready,setReady]=useState(false),[selected,setSelected]=useState("");
 useEffect(()=>{
  try{
   const raw=JSON.parse(localStorage.getItem(KEY)??"[]");
   if(!Array.isArray(raw))throw Error("invalid");
   const records:Saved[]=[];
   for(const v of raw.slice(0,100)){try{if(typeof v.id==="string"&&typeof v.name==="string"&&typeof v.updated==="string")records.push({...v,params:normalizeItbParams(v.params)});}catch{/* skip unreadable item */}}
   setItems(records);setReady(true);
  }catch{setMessage("Biblioteka niedostępna. Zachowaj kopie JSON.");}
 },[]);
 const persist=(next:Saved[])=>{try{localStorage.setItem(KEY,JSON.stringify(next));setItems(next);return true;}catch{setMessage("Nie udało się zapisać biblioteki.");return false;}};
 const save=()=>{
   const title=name.trim().slice(0,80);if(!title){setMessage("Podaj nazwę projektu.");return;}
   if(items.length>=100){setMessage("Limit 100 projektów. Usuń niepotrzebny zapis.");return;}
   const item:Saved={id:crypto.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2),name:title,params:{...params},updated:new Date().toISOString()};
   if(persist([item,...items])){setName("");setSelected(item.id);setMessage("Zapisano lokalnie.");}
 };
 const active=items.find(i=>i.id===selected);
 return <details className="mb-2 rounded-md border border-white/15 p-2" open={undefined}>
   <summary className="cursor-pointer text-xs font-semibold">Biblioteka projektów ({items.length})</summary>
   <div className="mt-2 space-y-2">
    <div className="flex gap-1"><input value={name} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="Nazwa projektu" aria-label="Nazwa projektu" className="min-w-0 flex-1 rounded border border-white/20 bg-[#090a0d] p-2 text-xs"/><button disabled={!ready} onClick={save} className="rounded bg-rpm-500 px-2 text-xs font-bold disabled:opacity-40">Zapisz</button></div>
    <select value={selected} onChange={e=>setSelected(e.target.value)} aria-label="Zapisane projekty" className="w-full rounded border border-white/20 bg-[#090a0d] p-2 text-xs"><option value="">Wybierz projekt</option>{items.map(i=><option key={i.id} value={i.id}>{i.name} · {i.params.diameter} × {i.params.length}</option>)}</select>
    <div className="grid grid-cols-3 gap-1">
     <button disabled={!active} onClick={()=>{if(active)onLoad(normalizeItbParams(active.params));}} className="rounded border border-white/20 py-2 text-xs disabled:opacity-30">Wczytaj</button>
     <button disabled={!active} onClick={()=>{if(active&&window.confirm("Nadpisać projekt „"+active.name+"”?")&&persist(items.map(i=>i.id===active.id?{...i,params:{...params},updated:new Date().toISOString()}:i)))setMessage("Zaktualizowano.");}} className="rounded border border-white/20 py-2 text-xs disabled:opacity-30">Nadpisz</button>
     <button disabled={!active} onClick={()=>{if(active&&window.confirm("Usunąć zapis „"+active.name+"”?")&&persist(items.filter(i=>i.id!==active.id))){setSelected("");setMessage("Usunięto zapis.");}}} className="rounded border border-white/20 py-2 text-xs disabled:opacity-30">Usuń</button>
    </div>
    <p className="text-[10px] text-zinc-400">Tylko ta przeglądarka. Kopia zapasowa: JSON.</p>{message&&<p role="status" className="text-xs text-rpm-200">{message}</p>}
   </div>
 </details>;
}
