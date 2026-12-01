"use client";
import {useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,RotateCcw} from "lucide-react";
import {guideStl,guide3mf} from "./guide";
import {Y_REDUCER_DEFAULT,yReducerParts,yReducerPreview,yReducerMinLength,yReducerSvg,type YReducerParams,type Surface} from "./fabrication";
import type {GuideCamera} from "./guide-scene";
import BoundedField from "./bounded-field";
import styles from "./tube.module.css";
const Scene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
function save(data:BlobPart,name:string,type:string){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function YReducerPanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState<YReducerParams>({...Y_REDUCER_DEFAULT}),[view,setView]=useState("assembly"),[camera,setCamera]=useState<GuideCamera>("iso"),[revision,setRevision]=useState(0);
 const result=useMemo(()=>{try{return {parts:yReducerParts(p),error:""};}catch(e){return {parts:null,error:e instanceof Error?e.message:"PARAMETERS"};}},[p]);
 const parts=result.parts;
 const minLength=useMemo(()=>{try{return yReducerMinLength(p);}catch{return 15;}},[p]);
 const steel=useMemo(()=>{if(!parts||view==="jig"||view==="gauge")return undefined;try{return yReducerPreview(p,view==="assembly"?undefined:view as "branch"|"transition"|"outlet");}catch{return undefined;}},[p,parts,view]);
 const change=(patch:Partial<YReducerParams>)=>setP(old=>{
  const next={...old,...patch};
  next.outlet=Math.max(next.diameter,next.outlet);
  next.wall=Math.min(next.wall,Math.floor((next.diameter/2-.1)*10)/10);
  try{next.length=Math.max(next.length,yReducerMinLength(next));}catch{/* Validation shown in panel. */}
  return next;
 });
 const fields:{key:keyof YReducerParams;pl:string;en:string;min:number;max:number;step:number;unit:string}[]=[
  {key:"diameter",pl:"Średnica zewnętrzna odnogi ×2",en:"Branch outer diameter ×2",min:Math.max(15,Math.ceil((2*p.wall+.1)*10)/10),max:150,step:.1,unit:"mm"},
  {key:"outlet",pl:"Średnica zewnętrzna wylotu",en:"Outlet outer diameter",min:p.diameter,max:150,step:.1,unit:"mm"},
  {key:"angle",pl:"Kąt odnogi względem osi wylotu",en:"Branch angle from outlet axis",min:15,max:60,step:1,unit:"°"},
  {key:"wall",pl:"Grubość stali (wszystkie elementy)",en:"Steel wall (all pieces)",min:.5,max:Math.min(8,Math.floor((p.diameter/2-.1)*10)/10),step:.1,unit:"mm"},
  {key:"length",pl:"Długość przejścia owal–koło",en:"Oval-to-round transition length",min:minLength,max:250,step:.1,unit:"mm"},
  {key:"grip",pl:"Długość tulei ustalającej",en:"Locating sleeve length",min:8,max:40,step:1,unit:"mm"},
  {key:"clearance",pl:"Luz średnicowy",en:"Diametral clearance",min:0,max:2,step:.1,unit:"mm"},
  {key:"thickness",pl:"Grubość wzornika",en:"Jig thickness",min:1.5,max:8,step:.1,unit:"mm"}];
 const stem="RPM_Y_"+p.diameter+"x2_to_"+p.outlet+"_"+p.angle+"deg_L"+p.length;
 const exportMesh=(m:Surface,format:"stl"|"3mf",name:string)=>save(format==="stl"?guideStl(m):guide3mf(m),stem+"_"+name+"."+format,"model/"+format);
 const changeView=(v:string)=>{setView(v);setCamera("iso");setRevision(n=>n+1);};
 return <div className={styles.layout}>
 <aside className={styles.panel}><h2>Y-Pipe / Merge Reducer 2–1</h2>
 <p className={styles.hint}>{tr("Dwie jednakowe odnogi zbiegają się w owal, a osobne przejście z dwóch formowanych połówek łączy go z okrągłym wylotem. Nie jest to połączenie wyłącznie trzech prostych rur.","Two equal branches merge into an ellipse. Two formed sheet halves connect it to a round outlet; this is not a three-straight-tube-only joint.")}</p>
 <div className={styles.presets}>{[[38,50.8],[42.4,63.5],[50.8,76.1],[60.3,88.9]].map(([diameter,outlet])=><button key={diameter} onClick={()=>change({diameter,outlet})}>2×{diameter} → {outlet}</button>)}</div>
 {fields.map(f=><BoundedField key={f.key} label={tr(f.pl,f.en)} value={p[f.key]} min={f.min} max={f.max} step={f.step} unit={f.unit} lang={lang} onCommit={n=>change({[f.key]:n})}/>)}
 <p className={styles.hint}>{tr("Minimalna długość jest liczona automatycznie dla maksymalnego nachylenia tworzącej 30°. To konserwatywna reguła geometrii, nie certyfikat przepływu ani technologii formowania.","Minimum length is calculated automatically for a maximum 30° generator slope. This is a conservative geometric rule, not a flow or forming certification.")}</p>
 <button className={styles.secondary} onClick={()=>{setP({...Y_REDUCER_DEFAULT});changeView("assembly");}}><RotateCcw size={15}/>{tr("Przywróć domyślne","Reset defaults")}</button></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Wzorniki i gotowe złożenie","Jigs and assembly")}</h2><small>3D / HQ</small></div>
 <div className={styles.segment}>{[["jig",tr("Wzornik odnogi","Branch jig")],["gauge",tr("Sprawdzian owalu","Ellipse gauge")],["branch",tr("Docięta odnoga","Cut branch")],["transition",tr("Przejście","Transition")],["outlet",tr("Wylot","Outlet")],["assembly",tr("Złożony Y-pipe","Assembled Y-pipe")]].map(([v,label])=><button key={v} aria-pressed={view===v} onClick={()=>changeView(v)}>{label}</button>)}</div>
 {parts?<div className={styles.guideViewport}><Scene data={view==="gauge"?parts.gauge:parts.branch} assembly={steel} colors={view==="assembly"?["#aab5c2","#758393","#c58a53","#b9c3cf"]:undefined} camera={camera} cameraRevision={revision}/></div>:<div role="alert" className={styles.error}>{result.error==="PATTERN"?tr("Nie można rozwinąć przejścia bez nakładania. Zmień geometrię.","Transition cannot be unfolded without overlap. Change geometry."):tr("Geometria poza zakresem. Sprawdź średnice, ściankę i długość przejścia.","Geometry out of range. Check diameters, wall and transition length.")}</div>}
 <div className={styles.segment}>{(["iso","side","outlet","top"] as GuideCamera[]).map((v,i)=><button key={v} aria-pressed={camera===v} onClick={()=>{setCamera(v);setRevision(n=>n+1);}}>{[tr("Perspektywa","Isometric"),tr("Bok","Side"),tr("Od wylotu","Outlet"),tr("Góra","Top")][i]}</button>)}</div>
 <p className={styles.hint}>{tr("1. Dotnij obie odnogi tym samym wzornikiem. 2. Zespawaj symetryczny zbieg. 3. Wytnij i uformuj dwie połówki przejścia według rozwinięcia, kontrolując owal sprawdzianem. 4. Dopasuj okrągły króciec prostopadle do osi.","1. Mark and cut both branches using the same jig. 2. Weld the symmetric merge. 3. Cut and form both transition halves using the flat pattern and ellipse gauge. 4. Fit the square-cut circular outlet.")}</p></section>
 <aside className={styles.panel}><h2>{tr("Wymiary i eksport","Dimensions & export")}</h2>
 {parts&&<><div className={styles.metrics}>{[[tr("Kąt między odnogami","Included angle"),2*p.angle,"°"],[tr("Szerokość owalu","Ellipse width"),parts.ellipseWidth,"mm"],[tr("Wysokość owalu","Ellipse height"),parts.ellipseHeight,"mm"],[tr("Min. długość przejścia","Min. transition length"),parts.minLength,"mm"],[tr("Pole światła wylotu / suma odnóg","Outlet / combined branch bore area"),100*parts.areaRatio,"%"]].map(([label,v,u])=><div key={String(label)}><small>{label}</small><strong>{Number(v).toFixed(2)} {u}</strong></div>)}</div>
 {parts.areaRatio<.8&&<p className={styles.warning}>{tr("Wylot ma poniżej 80% sumy pól światła odnóg. Sprawdź wymagany przepływ; nie oznacza to błędu spasowania.","Outlet bore area is below 80% of combined branch bores. Check flow requirements; this is not a fit error.")}</p>}
 {([["branch",parts.branch],["gauge",parts.gauge]] as const).map(([name,m])=><div key={name}><h3>{name==="branch"?tr("Wzornik odnogi ×2 (ten sam)","Branch jig ×2 (same jig)"):tr("Sprawdzian owalu ×1","Ellipse gauge ×1")}</h3><p className={styles.hint}>{m.width.toFixed(1)} × {m.depth.toFixed(1)} × {m.height.toFixed(1)} mm</p>
 {[m.width,m.depth,m.height].some(x=>x>256)?<p className={styles.warning}>{tr("Wzornik przekracza pole P1S w pozycji roboczej. Wybierz mniejsze wymiary lub inną orientację w slicerze.","Jig exceeds P1S envelope in its working orientation. Reduce dimensions or check other slicer orientations.")}</p>:<p className={styles.hint}>{tr("Gabaryt mieści się w 256³ mm (bez brim).","Fits 256³ mm envelope (without brim).")}</p>}
 <button className={styles.primary} onClick={()=>exportMesh(m,"3mf",name)}><Download size={16}/>3MF</button><button className={styles.secondary} onClick={()=>exportMesh(m,"stl",name)}>STL</button></div>)}
 <h3>{tr("Rozwinięcie blachy ×2","Sheet pattern ×2")}</h3><p className={styles.hint}>{parts.pattern.width.toFixed(1)} × {parts.pattern.height.toFixed(1)} mm</p>
 <svg viewBox={`-2 -2 ${parts.pattern.width+4} ${parts.pattern.height+4}`} width="100%" aria-label={tr("Rozwinięcie jednej połówki","Flat pattern of one half")}><polygon points={parts.pattern.outline.map(v=>v.join(",")).join(" ")} fill="#e72d4b22" stroke="#e72d4b" strokeWidth=".4"/></svg>
 <button className={styles.primary} onClick={()=>save(yReducerSvg(p),stem+"_sheet_cut2.svg","image/svg+xml")}><Download size={16}/>SVG 1:1</button></>}
 <p className={styles.hint}>{tr("Rozwinięcie powierzchni środkowej jest nominalne. Nie uwzględnia rzazu, ukosu, szczeliny, sprężynowania ani naddatku spawalniczego. Sprawdź pasowanie na próbce, wzorniki zdejmij przed cięciem i spawaniem. Wylot jest cięty prostopadle — nie wymaga osobnego wzornika.","Nominal mid-surface pattern excludes kerf, bevel, weld gap, springback and weld allowance. Verify on scrap; remove jigs before cutting or welding. The round outlet is square-cut and needs no special jig.")}</p></aside></div>;
}
