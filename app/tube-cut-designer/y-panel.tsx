"use client";
import {useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,RotateCcw} from "lucide-react";
import {guideStl,guide3mf} from "./guide";
import {Y_DEFAULT,yParts,yPreview,type YParams,type Surface} from "./fabrication";
import type {GuideCamera} from "./guide-scene";
import styles from "./tube.module.css";
import BoundedField from "./bounded-field";
import {yRange} from "./limits";
import YReducerPanel from "./y-reducer-panel";
import PrintFitInfo from "./print-fit-info";
import {workshopPrintMesh} from "./print-fit";
const Scene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
const download=(m:Surface,format:"stl"|"3mf",name:string)=>{m=workshopPrintMesh(m);const url=URL.createObjectURL(new Blob([format==="stl"?guideStl(m):guide3mf(m)],{type:"model/"+format}));const a=document.createElement("a");a.href=url;a.download=name+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function StandardYPanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState<YParams>({...Y_DEFAULT}),[view,setView]=useState("assembly"),[camera,setCamera]=useState<GuideCamera>("iso"),[revision,setRevision]=useState(0);
 const parts=useMemo(()=>{try{return yParts(p);}catch{return null;}},[p]);
 const steel=useMemo(()=>{if(!parts||view==="branch"||view==="outlet")return undefined;try{return yPreview(p,view==="cut"?0:undefined);}catch{return undefined;}},[p,parts,view]);
 const fields:{key:keyof YParams;pl:string;en:string;min:number;max:number;step:number;unit:string}[]=[
 {key:"diameter",pl:"Wspólna średnica zewnętrzna",en:"Common outer diameter",min:15,max:150,step:.1,unit:"mm"},
 {key:"angle",pl:"Kąt odnogi względem osi wylotu",en:"Branch angle from outlet axis",min:15,max:75,step:1,unit:"°"},
 {key:"wall",pl:"Grubość stalowej rury",en:"Steel wall thickness",min:.5,max:8,step:.1,unit:"mm"},
 {key:"grip",pl:"Długość tulei ustalającej",en:"Locating sleeve length",min:8,max:40,step:1,unit:"mm"},
 {key:"clearance",pl:"Luz średnicowy",en:"Diametral clearance",min:0,max:2,step:.1,unit:"mm"},
 {key:"thickness",pl:"Grubość wzornika",en:"Jig thickness",min:1.5,max:8,step:.1,unit:"mm"}];
 const stem="RPM_Y_OD"+p.diameter+"_"+p.angle+"deg";
 return <div className={styles.layout}><aside className={styles.panel}><h2>Y-Pipe / 2-1</h2><p className={styles.hint}>{tr("Symetryczne połączenie trzech prostych rur o identycznej średnicy. Kąt między odnogami to dwukrotność kąta jednej odnogi.","Symmetric joint of three straight equal-OD tubes. Included branch angle is twice the single branch angle.")}</p>
 {fields.map(f=><BoundedField key={f.key} label={tr(f.pl,f.en)} value={p[f.key]} {...yRange(p,f.key,f)} step={f.step} unit={f.unit} lang={lang} onCommit={n=>setP(v=>({...v,[f.key]:n}))}/>)}
 <div className={styles.presets}>{[38,42.4,48.3,50.8,60.3,63.5,76.1].map(d=><button key={d} onClick={()=>setP(v=>({...v,diameter:d}))}>Ø {d}</button>)}</div>
 <button className={styles.secondary} onClick={()=>{setP({...Y_DEFAULT});setView("assembly");setCamera("iso");setRevision(n=>n+1);}}><RotateCcw size={15}/>{tr("Przywróć domyślne","Reset defaults")}</button></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Wzorniki i gotowe złożenie","Jigs and assembled joint")}</h2><small>3D / HQ</small></div>
 <div className={styles.segment}>{[["branch",tr("Wzornik odnogi","Branch jig")],["outlet",tr("Wzornik wylotu","Outlet jig")],["cut",tr("Docięta odnoga","Cut branch")],["assembly",tr("Złożony Y-pipe","Assembled Y-pipe")]].map(([v,label])=><button key={v} aria-pressed={view===v} onClick={()=>{setView(v);setCamera("iso");setRevision(n=>n+1);}}>{label}</button>)}</div>
 {parts?<div className={styles.guideViewport}><Scene data={view==="outlet"?parts.outlet:parts.branch} assembly={steel} camera={camera} cameraRevision={revision}/></div>:<div role="alert" className={styles.error}>{tr("Sprawdź zakresy parametrów i grubość ścianki.","Check parameter ranges and wall thickness.")}</div>}
 <div className={styles.segment}>{(["iso","side","outlet","top"] as GuideCamera[]).map((v,i)=><button key={v} aria-pressed={camera===v} onClick={()=>{setCamera(v);setRevision(n=>n+1);}}>{[tr("Perspektywa","Isometric"),tr("Bok","Side"),tr("Od wylotu","Outlet"),tr("Góra","Top")][i]}</button>)}</div>
 <p className={styles.hint}>{tr("Obie odnogi używają tego samego wzornika, obróconego odpowiednio na rurze. Wylot ma osobny wzornik. Nominalne płaszczyzny cięcia są wspólne dla sąsiednich rur. Podgląd bez spoin, rzazu i szczeliny technologicznej.","Both branches use the same jig, clocked appropriately on the tube. Outlet uses its own jig. Adjacent tubes share nominal cut planes. Preview excludes welds, kerf and fit-up gap.")}</p>
 </section><aside className={styles.panel}><h2>{tr("Wymiary i eksport","Dimensions & export")}</h2>
 {parts&&<><div className={styles.metrics}>{[[tr("Kąt między odnogami","Included branch angle"),parts.included,"°"],[tr("Wzornik odnogi – wysokość","Branch jig height"),parts.branch.height,"mm"],[tr("Wzornik wylotu – wysokość","Outlet jig height"),parts.outlet.height,"mm"]].map(([label,v,u])=><div key={String(label)}><small>{label}</small><strong>{Number(v).toFixed(2)} {u}</strong></div>)}</div>
 {([["branch",parts.branch],["outlet",parts.outlet]] as const).map(([name,m])=><div key={name}><h3>{name==="branch"?tr("Odnoga × 2","Branch × 2"):tr("Wylot × 1","Outlet × 1")}</h3><p className={styles.hint}>{m.triangles.length.toLocaleString()} {tr("trójkątów","triangles")} · {(m.volume/1000).toFixed(2)} cm³</p><PrintFitInfo mesh={m} lang={lang}/><button className={styles.primary} onClick={()=>download(m,"3mf",stem+"_"+name)}><Download size={16}/>3MF</button><button className={styles.secondary} onClick={()=>download(m,"stl",stem+"_"+name)}>STL</button></div>)}</>}
 <p className={styles.hint}>{tr("Wzorniki służą wyłącznie do trasowania na zimno. Zdejmij przed cięciem i spawaniem. Sprawdź pasowanie na próbce. Kolanka oraz różne średnice nie są jeszcze obsługiwane.","Cold marking only. Remove before cutting and welding. Verify fit on scrap. Bent tubes and mixed diameters are not yet supported.")}</p></aside></div>;
}

export default function YPanel({lang}:{lang:"pl"|"en"}){
 const [mode,setMode]=useState<"standard"|"reducer">("standard");
 return <><div className={styles.segment}><button aria-pressed={mode==="standard"} onClick={()=>setMode("standard")}>{lang==="pl"?"Standard / równe średnice":"Standard / equal diameters"}</button><button aria-pressed={mode==="reducer"} onClick={()=>setMode("reducer")}>{lang==="pl"?"Merge Collector / różne średnice":"Merge collector / mixed diameters"}</button></div><div hidden={mode!=="standard"}><StandardYPanel lang={lang}/></div>{mode==="reducer"&&<YReducerPanel lang={lang}/>}</>;
}
