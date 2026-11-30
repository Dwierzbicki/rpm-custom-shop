"use client";
import {useEffect,useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,Plus,Trash2,ArrowUp,ArrowDown,RotateCcw} from "lucide-react";
import {DEFAULT_RUNNER,MAX_SEGMENTS,buildRunner,validRunner,normalizeRunner,standaloneRunnerPart,type RunnerProject,type Segment} from "./runner";
import {guideStl,guide3mf} from "./guide";
import BoundedField from "./bounded-field";
import {steelWallRange} from "./limits";
import type {GuideCamera} from "./guide-scene";
import styles from "./tube.module.css";
const Scene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
const storageKey="rpm-runner-builder-v1";
function save(data:Blob,name:string){const url=URL.createObjectURL(data);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function RunnerPanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState<RunnerProject>(DEFAULT_RUNNER),[selected,setSelected]=useState(1),[ready,setReady]=useState(false),[message,setMessage]=useState(""),[camera,setCamera]=useState<GuideCamera>("iso"),[revision,setRevision]=useState(0);
 useEffect(()=>{try{const raw=localStorage.getItem(storageKey);if(raw){const v=JSON.parse(raw);if(validRunner(v)){setP(v);setSelected(Math.min(1,v.segments.length-1));}}}catch{}setReady(true);},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem(storageKey,JSON.stringify(p));}catch{}},[p,ready]);
 const result=useMemo(()=>{try{return buildRunner(p);}catch{return null;}},[p]);
 const current=p.segments[selected];
 const label=(s:Segment)=>s.kind==="straight"?tr("Prosta rura","Straight tube"):tr("Kolanko","Elbow")+" "+s.kind+"°";
 const edit=(patch:Partial<Segment>)=>setP(old=>({...old,segments:old.segments.map((v,i)=>i===selected?{...v,...patch}:v)}));
 const add=(kind:Segment["kind"])=>{if(p.segments.length>=MAX_SEGMENTS)return;setSelected(p.segments.length);setP(old=>({...old,segments:[...old.segments,{kind,length:50,roll:0,radius:Math.min(300,Math.round(old.diameter*1.5*10)/10)}]}));};
 const move=(d:number)=>{const j=selected+d;if(!current||j<0||j>=p.segments.length)return;setP(old=>{const a=[...old.segments];[a[selected],a[j]]=[a[j],a[selected]];return {...old,segments:a};});setSelected(j);};
 const remove=()=>{setP(old=>({...old,segments:old.segments.filter((_,i)=>i!==selected)}));setSelected(Math.min(selected,p.segments.length-2));};
 const mm=(n:number)=>n.toFixed(2)+" mm";
 const exportPart=(format:"stl"|"3mf")=>{try{const m=standaloneRunnerPart(p,selected);save(new Blob([format==="stl"?guideStl(m):guide3mf(m)],{type:"model/"+format}),"RPM_runner_"+(selected+1)+"_OD"+p.diameter+"_"+current.kind+"."+format);}catch{setMessage(tr("Nie udało się wyeksportować elementu.","Part export failed."));}};
 return <div className={styles.layout}>
 <aside className={styles.panel}><h2>Runner Builder</h2><p className={styles.hint}>{tr("Buduj od flanszy w stronę kolektora. Elementy łączą się automatycznie końcem do końca.","Build from flange toward collector. Parts automatically join end to end.")}</p>
 <BoundedField label={tr("Średnica zewnętrzna","Tube OD")} value={p.diameter} min={15} max={150} step={.1} lang={lang} onCommit={diameter=>setP(v=>normalizeRunner({...v,diameter}))}/>
 <div className={styles.presets}>{[33.7,38,42.4,48.3,50.8,60.3,63.5,76.1].map(d=><button key={d} onClick={()=>setP(v=>normalizeRunner({...v,diameter:d}))}>Ø {d}</button>)}</div>
 <BoundedField label={tr("Grubość ścianki","Wall thickness")} value={p.wall} {...steelWallRange(p.diameter)} step={.1} lang={lang} onCommit={wall=>setP(v=>({...v,wall}))}/>
 <h3>{tr("Dodaj element","Add part")}</h3><div className={styles.segment}>{(["straight","45","90"] as const).map(k=><button key={k} disabled={p.segments.length>=MAX_SEGMENTS} onClick={()=>add(k)}><Plus size={13}/> {k==="straight"?tr("Prosta","Straight"):k+"°"}</button>)}</div>
 <h3>{tr("Kolejność od flanszy","Order from flange")} · {p.segments.length}/{MAX_SEGMENTS}</h3>
 <div className={styles.runnerList}>{p.segments.map((s,i)=><button key={i} aria-pressed={selected===i} onClick={()=>setSelected(i)}><span>{String(i+1).padStart(2,"0")} · {label(s)}</span><small>{s.kind==="straight"?mm(s.length):"CLR "+s.radius+" / "+s.roll+"°"}</small></button>)}</div>
 {current&&<><h3>{tr("Edycja elementu","Edit part")} {selected+1}</h3>
 {current.kind==="straight"?<BoundedField key={selected+":length"} label={tr("Długość prostej","Straight length")} value={current.length} min={5} max={500} step={.1} lang={lang} onCommit={length=>edit({length})}/>:<>
 <BoundedField key={selected+":radius"} label="CLR" value={current.radius} min={Math.ceil((p.diameter/2+1)*10)/10} max={300} step={.1} lang={lang} onCommit={radius=>edit({radius})}/>
 <div className={styles.segment}>{[1,1.5,2].map(n=><button key={n} onClick={()=>edit({radius:Math.round(p.diameter*n*10)/10})}>{n}D</button>)}</div>
 <BoundedField key={selected+":roll"} label={tr("Obrót wokół osi wejścia","Roll about inlet axis")} value={current.roll} min={-180} max={180} step={1} unit="°" lang={lang} onCommit={roll=>edit({roll})}/>
 <div className={styles.presets}>{[-90,-45,0,45,90,180].map(roll=><button key={roll} aria-pressed={current.roll===roll} onClick={()=>edit({roll})}>{roll}°</button>)}</div></>}
 <div className={styles.segment}><button aria-label={tr("Przesuń wcześniej","Move earlier")} disabled={selected===0} onClick={()=>move(-1)}><ArrowUp size={16}/></button><button aria-label={tr("Przesuń później","Move later")} disabled={selected===p.segments.length-1} onClick={()=>move(1)}><ArrowDown size={16}/></button><button aria-label={tr("Usuń element","Delete part")} onClick={remove}><Trash2 size={16}/></button></div></>}
 <button className={styles.secondary} onClick={()=>{setP(DEFAULT_RUNNER);setSelected(1);setMessage("");}}><RotateCcw size={15}/>{tr("Przywróć przykład","Restore example")}</button>
 <button className={styles.secondary} onClick={()=>{setP(v=>({...v,segments:[]}));setSelected(-1);}}>{tr("Nowy pusty runner","New empty runner")}</button></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Składanie runnera 3D","3D runner assembly")}</h2><small>3D / HQ</small></div>
 {result&&result.segments.length>0?<div className={styles.guideViewport}><Scene data={result.segments[0].mesh} assembly={result.segments.map(s=>s.mesh)} colors={result.segments.map((_,i)=>i===selected?"#e72d4b":"#aab5c2")} camera={camera} cameraRevision={revision}/></div>:<div className={styles.error}>{result?tr("Dodaj pierwszy element.","Add the first part."):tr("Nieprawidłowe parametry.","Invalid parameters.")}</div>}
 <div className={styles.segment}>{(["iso","side","outlet","top"] as GuideCamera[]).map((v,i)=><button key={v} aria-pressed={camera===v} onClick={()=>{setCamera(v);setRevision(n=>n+1);}}>{[tr("Perspektywa","Isometric"),tr("Przód","Front"),tr("Od końca","End view"),tr("Bok","Side")][i]}</button>)}</div>
 <p className={styles.hint}>{tr("Czerwony element to aktualnie edytowany odcinek. Zmiana obrotu kolanka zmienia kierunek wszystkich kolejnych części. Model nominalny bez szczeliny spawalniczej.","Red highlights the edited part. Changing elbow roll changes every downstream part. Nominal model without weld gap.")}</p>
 {result&&result.possibleContacts.length>0&&<p role="alert" className={styles.warning}>{tr("Możliwa kolizja nieprzyległych części","Possible non-adjacent part interference")}: {result.possibleContacts.map(([a,b])=>a+"–"+b).join(", ")}. {tr("Wstępny test osi, nie pełna kontrola brył.","Preliminary centreline screening, not solid collision detection.")}</p>}
 {result&&<div className={styles.metrics}><div><small>{tr("Położenie końca względem początku X/Y/Z","Endpoint relative to start X/Y/Z")}</small><strong>{result.end.p.map(v=>v.toFixed(1)).join(" / ")} mm</strong></div><div><small>{tr("Wektor kierunku końca X/Y/Z","End direction vector X/Y/Z")}</small><strong>{result.end.t.map(v=>v.toFixed(3)).join(" / ")}</strong></div></div>}
 </section><aside className={styles.panel}><h2>{tr("Materiał i długości","Material & lengths")}</h2>
 {result&&<><div className={styles.metrics}><div><small>{tr("Długość osiowa runnera","Runner centreline length")}</small><strong>{mm(result.length)}</strong></div><div><small>{tr("Prosta rura łącznie","Total straight stock")}</small><strong>{mm(result.straight)}</strong></div><div><small>{tr("Odległość końców","End-to-end distance")}</small><strong>{mm(result.displacement)}</strong></div></div><h3>{tr("Lista materiału","Bill of materials")}</h3><div className={styles.runnerList}>{result.stock.map(v=><div key={v.kind+":"+v.radius} className={styles.stockRow}><span>{v.kind==="straight"?tr("Prosta rura","Straight tube"):tr("Kolanko","Elbow")+" "+v.kind+"° / CLR "+v.radius}</span><strong>{v.kind==="straight"?mm(v.length):v.quantity+" ×"}</strong></div>)}</div></>}
 <p className={styles.hint}>{tr("Długości nominalne, bez naddatku na cięcie. Brak modelu flanszy, turbo i komory silnika w V1.","Nominal lengths without cutting allowance. Flange, turbo and engine bay models are not in V1.")}</p>
 <button className={styles.primary} onClick={()=>save(new Blob([JSON.stringify({version:1,...p},null,2)],{type:"application/json"}),"RPM_runner.json")}><Download size={15}/>JSON</button>
 <label className={styles.field}><span>{tr("Wczytaj projekt JSON","Load project JSON")}</span><input type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;try{if(file.size>100000)throw Error();const v=JSON.parse(await file.text());if(v.version!==1||!validRunner(v))throw Error();setP({diameter:v.diameter,wall:v.wall,segments:v.segments});setSelected(v.segments.length?0:-1);setMessage(tr("Wczytano projekt.","Project loaded."));}catch{setMessage(tr("Nieprawidłowy plik projektu.","Invalid project file."));}}}/></label>
 {message&&<p role="status" className={styles.hint}>{message}</p>}
 <h3>{tr("Próbny wydruk elementu","Part mockup print")}</h3><p className={styles.hint}>{tr("Wybrany element nominalny, bez złączy zatrzaskowych. Ustaw orientację i podpory w slicerze.","Selected nominal part without snap connectors. Orient and support it in the slicer.")}</p>
 <button className={styles.secondary} disabled={!current||!result} onClick={()=>exportPart("3mf")}>3MF · {tr("wybrany element","selected part")}</button><button className={styles.secondary} disabled={!current||!result} onClick={()=>exportPart("stl")}>STL · {tr("wybrany element","selected part")}</button>
 <p className={styles.hint}>{tr("Projekt zapisywany lokalnie w tej przeglądarce.","Project saved locally in this browser.")}</p></aside></div>;
}
