"use client";
import {useMemo,useState} from "react";
import {Scissors,Download,RotateCcw} from "lucide-react";
import StandaloneStorefrontHeader from "../components/storefront/StandaloneStorefrontHeader";
import MotoLabNavigation from "../components/storefront/MotoLabNavigation";
import {useStorefrontLanguage} from "../components/storefront/hooks/useStorefrontLanguage";
import {DEFAULT_CUT,calculateCut,templateSvg,templatePdf,tileLayout,previewFaces,type CutParams} from "./model";
import styles from "./tube.module.css";
import BoundedField from "./bounded-field";
import {paperRange} from "./limits";
import GuidePanel from "./guide-panel";
import FabricationPanel from "./fabrication-panel";
import YPanel from "./y-panel";
import XPanel from "./x-panel";
import RunnerPanel from "./runner-panel";
function save(content:string,mime:string,name:string){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function TubeCutDesigner(){
 const {lang}=useStorefrontLanguage(),tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [tab,setTab]=useState<"guide"|"paper"|"elbow"|"pie"|"y"|"x"|"runner">("guide");
 const [p,setP]=useState<CutParams>({...DEFAULT_CUT}),[format,setFormat]=useState<"A4"|"A3">("A4"),[rotation,setRotation]=useState(35);
 const result=useMemo(()=>{try{return {cut:calculateCut(p),error:""};}catch(e){return {cut:null,error:e instanceof Error?e.message:"PARAMETERS"};}},[p]);
 const cut=result.cut,faces=useMemo(()=>cut?previewFaces(p,rotation):[],[p,rotation,cut]);
 const fields:{key:Exclude<keyof CutParams,"mode">;label:string;min:number;max:number;step:number;unit:string}[]=[
 {key:"main",label:tr("Średnica zewn. rury głównej","Main tube OD"),min:10,max:300,step:.1,unit:"mm"},
 {key:"branch",label:tr("Średnica zewn. rury docinanej","Branch tube OD"),min:10,max:300,step:.1,unit:"mm"},
 {key:"wall",label:tr("Grubość ścianki (podgląd)","Wall thickness (preview)"),min:.5,max:15,step:.1,unit:"mm"},
 {key:"angle",label:tr("Kąt osi / płaszczyzny cięcia","Axis / cut plane angle"),min:15,max:90,step:1,unit:"°"},
 {key:"offset",label:tr("Przesunięcie osi","Axis offset"),min:-150,max:150,step:.1,unit:"mm"},
 {key:"allowance",label:tr("Naddatek osiowy materiału","Axial material allowance"),min:0,max:10,step:.1,unit:"mm"}];
 const stem="RPM_TUBE_"+p.branch+"_"+p.angle+"deg";
 return <><StandaloneStorefrontHeader/><MotoLabNavigation active="tube"/><main className={styles.root}>
 <header className={styles.heading}><div><small>RPM CUSTOM / FABRICATION</small><h1>RPM Fabrication <em>Studio.</em></h1><p>{tr("Projektuj fizyczne wzorniki do druku 3D oraz szablony warsztatowe 1:1.","Design printable 3D marking jigs and full-scale fabrication templates.")}</p></div><span className={styles.tag}>MOTOLAB · WORKSHOP</span></header>
 <div className={styles.tabs}><button aria-pressed={tab==="guide"} onClick={()=>setTab("guide")}>{tr("Tube Cut / Szyszki","Tube Cut / Merge")}</button><button aria-pressed={tab==="elbow"} onClick={()=>setTab("elbow")}>Elbow Cut</button><button aria-pressed={tab==="pie"} onClick={()=>setTab("pie")}>Pie Cut</button><button aria-pressed={tab==="y"} onClick={()=>setTab("y")}>Y-Pipe</button><button aria-pressed={tab==="x"} onClick={()=>setTab("x")}>X-Pipe</button><button aria-pressed={tab==="runner"} onClick={()=>setTab("runner")}>Runner Builder</button><button aria-pressed={tab==="paper"} onClick={()=>setTab("paper")}>{tr("Szablony papierowe 1:1","Paper templates 1:1")}</button></div>
 <div hidden={tab!=="guide"}><GuidePanel lang={lang}/></div>{tab==="elbow"&&<FabricationPanel key="elbow" lang={lang} mode="elbow"/>}{tab==="pie"&&<FabricationPanel key="pie" lang={lang} mode="pie"/>}{tab==="y"&&<YPanel lang={lang}/>} {tab==="x"&&<XPanel lang={lang}/>} {tab==="runner"&&<RunnerPanel lang={lang}/>}<div hidden={tab!=="paper"}>
 <div className={styles.layout}><aside className={styles.panel}><h2>{tr("Parametry cięcia","Cut parameters")}</h2><div className={styles.segment}>{(["saddle","miter"] as const).map(mode=><button type="button" key={mode} aria-pressed={p.mode===mode} onClick={()=>setP(v=>({...v,mode,main:mode==="saddle"?Math.max(v.main,v.branch):v.main,offset:0}))}>{mode==="saddle"?tr("Siodełko","Fishmouth"):tr("Cięcie skośne","Miter")}</button>)}</div>
 {fields.filter(f=>p.mode==="saddle"||!["main","offset"].includes(f.key)).map(f=><BoundedField key={f.key} label={f.label} value={p[f.key]} {...paperRange(p,f.key,f)} step={f.step} unit={f.unit} lang={lang} onCommit={n=>setP(v=>({...v,[f.key]:n}))}/>)}
 <div className={styles.presets}>{[38,42.4,48.3,60.3,76.1].map(d=><button key={d} disabled={d>paperRange(p,"branch",{min:10,max:300}).max||d<paperRange(p,"branch",{min:10,max:300}).min} onClick={()=>setP(v=>({...v,branch:d}))}>Ø {d}</button>)}</div><button className={styles.secondary} onClick={()=>setP({...DEFAULT_CUT})}><RotateCcw size={15}/> {tr("Przywróć domyślne","Reset defaults")}</button>
 <p className={styles.hint}>{tr("90° = połączenie prostopadłe / cięcie proste. Naddatek przesuwa linię cięcia osiowo względem górnej krawędzi szablonu; nie jest kompensacją rzazu.","90° = perpendicular joint / square cut. Allowance shifts the cut line axially relative to the top of the template; it is not kerf compensation.")}</p></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Podgląd połączenia","Joint preview")}</h2><small>3D / LIVE</small></div>
 {cut?<svg className={styles.preview} viewBox="0 0 500 300" role="img" aria-label={tr("Obrotowy podgląd połączenia","Rotatable joint preview")}><defs><pattern id="tubegrid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#353941" strokeWidth=".5"/></pattern></defs><rect width="500" height="300" fill="url(#tubegrid)"/>{faces.map((f,i)=><polygon key={i} points={f.points} fill={f.color} stroke={f.color} strokeWidth=".45"/>)}</svg>:<div className={styles.error} role="alert">{result.error==="INTERSECTION"?tr("Brak pełnego przecięcia: średnica rury docinanej + dwukrotność bezwzględnego przesunięcia musi być ≤ średnicy głównej.","No full intersection: branch OD + twice the absolute offset must be ≤ main OD."):tr("Sprawdź zakresy parametrów i grubość ścianki.","Check parameter ranges and wall thickness.")}</div>}
 <label className={styles.rotate}>{tr("Obrót widoku","View rotation")} <input type="range" min={-180} max={180} value={rotation} onChange={e=>setRotation(Number(e.target.value))}/><span>{rotation}°</span></label>
 <div className={styles.panelTitle}><h2>{tr("Rozwinięcie szablonu","Unwrapped template")}</h2><small>2D / mm</small></div>
 {cut&&<div className={styles.template}><svg viewBox={`-5 -5 ${cut.perimeter+20} ${cut.height+10}`} role="img" aria-label={tr("Rozwinięta linia cięcia","Unwrapped cutting line")}><rect width={cut.perimeter+10} height={cut.height} fill="#fff" stroke="#9ca3af" strokeWidth=".25"/><path d={"M"+cut.points.map(v=>v.x+","+v.y).join(" L")+" L"+cut.perimeter+","+cut.height+" L0,"+cut.height+" Z"} fill="#f1274820"/><polyline points={cut.points.map(v=>v.x+","+v.y).join(" ")} fill="none" stroke="#b91c3c" strokeWidth=".4"/><path d={`M${cut.perimeter} 0V${cut.height}`} stroke="#64748b" strokeWidth=".3" strokeDasharray="2 1"/></svg></div>}
 </section><aside className={styles.panel}><h2>{tr("Dokumentacja i eksport","Documentation & export")}</h2>
 <div className={styles.metrics}>{[[tr("Obwód rury","Circumference"),cut?.perimeter],[tr("Głębokość cięcia","Cut depth"),cut?.depth],[tr("Wysokość szablonu","Template height"),cut?.height]].map(([label,v])=><div key={String(label)}><small>{label}</small><strong>{typeof v==="number"?v.toFixed(2)+" mm":"—"}</strong></div>)}</div>
 <div className={styles.segment}>{(["A4","A3"] as const).map(v=><button key={v} aria-pressed={format===v} onClick={()=>setFormat(v)}>{v}</button>)}</div>
 <p className={styles.hint}>{cut?tileLayout(p,format).pages+" "+tr("arkusz(e) · zakładka 10 mm","sheet(s) · 10 mm overlap"):"—"}</p>
 <button disabled={!cut} className={styles.primary} onClick={()=>save(templatePdf(p,format),"application/pdf",stem+".pdf")}><Download size={18}/> PDF 1:1</button>
 <button disabled={!cut} className={styles.secondary} onClick={()=>save(templateSvg(p),"image/svg+xml",stem+".svg")}><Download size={16}/> SVG 1:1</button>
 <button disabled={!cut} className={styles.secondary} onClick={()=>save(JSON.stringify(p,null,2),"application/json",stem+".json")}><Download size={16}/> JSON</button>
 <h3>{tr("Jak użyć?","How to use?")}</h3><ol className={styles.steps}><li>{tr("Drukuj w skali 100%, bez dopasowania.","Print at 100%, no fit to page.")}</li><li>{tr("Zmierz odcinek kontrolny 50 mm na PDF.","Measure the 50 mm PDF calibration line.")}</li><li>{tr("Sklej arkusze z zakładką 10 mm i owiń rurę.","Join pages with 10 mm overlap and wrap the tube.")}</li><li>{tr("Odrysuj linię, wytnij i sprawdź pasowanie.","Trace, cut and check fit.")}</li></ol><p className={styles.hint}>{tr("Szablon dotyczy powierzchni zewnętrznej. Uwzględnij rzaz, ukosowanie i szczelinę spawalniczą ręcznie. Podgląd poglądowy, nie CAD.","Template follows the outer surface. Account for kerf, bevel and weld gap manually. Preview is illustrative, not CAD.")}</p></aside></div></div>
 <footer className={styles.footer}><Scissors size={16}/> RPM CUSTOM · WORKSHOP TOOLS</footer></main></>;
}
