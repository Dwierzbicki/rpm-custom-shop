"use client";
import {useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,RotateCcw} from "lucide-react";
import {DEFAULT_GUIDE,createGuide,guideStl,guide3mf,type GuideParams} from "./guide";
import styles from "./tube.module.css";
const GuideScene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
const download=(buffer:ArrayBuffer,type:string,name:string)=>{const url=URL.createObjectURL(new Blob([buffer],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
export default function GuidePanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState<GuideParams>({...DEFAULT_GUIDE});
 const result=useMemo(()=>{try{return {mesh:createGuide(p),error:""};}catch(e){return {mesh:null,error:e instanceof Error?e.message:"PARAMETERS"};}},[p]);
 const m=result.mesh;
 const fields:{key:Exclude<keyof GuideParams,"mode"|"count">;label:string;min:number;max:number;step:number;unit:string}[]=[
 {key:"diameter",label:tr("Średnica zewnętrzna runnera","Runner outer diameter"),min:15,max:150,step:.1,unit:"mm"},
 {key:"main",label:tr("Średnica rury głównej","Main tube OD"),min:10,max:300,step:.1,unit:"mm"},
 {key:"angle",label:p.mode==="merge"?tr("Kąt runnera do osi szyszki","Runner angle to collector axis"):tr("Kąt osi / płaszczyzny","Axis / plane angle"),min:p.mode==="merge"?5:15,max:p.mode==="merge"?45:90,step:1,unit:"°"},
 {key:"offset",label:tr("Przesunięcie osi","Axis offset"),min:-150,max:150,step:.1,unit:"mm"},
 {key:"clearance",label:tr("Luz średnicowy","Diametral clearance"),min:0,max:2,step:.1,unit:"mm"},
 {key:"thickness",label:tr("Grubość wzornika","Jig wall thickness"),min:1.5,max:8,step:.1,unit:"mm"},
 {key:"grip",label:tr("Minimalna długość tulei","Minimum sleeve length"),min:8,max:50,step:1,unit:"mm"}];
 const stem="RPM_"+p.mode+(p.mode==="merge"?"_"+p.count+"-1":"")+"_OD"+p.diameter+"_"+p.angle+"deg";
 return <div className={styles.layout}>
 <aside className={styles.panel}><h2>{tr("Wzornik do druku 3D","Printable marking jig")}</h2>
 <div className={styles.segment}>{(["merge","saddle","miter"] as const).map(mode=><button key={mode} aria-pressed={p.mode===mode} onClick={()=>setP(v=>({...v,mode,angle:mode==="merge"?15:90,offset:0}))}>{mode==="merge"?tr("Szyszka","Merge"):mode==="saddle"?tr("Siodełko","Fishmouth"):tr("Skośne","Miter")}</button>)}</div>
 {p.mode==="merge"&&<><small>{tr("Liczba runnerów","Runner count")}</small><div className={styles.segment}>{[2,3,4,5,6,8].map(count=><button key={count} aria-pressed={p.count===count} onClick={()=>setP(v=>({...v,count}))}>{count}-1</button>)}</div></>}
 {fields.filter(f=>p.mode==="saddle"||!["main","offset"].includes(f.key)).map(f=><label key={f.key} className={styles.field}><span>{f.label}</span><div><input type="number" aria-label={f.label} min={f.min} max={f.max} step={f.step} value={Number.isFinite(p[f.key])?p[f.key]:""} onChange={e=>setP(v=>({...v,[f.key]:e.target.value===""?NaN:Number(e.target.value)}))}/><small>{f.unit}</small></div></label>)}
 <div className={styles.presets}>{[33.7,38,42.4,44.5,48.3,50.8,60.3,63.5].map(d=><button key={d} onClick={()=>setP(v=>({...v,diameter:d}))}>Ø {d}</button>)}</div>
 <button className={styles.secondary} onClick={()=>setP({...DEFAULT_GUIDE})}><RotateCcw size={15}/>{tr("Przywróć domyślne","Reset defaults")}</button></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Rzeczywista geometria wzornika","Actual jig geometry")}</h2><small>3D / LIVE</small></div>
 {m?<div className={styles.guideViewport}><GuideScene data={m}/></div>:<div role="alert" className={styles.error}>{result.error==="INTERSECTION"?tr("Rura docinana z offsetem nie mieści się w pełnym przecięciu rury głównej.","Branch and offset exceed full intersection with main tube."):tr("Nieprawidłowe parametry wzornika.","Invalid jig parameters.")}</div>}
 <p className={styles.hint}>{tr("Obróć i przybliż model. Płaska podstawa jest ustawiona na Z=0, profil górnej krawędzi służy do trasowania.","Rotate and zoom. Flat base is at Z=0; the upper edge is the marking profile.")}</p>
 {m&&<div className={styles.template}><svg viewBox={`-5 -5 ${Math.PI*p.diameter+10} ${m.height+10}`} role="img" aria-label={tr("Rozwinięcie krawędzi wzornika","Unwrapped jig edge")}><path d={"M0,"+m.height+" L"+m.profile.map((v,i)=>Math.PI*p.diameter*i/360+","+(m.height-v)).join(" L")+" L"+Math.PI*p.diameter+","+(m.height-m.profile[0])+" L"+Math.PI*p.diameter+","+m.height+" Z"} fill="#f1274820" stroke="#a51c36" strokeWidth=".35"/></svg></div>}
 </section><aside className={styles.panel}><h2>{tr("Druk 3D / eksport","3D print / export")}</h2>
 <div className={styles.metrics}>{[[tr("Średnica wewnętrzna","Inner diameter"),m?.inner],[tr("Średnica zewnętrzna","Outer diameter"),m?.outer],[tr("Wysokość całkowita","Overall height"),m?.height]].map(([label,v])=><div key={String(label)}><small>{label}</small><strong>{typeof v==="number"?v.toFixed(2)+" mm":"—"}</strong></div>)}</div>
 {m&&<p className={styles.hint}>{tr("Objętość bryły","Solid volume")}: {(m.volume/1000).toFixed(1)} cm³ · 2880 {tr("trójkątów","triangles")}</p>}
 {m&&(m.outer>256||m.height>256)&&<p role="alert" className={styles.error}>{tr("Wzornik przekracza gabaryt 256 mm drukarki Bambu P1S w orientacji na podstawie.","Jig exceeds the Bambu P1S 256 mm envelope in base-down orientation.")}</p>}
 <button disabled={!m} className={styles.primary} onClick={()=>m&&download(guide3mf(m),"model/3mf",stem+".3mf")}><Download size={18}/>3MF</button>
 <button disabled={!m} className={styles.secondary} onClick={()=>m&&download(guideStl(m),"model/stl",stem+".stl")}><Download size={16}/>STL</button>
 <h3>{tr("Zastosowanie","Workshop use")}</h3><ol className={styles.steps}><li>{tr("Wydrukuj płaską podstawą do stołu; sprawdź warstwy w slicerze.","Print flat base down; check layers in slicer.")}</li><li>{tr("Sprawdź luz na rzeczywistej rurze. Zaznacz położenie obrotowe i osiowe.","Check clearance on the real tube. Mark rotational and axial position.")}</li><li>{tr("Trasuj przy wewnętrznej krawędzi wzornika. Zdejmij go przed cięciem lub spawaniem.","Trace at the inner edge. Remove before cutting or welding.")}</li></ol>
 <p className={styles.hint}>{p.mode==="merge"?tr("Symetryczna szyszka: wzornik pokazuje obwiednię dwóch płaszczyzn podziału, nie gotową geometrię wylotu. Końcowy kształt i pasowanie sprawdź na próbce.","Symmetric merge: guide traces the envelope of two dividing planes, not a finished outlet. Verify final shape and fit on scrap."):tr("Profil nominalny zewnętrznej powierzchni rury. Bez kompensacji rzazu, ukosu lub szczeliny spawalniczej.","Nominal outer-surface profile. No kerf, bevel or weld-gap compensation.")}</p></aside></div>;
}
