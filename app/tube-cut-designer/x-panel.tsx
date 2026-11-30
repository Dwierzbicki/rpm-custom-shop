"use client";
import {useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,RotateCcw} from "lucide-react";
import {guideStl,guide3mf} from "./guide";
import {X_DEFAULT,xParts,xPreview,type XParams,type Surface} from "./fabrication";
import {yRange} from "./limits";
import BoundedField from "./bounded-field";
import BendXPanel from "./bend-x-panel";
import type {GuideCamera} from "./guide-scene";
import styles from "./tube.module.css";
const Scene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
const download=(m:Surface,format:"stl"|"3mf",name:string)=>{const url=URL.createObjectURL(new Blob([format==="stl"?guideStl(m):guide3mf(m)],{type:"model/"+format}));const a=document.createElement("a");a.href=url;a.download=name+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function StraightXPanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState<XParams>({...X_DEFAULT}),[view,setView]=useState<"jig"|"cut"|"assembly">("assembly"),[camera,setCamera]=useState<GuideCamera>("iso"),[revision,setRevision]=useState(0);
 const parts=useMemo(()=>{try{return xParts(p);}catch{return null;}},[p]);
 const steel=useMemo(()=>{if(!parts||view==="jig")return undefined;try{return xPreview(p,view==="cut"?0:undefined);}catch{return undefined;}},[p,parts,view]);
 const fields:{key:keyof XParams;pl:string;en:string;min:number;max:number;step:number;unit:string}[]=[
 {key:"diameter",pl:"Wspólna średnica zewnętrzna",en:"Common outer diameter",min:15,max:150,step:.1,unit:"mm"},
 {key:"angle",pl:"Kąt przecięcia osi rur",en:"Included crossing angle",min:15,max:90,step:1,unit:"°"},
 {key:"wall",pl:"Grubość stalowej rury",en:"Steel wall thickness",min:.5,max:8,step:.1,unit:"mm"},
 {key:"grip",pl:"Długość tulei ustalającej",en:"Locating sleeve length",min:8,max:40,step:1,unit:"mm"},
 {key:"clearance",pl:"Luz średnicowy",en:"Diametral clearance",min:0,max:2,step:.1,unit:"mm"},
 {key:"thickness",pl:"Grubość wzornika",en:"Jig thickness",min:1.5,max:8,step:.1,unit:"mm"}];
 const stem="RPM_X_OD"+p.diameter+"_"+p.angle+"deg";
 return <div className={styles.layout}><aside className={styles.panel}><h2>X-Pipe / 4 × 1</h2><p className={styles.hint}>{tr("Cztery odcinki prostych rur o identycznej średnicy i grubości. Osie przecinają się w jednej płaszczyźnie. Wariant z czterech prostych odcinków.","Four straight tube sections with equal diameter and wall thickness. Coplanar intersecting axes. Four straight sections variant.")}</p>
 {fields.map(f=><BoundedField key={f.key} label={tr(f.pl,f.en)} value={p[f.key]} {...yRange(p,f.key,f)} step={f.step} unit={f.unit} lang={lang} onCommit={n=>setP(v=>({...v,[f.key]:n}))}/>)}
 <div className={styles.presets}>{[38,42.4,48.3,50.8,60.3,63.5,76.1,89].map(d=><button key={d} onClick={()=>setP(v=>({...v,diameter:d}))}>Ø {d}</button>)}</div>
 <div className={styles.presets}>{[20,30,40,45,60,90].map(angle=><button key={angle} onClick={()=>setP(v=>({...v,angle}))}>{angle}°</button>)}</div>
 <button className={styles.secondary} onClick={()=>{setP({...X_DEFAULT});setView("assembly");setCamera("iso");setRevision(n=>n+1);}}><RotateCcw size={15}/>{tr("Przywróć domyślne","Reset defaults")}</button></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Wzornik i geometria po cięciu","Jig and cut geometry")}</h2><small>3D / HQ · 0.25°</small></div>
 <div className={styles.segment}>{([["jig",tr("Wzornik","Jig")],["cut",tr("Rura po cięciu","Cut tube")],["assembly",tr("Złożony X-pipe","Assembled X-pipe")]] as const).map(([v,label])=><button key={v} aria-pressed={view===v} onClick={()=>{setView(v);setCamera("iso");setRevision(n=>n+1);}}>{label}</button>)}</div>
 {parts&&(view==="jig"||steel)?<div className={styles.guideViewport}><Scene data={parts.jig} assembly={steel} camera={camera} cameraRevision={revision}/></div>:<div role="alert" className={styles.error}>{tr("Sprawdź zakresy parametrów i grubość ścianki.","Check parameter ranges and wall thickness.")}</div>}
 <div className={styles.segment}>{(["iso","side","outlet","top"] as GuideCamera[]).map((v,i)=><button key={v} aria-pressed={camera===v} onClick={()=>{setCamera(v);setRevision(n=>n+1);}}>{[tr("Perspektywa","Isometric"),tr("Rzut w płaszczyźnie osi","Axis plane"),tr("Od wylotu","Outlet"),tr("Góra","Top")][i]}</button>)}</div>
 {parts&&<div className={styles.template}><svg viewBox={`-5 -5 ${Math.PI*p.diameter+10} ${parts.jig.height+10}`} role="img" aria-label={tr("Rozwinięcie profilu wzornika","Unwrapped jig profile")}><path d={"M0,"+parts.jig.height+" L"+parts.jig.profile.map((v,i)=>Math.PI*p.diameter*i/parts.jig.profile.length+","+(parts.jig.height-v)).join(" L")+" L"+Math.PI*p.diameter+","+(parts.jig.height-parts.jig.profile[0])+" L"+Math.PI*p.diameter+","+parts.jig.height+" Z"} fill="#f1274820" stroke="#a51c36" strokeWidth=".35"/></svg></div>}
 <p className={styles.hint}>{tr("Jeden wzornik dla czterech końców, ustawiany naprzemiennie obrotem o 180° wokół osi rury. Podgląd pokazuje oddzielne docięte elementy bez spoin, ukosowania i rzazu; nie jest to połączona bryła CAD.","One jig for all four ends, alternately clocked by 180° around the tube axis. Preview shows separate cut pieces without welds, bevel or kerf; not a Boolean-unioned CAD solid.")}</p></section>
 <aside className={styles.panel}><h2>{tr("Wymiary i druk 3D","Dimensions & 3D print")}</h2>
 {parts&&<><div className={styles.metrics}>{[[tr("Kąt ostry / rozwarty","Acute / obtuse angle"),parts.acute.toFixed(1)+" / "+parts.obtuse.toFixed(1),"°"],[tr("Głębokość profilu cięcia","Cut profile depth"),parts.depth.toFixed(2),"mm"],[tr("Wysokość wzornika","Jig height"),parts.jig.height.toFixed(2),"mm"],[tr("Średnica wewnętrzna","Inner diameter"),parts.jig.inner.toFixed(2),"mm"]].map(([label,v,u])=><div key={label}><small>{label}</small><strong>{v} {u}</strong></div>)}</div>
 <p className={styles.hint}>{parts.jig.triangles.length.toLocaleString()} {tr("trójkątów","triangles")} · {(parts.jig.volume/1000).toFixed(2)} cm³</p>
 {[parts.jig.width,parts.jig.depth,parts.jig.height].some(x=>x>256)&&<p className={styles.warning}>{tr("Wzornik przekracza gabaryt P1S. Nie zmieniaj skali modelu w slicerze.","Jig exceeds P1S envelope. Do not rescale in slicer.")}</p>}
 <button className={styles.primary} onClick={()=>download(parts.jig,"3mf",stem)}><Download size={16}/>3MF</button><button className={styles.secondary} onClick={()=>download(parts.jig,"stl",stem)}>STL</button></>}
 <h3>{tr("Zastosowanie","Workshop use")}</h3><p className={styles.hint}>{tr("Trasuj cztery końce na zimno. Zaznacz orientację profilu i zdejmij wzornik przed cięciem. Sprawdź wszystkie styki na próbce przed spawaniem.","Mark four ends on cold metal. Mark profile orientation and remove jig before cutting. Verify all seams on scrap before welding.")}</p></aside></div>;
}

export default function XPanel({lang}:{lang:"pl"|"en"}){const [mode,setMode]=useState<"bend"|"straight">("bend");return <><div className={styles.segment}><button aria-pressed={mode==="bend"} onClick={()=>setMode("bend")}>{lang==="pl"?"Dwa gotowe kolana":"Two mandrel bends"}</button><button aria-pressed={mode==="straight"} onClick={()=>setMode("straight")}>{lang==="pl"?"Cztery proste odcinki":"Four straight sections"}</button></div>{mode==="bend"?<BendXPanel lang={lang}/>:<StraightXPanel lang={lang}/>}</>;}
