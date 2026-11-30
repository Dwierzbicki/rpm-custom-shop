"use client";
import {useMemo,useState} from "react";
import dynamic from "next/dynamic";
import {Download,RotateCcw} from "lucide-react";
import {guideStl,guide3mf} from "./guide";
import {BEND_X_DEFAULT,bendXRange,updateBendX,bendXJig,bendXTube,mirrorBendX,bendXMetrics,type BendXParams} from "./bend-x";
import BoundedField from "./bounded-field";
import type {GuideCamera} from "./guide-scene";
import styles from "./tube.module.css";
const Scene=dynamic(()=>import("./guide-scene"),{ssr:false,loading:()=> <div className={styles.guideLoading}>3D…</div>});
export default function BendXPanel({lang}:{lang:"pl"|"en"}){
 const tr=(pl:string,en:string)=>lang==="en"?en:pl;
 const [p,setP]=useState({...BEND_X_DEFAULT}),[view,setView]=useState<"jig"|"fit"|"cut"|"assembly">("jig"),[camera,setCamera]=useState<GuideCamera>("iso"),[revision,setRevision]=useState(0);
 const parts=useMemo(()=>{try{return {jig:bendXJig(p),metrics:bendXMetrics(p)};}catch{return null;}},[p]);
 const steel=useMemo(()=>{if(!parts||view==="jig")return undefined;try{if(view==="fit")return [parts.jig,bendXTube(p,false,p.base+p.diameter/2+p.clearance/2)];const tube=bendXTube(p,true,0,view==="cut");return view==="assembly"?[tube,mirrorBendX(tube)]:[tube];}catch{return undefined;}},[p,parts,view]);
 const fields:{key:keyof BendXParams;pl:string;en:string;unit?:string}[]=[{key:"diameter",pl:"Średnica zewnętrzna rury",en:"Tube OD"},{key:"radius",pl:"Promień osi CLR",en:"Centreline radius CLR"},{key:"bend",pl:"Kąt gotowego kolana",en:"Stock bend angle",unit:"°"},{key:"wall",pl:"Grubość stalowej rury",en:"Steel wall thickness"},{key:"cut",pl:"Głębokość cięcia od zewnętrznego łuku",en:"Cut depth from extrados"},{key:"clearance",pl:"Luz średnicowy gniazda",en:"Diametral cradle clearance"},{key:"base",pl:"Grubość podstawy",en:"Base thickness"},{key:"margin",pl:"Margines gniazda",en:"Cradle margin"}];
 const change=(key:keyof BendXParams,value:number)=>setP(old=>updateBendX(old,key,value));
 const download=(format:"stl"|"3mf")=>{if(!parts)return;const url=URL.createObjectURL(new Blob([format==="stl"?guideStl(parts.jig):guide3mf(parts.jig)],{type:"model/"+format}));const a=document.createElement("a");a.href=url;a.download="RPM_X_BEND_OD"+p.diameter+"_CLR"+p.radius+"_"+p.bend+"deg_CUT"+p.cut+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const inRange=(key:keyof BendXParams,n:number)=>{const r=bendXRange(p,key);return n>=r.min-1e-8&&n<=r.max+1e-8;};
 return <div className={styles.layout}><aside className={styles.panel}><h2>X-Pipe / Mandrel Bend</h2><p className={styles.hint}>{tr("Dwa lustrzane kolana, docięte wspólną płaszczyzną. Wzornik to otwarte gniazdo dopasowane do łuku, z krawędzią traserską.","Two mirrored bends clipped at a common plane. The jig is an open curved cradle with a marking datum.")}</p>
 {fields.map(f=><BoundedField key={f.key} label={tr(f.pl,f.en)} value={p[f.key]} {...bendXRange(p,f.key)} step={.1} unit={f.unit??"mm"} lang={lang} onCommit={n=>change(f.key,n)}/>)}
 <div className={styles.presets}>{[42.4,48.3,50.8,60.3,63.5,76.1,89].map(d=><button key={d} disabled={!inRange("diameter",d)} onClick={()=>change("diameter",d)}>Ø {d}</button>)}</div>
 <div className={styles.segment}>{[1,1.5,2].map(n=><button key={n} disabled={!inRange("radius",p.diameter*n)} onClick={()=>change("radius",p.diameter*n)}>{n}D CLR</button>)}</div>
 <button className={styles.secondary} onClick={()=>{setP({...BEND_X_DEFAULT});setView("jig");setCamera("iso");setRevision(v=>v+1);}}><RotateCcw size={15}/>{tr("Przywróć domyślne","Reset defaults")}</button>
 <p className={styles.hint}>{tr("Głębokość jest automatycznie ograniczana, aby zachować otwór przepływu i nie przeciąć końców. Zmiana średnicy/CLR/kąta może zmienić głębokość. Zmierz rzeczywiste kolano.","Depth is constrained to preserve the opening and uncut ends. OD/CLR/angle changes may adjust depth. Measure the actual bend.")}</p></aside>
 <section className={styles.panel}><div className={styles.panelTitle}><h2>{tr("Przyrząd i gotowy X-pipe","Fixture and finished X-pipe")}</h2><small>3D / HQ</small></div>
 <div className={styles.segment}>{([["jig",tr("Wzornik","Jig")],["fit",tr("Kolano w gnieździe","Bend in cradle")],["cut",tr("Kolano po cięciu","Cut bend")],["assembly",tr("Złożony X-pipe","Assembled X-pipe")]] as const).map(([v,label])=><button key={v} aria-pressed={view===v} onClick={()=>{setView(v);setCamera("iso");setRevision(n=>n+1);}}>{label}</button>)}</div>
 {parts&&(view==="jig"||steel)?<div className={styles.guideViewport}><Scene data={parts.jig} assembly={steel} colors={view==="fit"?["#e72d4b","#aab5c2"]:undefined} camera={camera} cameraRevision={revision}/></div>:<div role="alert" className={styles.error}>{tr("Sprawdź zakresy parametrów.","Check parameter ranges.")}</div>}
 <div className={styles.segment}>{(["iso","side","outlet","top"] as GuideCamera[]).map((v,i)=><button key={v} aria-pressed={camera===v} onClick={()=>{setCamera(v);setRevision(n=>n+1);}}>{[tr("Perspektywa","Isometric"),tr("Rzut osi","Axis plane"),tr("Od dołu","Bottom"),tr("Góra","Top")][i]}</button>)}</div>
 <p className={styles.hint}>{tr("Czerwona bryła to drukowany przyrząd; stalowe kolanko jest poglądowym modelem nominalnym. Płaszczyzna x=0 wyznacza cięcie obu kolan. Wydruk obejmuje tylko gniazdo, nie stalowe części.","Red part is the printable fixture; steel is nominal geometry. Plane x=0 defines both cuts. Export contains only the cradle, not steel parts.")}</p></section>
 <aside className={styles.panel}><h2>{tr("Wymiary i druk 3D","Dimensions & 3D print")}</h2>
 {parts&&<><div className={styles.metrics}>{[[tr("Długość otworu wewnętrznego","Internal opening length"),parts.metrics.length,"mm"],[tr("Wysokość otworu","Opening height"),parts.metrics.height,"mm"],[tr("Pole otworu łączącego","Connecting opening area"),parts.metrics.area,"mm²"],[tr("Rozstaw osi na końcach","End centre spacing"),parts.metrics.endSpacing,"mm"]].map(([label,v,u])=><div key={String(label)}><small>{label}</small><strong>{Number(v).toFixed(2)} {u}</strong></div>)}</div>
 <p className={styles.hint}>{tr("Gabaryt wzornika","Jig size")}: {[parts.jig.width,parts.jig.depth,parts.jig.height].map(v=>v.toFixed(1)).join(" × ")} mm · {(parts.jig.volume/1000).toFixed(1)} cm³ · {parts.jig.triangles.length.toLocaleString()} {tr("trójkątów","triangles")}</p>
 {[parts.jig.width,parts.jig.depth,parts.jig.height].some(x=>x>256)&&<p className={styles.warning}>{tr("Wzornik przekracza gabaryt P1S. Nie skaluj modelu.","Jig exceeds P1S envelope. Do not rescale.")}</p>}
 <button className={styles.primary} onClick={()=>download("3mf")}><Download size={16}/>3MF</button><button className={styles.secondary} onClick={()=>download("stl")}>STL</button></>}
 <h3>{tr("Użycie warsztatowe","Workshop use")}</h3><p className={styles.hint}>{tr("Ułóż kolano w gnieździe, zaznacz linię przy płaskiej krawędzi. Odwróć kolano dla drugiej połowy lub użyj drugiego identycznego wydruku. Zdejmij przyrząd przed cięciem i spawaniem. Sprawdź pasowanie na próbce. Bez otworów śrubowych w v1.","Seat bend in cradle, mark along flat datum. Flip bend for the other half or use a second identical print. Remove fixture before cutting and welding. Verify fit on scrap. No bolt holes in v1.")}</p></aside></div>;
}
