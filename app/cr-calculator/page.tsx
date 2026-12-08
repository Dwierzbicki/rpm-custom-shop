"use client";
import MotoLabNavigation from '../components/storefront/MotoLabNavigation';
import StandaloneStorefrontHeader from '../components/storefront/StandaloneStorefrontHeader';
import StorefrontFooter from '../components/storefront/StorefrontFooter';

import { useEffect, useMemo, useState, useId } from "react";
import {
  PRESETS, calculateCompression, requiredPistonCc, volumeAtAngle,
  pistonTravel, validEngineParams, geometryDeck, nominalSquish, dynamicCompression, milledParams, type EngineParams, type EnginePresetId,
} from "./model";
import styles from "./cr-calculator.module.css";
import StrokerBuilder from "./StrokerBuilder";
import KinematicsAnalyzer from "./KinematicsAnalyzer";
import { POWER_ENGINES } from "../lib/storefront-config";

type NumericKey = keyof EngineParams;
type ConfigField = { key: NumericKey; title: string; min: number; max: number; step: number; unit: string; hint?: string };

const dimensions: ConfigField[] = [
  { key: "bore", title: "Średnica cylindra", min: 45, max: 130, step: 0.1, unit: "mm" },
  { key: "stroke", title: "Skok tłoka", min: 40, max: 130, step: 0.1, unit: "mm" },
  { key: "rodLength", title: "Długość korbowodu (oś–oś)", min: 90, max: 230, step: 0.1, unit: "mm" },
  { key: "cylinders", title: "Liczba cylindrów", min: 1, max: 12, step: 1, unit: "szt." },
];
const combustion: ConfigField[] = [
  { key: "chamber", title: "Komora spalania w głowicy", min: 15, max: 120, step: 0.1, unit: "cm³" },
  { key: "pistonCc", title: "Denko tłoka / kieszenie", min: -30, max: 40, step: 0.1, unit: "cm³", hint: "Plus = wklęsłe / kieszenie, minus = wypukła kopuła." },
  { key: "gasketBore", title: "Średnica uszczelki", min: 45, max: 135, step: 0.1, unit: "mm" },
  { key: "gasketThickness", title: "Grubość uszczelki po ściśnięciu", min: 0.3, max: 5, step: 0.05, unit: "mm" },
  { key: "deckClearance", title: "Tłok względem płaszczyzny bloku", min: -2, max: 4, step: 0.05, unit: "mm", hint: "Plus = tłok poniżej bloku; minus = tłok ponad blokiem." },
];
const format = (n: number, digits = 2) =>
  Number.isFinite(n) ? n.toLocaleString("pl-PL", { maximumFractionDigits: digits, minimumFractionDigits: digits }) : "—";

const measurementGuide: Record<NumericKey, {tools:string; how:string; formula?:string; example:string}> = {
  bore:{tools:"Średnicówka zegarowa i mikrometr",how:"Zmierz cylinder na kilku wysokościach i w dwóch prostopadłych kierunkach. Użyj rzeczywistej średnicy po honowaniu.",formula:"D = √(4 × Vₛ × 1000 / (π × S))",example:"500 cm³ na cylinder i skok 89,6 mm dają około 84,3 mm."},
  stroke:{tools:"Głębokościomierz / czujnik o odpowiednim zakresie",how:"Zmierz różnicę położenia tego samego punktu tłoka w GMP i DMP lub sprawdź dokumentację wału.",formula:"S = 2 × promień wykorbienia",example:"44,8 × 2 = 89,6 mm."},
  rodLength:{tools:"Dokumentacja korbowodu lub przyrząd do pomiaru osi",how:"Zmierz odległość od osi sworznia do osi czopa korbowego, nie całkowitą długość korbowodu.",example:"135 mm oś–oś. Przy stałym deck clearance długość korbowodu nie zmienia statycznego CR."},
  cylinders:{tools:"Specyfikacja silnika",how:"Podaj liczbę cylindrów. Wszystkie objętości komory i denka dotyczą jednego cylindra.",formula:"Pojemność silnika = Vₛ × liczba cylindrów",example:"500 × 6 = 3000 cm³."},
  chamber:{tools:"Biureta, przezroczysta płytka z otworem, środek uszczelniający i płyn pomiarowy",how:"Zamontuj szczelne zawory i właściwą świecę. Ustaw głowicę tak, by powietrze mogło wyjść przez otwór płytki. Uszczelnij jej brzeg, napełnij komorę z biurety bez pęcherzyków i sprawdź szczelność. Powtórz dla każdej komory.",formula:"V = odczyt końcowy − początkowy (skala rośnie przy dozowaniu)",example:"47 − 2 = 45 ml = 45 cm³."},
  pistonCc:{tools:"Biureta, płytka pomiarowa, głębokościomierz",how:"Ustaw tłok na znanej głębokości d poniżej bloku, mierzonej do płaskiej krawędzi denka. Kopuła musi mieścić się pod płytką. Uszczelnij szczelinę przy tłoku, zmierz objętość płynu nad nim bez pęcherzyków i odejmij objętość płaskiego cylindra o wysokości d.",formula:"V denka = V zmierzone − π × D² × d / 4000",example:"D = 84 mm, d = 10 mm, napełnienie 60,42 ml → około +5 cm³. Wklęsłość dodatnia, kopuła ujemna."},
  gasketBore:{tools:"Suwmiarka lub dokumentacja uszczelki",how:"Zmierz wewnętrzną średnicę otworu uszczelki, nie zewnętrzną średnicę pierścienia. Dla niekołowych otworów wzór jest przybliżony.",formula:"V = π × D uszczelki² × grubość / 4000",example:"Ø85 mm i 1,7 mm dają 9,65 cm³."},
  gasketThickness:{tools:"Specyfikacja producenta (compressed thickness)",how:"Użyj grubości po ściśnięciu, a nie grubości nowej, niedokręconej uszczelki. Sprawdź numer części.",formula:"V = π × D uszczelki² × grubość / 4000",example:"Zmiana 1,7 na 2,0 mm przy Ø85 zwiększa objętość o 1,70 cm³."},
  deckClearance:{tools:"Mostek pomiarowy i czujnik zegarowy lub głębokościomierz",how:"Wyznacz rzeczywiste GMP, wyzeruj przyrząd na bloku, zmierz płaską krawędź denka, nie kopułę. Uśrednij pomiary z obu stron w osi kołysania tłoka. Dodatnia wartość oznacza tłok poniżej bloku.",formula:"Deck = wysokość bloku od osi wału − (S/2 + korbowód + wysokość kompresyjna tłoka)",example:"210 − (44,8 + 135 + 30) = +0,2 mm. Wysokość kompresyjna jest od osi sworznia do płaszczyzny odniesienia denka."},
};
function MeasurementAssistant({field,params,onChange}:{field:ConfigField;params:EngineParams;onChange:(v:number)=>void}) {
  const guide=measurementGuide[field.key];
  const [first,setFirst]=useState("");
  const [second,setSecond]=useState("");
  const num=(v:string)=>v.trim()?Number(v.replace(",",".")):NaN;
  const a=num(first),b=num(second);
  let result=NaN, labels:string[]=[];
  if(field.key==="chamber"){labels=["Odczyt początkowy [ml]","Odczyt końcowy [ml]"];if(a>=0&&b>=a)result=b-a;}
  if(field.key==="pistonCc"){labels=["Głębokość tłoka [mm]","Zmierzona objętość [ml]"];if(a>0&&b>=0)result=b-Math.PI*params.bore**2*a/4000;}
  if(field.key==="deckClearance"){labels=["Wysokość bloku od osi wału [mm]","Wysokość kompresyjna tłoka [mm]"];if(a>0&&b>0)result=a-(params.stroke/2+params.rodLength+b);}
  const rounded=Math.round(result*100)/100;
  const valid=Number.isFinite(rounded)&&rounded>=field.min&&rounded<=field.max;
  return <details className={styles.measurementHelp}>
    <summary>ⓘ Jak zmierzyć / obliczyć?</summary>
    <div className={styles.measurementBody}>
      <div><strong>Narzędzia:</strong> {guide.tools}</div>
      <div>{guide.how}</div>
      {guide.formula&&<div className={styles.measurementFormula}>{guide.formula}</div>}
      <div><strong>Przykład:</strong> {guide.example}</div>
      {labels.length>0&&<div className={styles.measurementCalc}>
        <strong>Kalkulator pomocniczy</strong>
        <label>{labels[0]}<input inputMode="decimal" value={first} onChange={e=>setFirst(e.target.value)} placeholder="—"/></label>
        <label>{labels[1]}<input inputMode="decimal" value={second} onChange={e=>setSecond(e.target.value)} placeholder="—"/></label>
        {field.key==="pistonCc"&&<small>Aktualna średnica: {format(params.bore,1)} mm</small>}
        {field.key==="deckClearance"&&<small>Aktualny skok: {format(params.stroke,1)} mm · korbowód: {format(params.rodLength,1)} mm</small>}
        <div className={styles.measurementRow}><span>Wynik</span><strong>{format(rounded)} {field.unit}</strong></div>
        {Number.isFinite(rounded)&&!valid&&<small>Wynik poza zakresem pola ({field.min} do {field.max}). Sprawdź pomiar.</small>}
        <button type="button" disabled={!valid} className={styles.applyButton} onClick={()=>onChange(rounded)}>Zastosuj wynik</button>
      </div>}
    </div>
  </details>;
}

function ExactNumber({value,min,max,integer=false,id,onChange}:{value:number;min:number;max:number;integer?:boolean;id?:string;onChange:(v:number)=>void}) {
  const [draft,setDraft]=useState(String(value));
  useEffect(()=>setDraft(String(value)),[value]);
  const commit=()=>{
    const parsed=Number(draft.trim().replace(",","."));
    if(!draft.trim()||!Number.isFinite(parsed)){setDraft(String(value));return;}
    const v=Math.max(min,Math.min(max,integer?Math.round(parsed):Math.round(parsed*1000)/1000));
    setDraft(String(v));if(v!==value)onChange(v);
  };
  return <input id={id} type="text" inputMode={integer?"numeric":"decimal"} value={draft} onChange={e=>setDraft(e.target.value)}
    onBlur={commit} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(String(value));}}/>;
}
type AdvancedSettings={blockHeight:string;compressionHeight:string;linked:boolean;ivc:string;blockCut:string;headCut:string;chamberArea:string};
const DEFAULT_ADVANCED:AdvancedSettings={blockHeight:"",compressionHeight:"",linked:false,ivc:"",blockCut:"0",headCut:"0",chamberArea:""};
const parseDecimal=(v:string)=>v.trim()?Number(v.replace(",",".")):NaN;
function readProject(raw:unknown) {
  if(!raw||typeof raw!=="object")throw Error("Nieprawidłowy plik projektu.");
  const data=raw as Record<string,unknown>;
  if(![1,2].includes(Number(data.version))||!validEngineParams(data.parameters))throw Error("Nieobsługiwana wersja lub parametry poza zakresem.");
  const p={...data.parameters};
  const baseline=validEngineParams(data.baseline)?{...data.baseline}:null;
  const adv={...DEFAULT_ADVANCED};
  if(data.advanced&&typeof data.advanced==="object"){
    const input=data.advanced as Record<string,unknown>;
    for(const k of ["blockHeight","compressionHeight","ivc","blockCut","headCut","chamberArea"] as const)if(typeof input[k]==="string"&&input[k].length<=32)adv[k]=input[k];
    adv.linked=input.linked===true;
  }
  return {p,baseline,adv};
}
function AdvancedGeometry({p,a,setA,apply}:{p:EngineParams;a:AdvancedSettings;setA:(v:AdvancedSettings)=>void;apply:(v:EngineParams)=>void}) {
  const b=parseDecimal(a.blockHeight),h=parseDecimal(a.compressionHeight);
  const deck= b>0&&h>0 ? geometryDeck(b,p.stroke,p.rodLength,h):NaN;
  const geometryOK=Number.isFinite(deck)&&validEngineParams({...p,deckClearance:deck});
  const ivc=parseDecimal(a.ivc),dcr=dynamicCompression(p,ivc);
  const blockCut=parseDecimal(a.blockCut),headCut=parseDecimal(a.headCut),area=parseDecimal(a.chamberArea);
  const millingOK=Number.isFinite(blockCut)&&blockCut>=0&&Number.isFinite(headCut)&&headCut>=0&&(headCut===0||(area>0&&Number.isFinite(area)));
  const milled=milledParams(p,blockCut,headCut,headCut===0?0:area);
  const m=calculateCompression(milled);
  const canMill=millingOK&&m.valid&&(blockCut>0||headCut>0);
  const input=(key:Exclude<keyof AdvancedSettings,"linked">,label:string)=><label>{label}<input inputMode="decimal" value={a[key]} onChange={e=>setA({...a,[key]:e.target.value})} placeholder="—"/></label>;
  return <section className={styles.panel}>
    <div className={styles.panelTitle}><span className={styles.number}>05</span><h2>Geometria zaawansowana</h2></div>
    <details className={styles.measurementHelp}><summary>Wysokość bloku i tłoka / automatyczny deck</summary>
      <div className={styles.measurementBody}><div className={styles.measurementCalc}>
        {input("blockHeight","Wysokość bloku od osi wału [mm]")}
        {input("compressionHeight","Wysokość kompresyjna tłoka CH [mm]")}
        <div className={styles.measurementRow}><span>Deck obliczony</span><strong>{format(deck,3)} mm</strong></div>
        <label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" style={{width:16,minHeight:16}} checked={a.linked} disabled={!geometryOK&&!a.linked} onChange={e=>{setA({...a,linked:e.target.checked});if(e.target.checked&&geometryOK)apply({...p,deckClearance:deck});}}/> Automatycznie przeliczaj deck</label>
        <button type="button" className={styles.applyButton} disabled={!geometryOK} onClick={()=>apply({...p,deckClearance:deck})}>Zastosuj deck</button>
        {!geometryOK&&<small>Uzupełnij oba wymiary. Dopuszczalny deck: −2 do +4 mm.</small>}
        <small>Po ręcznej zmianie decku lub wyborze presetu powiązanie jest wyłączane.</small>
      </div></div>
    </details>
    <details className={styles.measurementHelp}><summary>Squish / quench clearance</summary><div className={styles.measurementBody}>
      <div className={styles.measurementRow}><span>Nominalny odstęp</span><strong>{format(nominalSquish(p),3)} mm</strong></div>
      <div className={styles.measurementFormula}>Grubość uszczelki + deck clearance</div>
      <small>Dotyczy płaskich powierzchni. Nie uwzględnia kopuły, kieszeni, kołysania tłoka, rozszerzalności ani rozciągania korbowodu. Sprawdź mechanicznie; brak uniwersalnego bezpiecznego minimum.</small>
      {nominalSquish(p)<=0&&<div className={styles.warning}>Nominalny odstęp ≤ 0. Ryzyko kontaktu tłoka z głowicą.</div>}
    </div></details>
    <details className={styles.measurementHelp}><summary>Planowanie głowicy i bloku</summary><div className={styles.measurementBody}><div className={styles.measurementCalc}>
      {input("blockCut","Zebranie bloku [mm]")}{input("headCut","Zebranie głowicy [mm]")}{input("chamberArea","Efektywne pole przekroju komory [mm²]")}
      <div className={styles.measurementRow}><span>CR po obróbce</span><strong>{canMill?format(m.ratio):"—"} :1</strong></div>
      <div className={styles.measurementRow}><span>Deck po obróbce</span><strong>{canMill?format(milled.deckClearance,3):"—"} mm</strong></div>
      <button type="button" className={styles.applyButton} disabled={!canMill} onClick={()=>{setA({...a,linked:false,blockHeight:b>0?String(Math.round((b-blockCut)*1000)/1000):"",blockCut:"0",headCut:"0"});apply(milled);}}>Zastosuj szacunek</button>
      <small>Szacunek liniowy: zmiana objętości głowicy = pole komory × zebranie / 1000. Pole zmienia się z głębokością; zmierz komorę po obróbce. Nie używaj pola cylindra zamiast pola komory bez uzasadnienia.</small>
    </div></div></details>
    <details className={styles.measurementHelp}><summary>Dynamiczny stopień sprężania (DCR)</summary><div className={styles.measurementBody}><div className={styles.measurementCalc}>
      {input("ivc","Zamknięcie zaworu ssącego IVC [° po DMP / ABDC]")}
      <div className={styles.measurementRow}><span>Geometryczny DCR</span><strong>{format(dcr)} :1</strong></div>
      <small>0–180° wału po DMP. Użyj rzeczywistej fazy zamknięcia zaworu z karty wałka i zaznaczonej metody pomiaru. To model geometryczny, nie ciśnienie sprężania; nie uwzględnia boostu. Nie zmienia poglądowego rozrządu animacji.</small>
    </div></div></details>
  </section>;
}

function Field({ field, value, params, onChange }: { field: ConfigField; value: number; params: EngineParams; onChange: (value: number) => void }) {
  return <div className={styles.field}>
    <div className={styles.fieldHeader}>
      <label htmlFor={"cr-" + field.key}>{field.title}</label>
      <div className={styles.numberWrap}>
        <ExactNumber id={"cr-"+field.key} value={value} min={field.min} max={field.max} integer={field.key==="cylinders"} onChange={onChange}/>
        <span>{field.unit}</span>
      </div>
    </div>
    <input className={styles.range} type="range" min={field.min} max={field.max} step={field.step} value={value}
      onChange={e => onChange(Number(e.currentTarget.value))} aria-label={field.title + " — suwak"} />
    {field.hint && <small className={styles.fieldHint}>{field.hint}</small>}
    <MeasurementAssistant field={field} params={params} onChange={onChange}/>
  </div>;
}

function Icon({ name }: { name: "play" | "pause" | "reset" | "download" }) {
  if (name === "play") return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>;
  if (name === "pause") return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zm8 0h4v16h-4z" /></svg>;
  if (name === "download") return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" /></svg>;
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 6M4 4v7h7" /></svg>;
}


const parameterNames: Record<NumericKey, string> = {
  bore: "Średnica cylindra", stroke: "Skok tłoka", rodLength: "Długość korbowodu",
  cylinders: "Liczba cylindrów", chamber: "Komora spalania", pistonCc: "Denko tłoka",
  gasketBore: "Średnica uszczelki", gasketThickness: "Grubość uszczelki", deckClearance: "Położenie tłoka w GMP",
};
const parameterHints: Record<NumericKey, string> = {
  bore: "Zmienia pojemność skokową oraz objętość wynikającą z położenia tłoka w GMP.",
  stroke: "Większy skok zwiększa pojemność skokową przy tej samej średnicy cylindra.",
  rodLength: "Wpływa na przebieg ruchu tłoka, ale nie na geometryczny CR przy stałym deck clearance.",
  cylinders: "Zmienia pojemność całego silnika, nie stopień sprężania jednego cylindra.",
  chamber: "Większa komora w głowicy obniża CR.",
  pistonCc: "Wklęsłe denko zwiększa objętość w GMP; wypukłe ją zmniejsza.",
  gasketBore: "Większa średnica otworu uszczelki zwiększa jej objętość.",
  gasketThickness: "Grubsza uszczelka zwiększa objętość w GMP i obniża CR.",
  deckClearance: "Tłok niżej względem płaszczyzny bloku zwiększa objętość w GMP.",
};

// Illustrative DOHC timing in crankshaft degrees, not engine-specific cam data.
// 0° firing TDC, 360° overlap TDC. Camshafts rotate once per 720° cycle.
function valveLiftFraction(angle: number, opens: number, closes: number) {
  const phase = ((angle % 720) + 720) % 720;
  if (phase <= opens || phase >= closes) return 0;
  return Math.sin(Math.PI * (phase - opens) / (closes - opens)) ** 2;
}

function ValveAssembly({ x, y, tilt, angle, peak, lift, maxLift, radius, color }: {
  x: number; y: number; tilt: number; angle: number; peak: number;
  lift: number; maxLift: number; radius: number; color: string;
}) {
  const springTop = -52 + lift, springBottom = -17;
  const coil = Array.from({length: 17}, (_, i) =>
    (i === 0 ? "M" : "L") + (i % 2 === 0 ? -7 : 7) + " " + (springTop + i * (springBottom - springTop) / 16)).join(" ");
  const camY = -81, base = 13, nose = base + maxLift;
  return <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    {/* Guide, spring seat and cam pocket are stationary. */}
    <rect x="-18" y="-105" width="36" height="51" rx="13" fill="#101b25" stroke="#607789" strokeWidth="1.1"/>
    <path d="M-11 -56H11V-16H-11Z" fill="#111d28" stroke="#53697c" strokeWidth=".8"/>
    <rect x="-4.5" y="-27" width="9" height="14" rx="1" fill="#596b78" stroke="#b3c3cf" strokeWidth=".8"/>
    <path d="M-10 -17H10" stroke="#b6c6d2" strokeWidth="2"/>
    <path d={`M${-radius-2} -2 L${-radius+2} 1 M${radius+2} -2 L${radius-2} 1`} stroke="#d6b890" strokeWidth="2.3" fill="none"/>
    <path d={coil} fill="none" stroke="#b7c8d6" strokeWidth="2" strokeLinejoin="round"/>
    {/* Valve, retainer and direct bucket move together along the stem. */}
    <g transform={`translate(0 ${lift})`}>
      <path d={`M-2 -59H2V-8 Q2 -4 ${radius} -2 L${radius} 2 H${-radius} V-2 Q-2 -4 -2 -8Z`}
        fill="#8397a7" stroke={lift > .1 ? color : "#d5e0e8"} strokeWidth="1.15"/>
      <rect x="-9" y="-54" width="18" height="3" rx="1" fill="#c1d0da" stroke="#1b2b38" strokeWidth=".8"/>
      <rect x="-10" y="-68" width="20" height="9" rx="2" fill="#596f80" stroke="#c1d0da" strokeWidth="1"/>
    </g>
    <g transform={`translate(0 ${camY}) rotate(${(angle-peak)/2})`}>
      <path d={`M0 ${-base} C${base} ${-base} ${base+4} 0 ${base*.72} ${nose*.65} Q0 ${nose*1.35} ${-base*.72} ${nose*.65} C${-base-4} 0 ${-base} ${-base} 0 ${-base}Z`}
        fill="#657e90" stroke="#d5e0e8" strokeWidth="1.3"/>
      <path d={`M0 0V${nose-3}`} stroke={color} strokeWidth="1.6" strokeDasharray="3 2"/>
      <circle r="6.5" fill="#172635" stroke="#b7c9d7" strokeWidth="1.2"/>
      <circle r="2" fill={color}/>
    </g>
  </g>;
}

// Visual flow markers follow the same cubic curve as the port. They are
// driven by crank angle, so pause and manual scrubbing also stop the flow.
function FlowArrows({ points, angle, reverse, strength, color }: {
  points: readonly [number,number][]; angle: number; reverse: boolean; strength: number; color: string;
}) {
  if (strength < .025) return null;
  const [a,b,c,d] = points;
  return <g fill={color} opacity={Math.min(1,.35+strength*.65)}>
    {Array.from({length:5}, (_,i)=>{
      const progress = ((angle/55+i/5)%1+1)%1;
      const t = reverse ? 1-progress : progress, u=1-t;
      const px=u**3*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t**3*d[0];
      const py=u**3*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t**3*d[1];
      const dx=3*u*u*(b[0]-a[0])+6*u*t*(c[0]-b[0])+3*t*t*(d[0]-c[0]);
      const dy=3*u*u*(b[1]-a[1])+6*u*t*(c[1]-b[1])+3*t*t*(d[1]-c[1]);
      return <g key={i} transform={`translate(${px} ${py}) rotate(${Math.atan2(dy,dx)*180/Math.PI+(reverse?180:0)})`}>
        <path d="M-5 -2.6L2 0L-5 2.6L-2 0Z"/>
        <path d="M-10 0H-5" stroke={color} strokeWidth="1.25" opacity=".65"/>
      </g>;
    })}
  </g>;
}

function EngineBlueprint({ p, angle, showGas, technical, active }: {
  p: EngineParams; angle: number; showGas: boolean; technical: boolean; active: NumericKey | null;
}) {
  const uid = useId();
  const x = 260, deck = 124;
  // Common linear scale for bore, stroke, rod and gasket. Pin height / skirt
  // are illustrative because the calculator has no compression-height input.
  const scale = Math.min(1.6, 370 / (p.rodLength + p.stroke + 58), 188 / Math.max(p.bore, p.gasketBore));
  const half = p.bore * scale / 2, gh = p.gasketBore * scale / 2;
  const left = x - half, right = x + half, gasketTop = deck - p.gasketThickness * scale;
  const tdc = deck + p.deckClearance * scale, bdc = tdc + p.stroke * scale;
  const crown = tdc + pistonTravel(p, angle) * scale;
  const pinHeight = 24 * scale, skirt = 38 * scale;
  const pinY = crown + pinHeight;
  const r = p.stroke * scale / 2;
  const crankY = tdc + pinHeight + p.rodLength * scale + r;
  const radians = angle * Math.PI / 180;
  const cx = x + r * Math.sin(radians), cy = crankY - r * Math.cos(radians);
  const rodDx = cx - x, rodDy = cy - pinY, rodDistance = Math.hypot(rodDx, rodDy) || 1;
  const nx = rodDy / rodDistance, ny = -rodDx / rodDistance;
  const rodShape = `M ${x+nx*8} ${pinY+ny*8} L ${cx+nx*13} ${cy+ny*13} L ${cx-nx*13} ${cy-ny*13} L ${x-nx*8} ${pinY-ny*8} Z`;
  const chamberDepth = Math.max(10, Math.min(74, p.chamber * 1000 / (Math.PI * p.bore ** 2 / 4 * .70) * scale));
  const roof = gasketTop - chamberDepth;
  const crownDepth = Math.max(-18, Math.min(18, p.pistonCc * 1000 / (Math.PI * p.bore ** 2 / 4 * .56) * scale));
  const crownPath = `M ${left+1} ${crown} H ${x-half*.72} Q ${x} ${crown+2*crownDepth} ${x+half*.72} ${crown} H ${right-1}`;
  const chamberPath = `M ${left} ${gasketTop} Q ${left+half*.15} ${roof} ${x} ${roof} Q ${right-half*.15} ${roof} ${right} ${gasketTop}`;
  // Valve faces sit on the tangent of the illustrated chamber roof.
  const t = .65;
  const seatOffset = half * ((1-t)**2 + 1.7*(1-t)*t);
  const seatY = roof + chamberDepth * (1-t)**2;
  const tilt = Math.atan2(2*chamberDepth*(1-t), 2*half*(.15*(1-t)+.85*t)) * 180/Math.PI;
  const tiltRad = tilt*Math.PI/180;
  const camOffset = seatOffset + 81*Math.sin(tiltRad);
  const camY = seatY - 81*Math.cos(tiltRad);
  const headLeft = Math.min(left-34, x-camOffset-29);
  const headRight = Math.max(right+34, x+camOffset+29);
  const headTop = Math.min(-43, camY-33);
  const maxLift = 9 * scale;
  const intakeLift = maxLift * valveLiftFraction(angle,350,580);
  const exhaustLift = maxLift * valveLiftFraction(angle,140,370);
  const valveRadius = Math.min(16, Math.max(6,half*.24));
  const gasPath = `${chamberPath} H ${x+gh} V ${deck} H ${right} V ${crown} H ${right-1} H ${x+half*.72} Q ${x} ${crown+2*crownDepth} ${x-half*.72} ${crown} H ${left} V ${deck} H ${x-gh} V ${gasketTop} Z`;
  const cycle = ((angle%720)+720)%720;
  const phaseIndex = Math.floor(cycle/180);
  const phaseColors = ["#f3a24e","#d58d70","#66bce9","#8eaeed"];
  const phaseColor = phaseColors[phaseIndex];
  const burning = cycle < 50;
  const spark = cycle > 711 || cycle < 5;
  const flameRadius = Math.max(0, cycle/50) * Math.max(half*1.6, 48);
  const compression = Math.max(0, (cycle-540)/180);
  const intakeFlow = cycle>=360 && cycle<580 ? intakeLift/maxLift : 0;
  const exhaustFlow = cycle>=140 && cycle<360 ? exhaustLift/maxLift : 0;
  const accent = (key: NumericKey) => active === key ? "#ff6079" : "#91a9be";
  const label = (key: NumericKey) => ({ fill: accent(key), fontWeight: active === key ? 800 : 500 });
  const callout = (key: NumericKey, px: number, py: number, tx: number, ty: number, title: string, value: string) => {
    const end = tx < x ? tx+100 : tx-8;
    return <g stroke={accent(key)} strokeWidth=".85">
      <path d={`M${px} ${py} L${end} ${ty-4} H${tx < x ? tx : tx+96}`} fill="none" />
      <circle cx={px} cy={py} r="2" fill={accent(key)} stroke="none"/>
      <text x={tx} y={ty-8} stroke="none" fontSize="10" {...label(key)}>{title}</text>
      <text x={tx} y={ty+7} stroke="none" fontSize="12" fill="#e1e9f1">{value}</text>
    </g>;
  };
  return <svg viewBox="0 -135 520 680" role="img" aria-label="Animowany techniczny przekrój jednego cylindra z głowicą DOHC, zaworami, tłokiem i korbowodem"
    style={{ fontFamily:"Arial, Helvetica, sans-serif", fontVariantNumeric:"tabular-nums" }}>
    <defs>
      <clipPath id={uid+"gasClip"}><path d={gasPath}/></clipPath>
      <linearGradient id={uid+"metal"} x1="0" x2="1" y1="0" y2="0"><stop stopColor="#354b5b"/><stop offset=".46" stopColor="#8295a3"/><stop offset=".53" stopColor="#657c8d"/><stop offset="1" stopColor="#3b5162"/></linearGradient>
      <radialGradient id={uid+"flame"}><stop stopColor="#fff4cc" stopOpacity=".95"/><stop offset=".35" stopColor="#ffd06a" stopOpacity=".8"/><stop offset=".75" stopColor="#f27f38" stopOpacity=".42"/><stop offset="1" stopColor="#e95729" stopOpacity="0"/></radialGradient>
      <linearGradient id={uid+"charge"} x1="0" y1="0" x2="0" y2="1"><stop stopColor={phaseColor} stopOpacity={phaseIndex===3 ? .24+compression*.25 : .4}/><stop offset="1" stopColor={phaseColor} stopOpacity=".13"/></linearGradient>
      <pattern id={uid+"grid"} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#223140" strokeWidth=".6"/></pattern>
      <pattern id={uid+"hatch"} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><rect width="7" height="7" fill="#1e2b37"/><path d="M0 0V7" stroke="#425668" strokeWidth="1.2"/></pattern>
      <pattern id={uid+"gasket"} width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#b68e59"/><path d="M0 0L4 4" stroke="#e9c995" strokeWidth=".7"/></pattern>
    </defs>
    <rect y="-135" width="520" height="680" fill="#0c141e"/>
    <rect y="-135" width="520" height="680" fill={`url(#${uid}grid)`}/>
    <g fill="#647b91" fontSize="9" letterSpacing="1.4"><text x="16" y="-119">PRZEKRÓJ A–A / 01</text><text x="504" y="-119" textAnchor="end">SCHEMAT KINEMATYCZNY</text></g>
    <path d={`M${x} -77 V${crankY+r+24}`} stroke="#64788b" strokeWidth=".75" strokeDasharray="9 3 2 3"/>
    <g fill={`url(#${uid}hatch)`} stroke="#a9bac9" strokeWidth="1.3">
      <path d={`M${headLeft} ${headTop+16} L${headLeft+14} ${headTop} H${headRight-14} L${headRight} ${headTop+16} V${gasketTop-18} L${right+30} ${gasketTop-9} V${gasketTop} H${right} Q ${right-half*.15} ${roof} ${x} ${roof} Q ${left+half*.15} ${roof} ${left} ${gasketTop} H${left-30} V${gasketTop-9} L${headLeft} ${gasketTop-18} Z`}/>
      <path d={`M${left-23} ${deck} H${left} V${bdc+skirt+9} H${left-11} V${bdc+skirt+21} H${left-23} Z`}/>
      <path d={`M${right+23} ${deck} H${right} V${bdc+skirt+9} H${right+11} V${bdc+skirt+21} H${right+23} Z`}/>
    </g>
    <g stroke="#c3a97b" strokeWidth=".8" fill={`url(#${uid}gasket)`}>
      <rect x={Math.min(left-30,x-gh-10)} y={gasketTop} width={x-gh-Math.min(left-30,x-gh-10)} height={p.gasketThickness*scale}/>
      <rect x={x+gh} y={gasketTop} width={Math.max(right+30,x+gh+10)-(x+gh)} height={p.gasketThickness*scale}/>
    </g>
    {showGas && <g>
      <path d={gasPath} fill={`url(#${uid}charge)`} stroke={phaseColor} strokeOpacity=".7" strokeWidth=".8"/>
      <g clipPath={`url(#${uid}gasClip)`}>
        {Array.from({length:30},(_,i)=>{
          const u=((i*37)%97)/97, v=((i*61)%89)/89;
          const yy=roof+5+v*Math.max(1,crown-roof-8);
          const drift=(phaseIndex===2?1:phaseIndex===1?-1:0)*((cycle%40)/40-.5)*8;
          return <circle key={i} cx={left+4+u*(2*half-8)+drift} cy={yy} r={phaseIndex===3?1.2:1.55} fill={phaseColor} opacity={phaseIndex===3 ? .35+compression*.35 : .42}/>;
        })}
        {burning && <circle cx={x} cy={roof+5} r={Math.max(3,flameRadius)} fill={`url(#${uid}flame)`} opacity={1-cycle/65}/>}
        {spark && <g stroke="#fff0b5" strokeWidth="1.5" strokeLinecap="round"><path d={`M${x-3} ${roof+1} l5 4 -4 3 6 3 M${x-9} ${roof+8} h4 M${x+6} ${roof+7} h4`}/></g>}
      </g>
    </g>}
    {/* Cross-section of one intake and one exhaust valve (other pair out of plane). */}
    {([-1,1] as const).map(side => {
      const sx = x + side*seatOffset;
      const portX = side < 0 ? headLeft : headRight;
      const portY = seatY - 25;
      const endX = sx + side*9*Math.sin(tiltRad);
      const endY = seatY - 9*Math.cos(tiltRad);
      const points: [number,number][] = [[portX,portY],[portX-side*24,portY-5],[endX+side*24,endY-8],[endX,endY]];
      const port = `M${portX} ${portY} C${portX-side*24} ${portY-5} ${endX+side*24} ${endY-8} ${endX} ${endY}`;
      const strength = side<0?intakeFlow:exhaustFlow;
      const color = side < 0 ? "#65b9e8" : "#ee9864";
      return <g key={side}>
        <path d={port} fill="none" stroke="#8fa3b5" strokeWidth={valveRadius*1.55+2}/>
        <path d={port} fill="none" stroke="#101c27" strokeWidth={valveRadius*1.55}/>
        <path d={port} fill="none" stroke={color} strokeWidth={valveRadius*1.2} opacity={showGas ? .05+strength*.26 : .04}/>
        {showGas && <FlowArrows points={points} angle={angle} reverse={side>0} strength={strength} color={color}/>}
        <path d={`M${portX} ${portY-12} V${portY+12}`} stroke="#a8bac9" strokeWidth="2" fill="none"/>
      </g>;
    })}
    {/* Central spark plug: ceramic insulator, hex body and electrodes. */}
    <g stroke="#c4d2dd" strokeWidth="1">
      <path d={`M${x-6} ${roof-62} H${x+6} V${roof-24} H${x-6} Z`} fill="#e1e4dc"/>
      {[32,40,48,56].map(n=><path key={n} d={`M${x-7} ${roof-n} H${x+7}`} stroke="#6b8394" strokeWidth="1.5"/>)}
      <path d={`M${x-9} ${roof-24} H${x+9} V${roof-14} H${x+5} V${roof+1} H${x-5} V${roof-14} H${x-9} Z`} fill="#677e90"/>
      <path d={`M${x} ${roof+1} V${roof+5} M${x+4} ${roof+1} V${roof+7} H${x}`} stroke="#f1d8a1" strokeWidth="1.6" fill="none"/>
    </g>
    <ValveAssembly x={x-seatOffset} y={seatY} tilt={-tilt} angle={angle} peak={465} lift={intakeLift} maxLift={maxLift} radius={valveRadius} color="#65b9e8"/>
    <ValveAssembly x={x+seatOffset} y={seatY} tilt={tilt} angle={angle} peak={255} lift={exhaustLift} maxLift={maxLift} radius={valveRadius} color="#ee9864"/>
    <g fontSize="10" fontWeight="700">
      <text x="15" y="-94" fill="#65b9e8">SSĄCY</text>
      <text x="15" y="-79" fill="#d3e1ec">{intakeLift>.05 ? format(intakeLift/scale,1)+" mm" : "ZAMKNIĘTY"}</text>
      <path d={`M15 -73 H95 L${x-camOffset} ${camY}`} fill="none" stroke="#65b9e8" strokeWidth=".8"/>
      <text x="505" y="-94" textAnchor="end" fill="#ee9864">WYDECHOWY</text>
      <text x="505" y="-79" textAnchor="end" fill="#d3e1ec">{exhaustLift>.05 ? format(exhaustLift/scale,1)+" mm" : "ZAMKNIĘTY"}</text>
      <path d={`M505 -73 H425 L${x+camOffset} ${camY}`} fill="none" stroke="#ee9864" strokeWidth=".8"/>
      <text x={x} y="-94" textAnchor="middle" fill="#9eb3c5" fontSize="9" letterSpacing=".8">DOHC · WAŁ/WAŁEK 2:1</text>
      <text x={x} y="-79" textAnchor="middle" fill="#d1dce5">{format(angle/2,0)}° WAŁKI</text>
    </g>
    <path d={`M${left-9} ${tdc} H${right+35} M${left-9} ${bdc} H${right+35}`} stroke="#8ba1b4" strokeWidth=".8" strokeDasharray="6 4" fill="none"/>
    <circle cx={x} cy={crankY} r={r} fill="none" stroke="#506779" strokeDasharray="4 4"/>
    <g transform={`rotate(${angle} ${x} ${crankY})`}>
      <path d={`M${x-20} ${crankY-r} Q${x} ${crankY-r-16} ${x+20} ${crankY-r} L${x+30} ${crankY+Math.min(20,r)} Q${x} ${crankY+Math.min(34,r+10)} ${x-30} ${crankY+Math.min(20,r)} Z`} fill="#263745" stroke="#adbfcc" strokeWidth="1.3"/>
    </g>
    <circle cx={x} cy={crankY} r="13" fill="#101b25" stroke="#b3c2cf" strokeWidth="1.5"/><circle cx={x} cy={crankY} r="5" fill="#536b7d"/>
    <path d={rodShape} fill={`url(#${uid}metal)`} stroke={active==="rodLength"?"#ff6079":"#c3d0db"} strokeWidth="1.5"/>
    <path d={`M${x} ${pinY} L${cx} ${cy}`} stroke="#8195a5" strokeWidth="5"/>
    <circle cx={cx} cy={cy} r="15" fill="#293d4b" stroke="#c5d3dd" strokeWidth="1.5"/><circle cx={cx} cy={cy} r="8" fill="#111c26" stroke="#8197a9"/>
    <path d={`${crownPath} V${crown+skirt} H${x+half*.68} L${x+half*.53} ${pinY+8} H${x-half*.53} L${x-half*.68} ${crown+skirt} H${left+1} Z`} fill={`url(#${uid}metal)`} stroke="#dbe4ec" strokeWidth="1.5"/>
    {[5,10,15].map((v,i)=><g key={v} stroke={i===2?"#a8b8c5":"#101a23"} strokeWidth={i===2?2:2.5}><path d={`M${left+1} ${crown+v*scale} h${half*.22} M${right-1} ${crown+v*scale} h${-half*.22}`}/></g>)}
    <circle cx={x} cy={pinY} r="11" fill="#273a4a" stroke="#dce5ed" strokeWidth="1.4"/><circle cx={x} cy={pinY} r="6" fill="#101b24" stroke="#9fb4c5"/>
    <g stroke={accent("bore")} strokeWidth="1" fill="none">
      <path d={`M${left} ${deck+5} V${deck+28} M${right} ${deck+5} V${deck+28} M${left} ${deck+23} H${right} m-6 -3 l6 3 -6 3 M${left+6} ${deck+20} l-6 3 6 3`}/>
    </g>
    <text x={x} y={deck+20} textAnchor="middle" fontSize="11" {...label("bore")} paintOrder="stroke" stroke="#0c141e" strokeWidth="3">Ø {format(p.bore,1)} mm</text>
    <g stroke={accent("stroke")} strokeWidth="1" fill="none"><path d={`M${right+28} ${tdc} H${right+49} M${right+28} ${bdc} H${right+49} M${right+43} ${tdc} V${bdc} m-3 -6 l3 6 3 -6 M${right+40} ${tdc+6} l3 -6 3 6`}/></g>
    <g fontSize="10" fill="#a9bbcb"><text x={right+50} y={tdc+3}>GMP</text><text x={right+50} y={bdc+3}>DMP</text></g>
    <text transform={`translate(${right+36} ${(tdc+bdc)/2}) rotate(-90)`} textAnchor="middle" fontSize="11" {...label("stroke")} paintOrder="stroke" stroke="#0c141e" strokeWidth="3">SKOK {format(p.stroke,1)} mm</text>
    {technical && <>
      {callout("chamber",x,roof+6,13,40,"KOMORA",format(p.chamber,1)+" cm³")}
      {callout("gasketThickness",left-12,(deck+gasketTop)/2,13,94,"USZCZELKA",format(p.gasketThickness,2)+" mm")}
      {callout("gasketBore",x+gh,gasketTop,411,96,"OTWÓR USZCZ.", "Ø "+format(p.gasketBore,1))}
      {callout("deckClearance",left,tdc,13,153,"DECK / GMP",format(p.deckClearance,2)+" mm")}
      {callout("pistonCc",x,crown+crownDepth,13,254,"DENKO",format(p.pistonCc,1)+" cm³")}
      {callout("rodLength",(x+cx)/2,(pinY+cy)/2,13,355,"KORBOWÓD",format(p.rodLength,1)+" mm")}
    </>}
    <g fontSize="10" fontWeight="700">
      {["PRACA","WYDECH","SSANIE","SPRĘŻANIE"].map((name,i)=><g key={name}>
        <rect x={16+i*123} y="506" width="119" height="22" rx="4" fill={i===phaseIndex?phaseColors[i]:"#172432"} fillOpacity={i===phaseIndex ? .22 : 1} stroke={i===phaseIndex?phaseColors[i]:"#354959"} strokeWidth=".8"/>
        <text x={75.5+i*123} y="520" textAnchor="middle" fill={i===phaseIndex?phaseColors[i]:"#8da3b7"}>{name}</text>
      </g>)}
      <rect x="16" y="533" width="488" height="2" fill="#34495b"/>
      <circle cx={16+Math.min(720,angle)/720*488} cy="534" r="3" fill={phaseColor}/>
    </g>
  </svg>;
}

export default function CrCalculatorPage() {
  const [preset, setPreset] = useState<EnginePresetId>("m54");
  const [params, setParams] = useState<EngineParams>({ ...PRESETS.m54.params });
  const [running, setRunning] = useState(false);
  const [rpm, setRpm] = useState(12);
  const [angle, setAngle] = useState(0);
  const [technical, setTechnical] = useState(true);
  const [showGas, setShowGas] = useState(true);
  const [active, setActive] = useState<NumericKey | null>(null);
  const [target, setTarget] = useState(9);
  const [note, setNote] = useState("");
  const [advanced,setAdvanced]=useState<AdvancedSettings>({...DEFAULT_ADVANCED});
  const [baseline,setBaseline]=useState<EngineParams|null>(null);
  const [loaded,setLoaded]=useState(false);
  useEffect(()=>{
    try{const saved=localStorage.getItem("rpm-cr-project-v2");if(saved){const data=readProject(JSON.parse(saved));setParams(data.p);setPreset("custom");setBaseline(data.baseline);setAdvanced(data.adv);}}catch{/* Ignore obsolete/corrupt local data */}
    setLoaded(true);
  },[]);
  useEffect(()=>{
    if(!loaded)return;
    try{localStorage.setItem("rpm-cr-project-v2",JSON.stringify({version:2,parameters:params,baseline,advanced}));}catch{/* storage unavailable */}
  },[loaded,params,baseline,advanced]);
  useEffect(()=>{
    if(!advanced.linked)return;
    const b=parseDecimal(advanced.blockHeight),h=parseDecimal(advanced.compressionHeight);
    const d=geometryDeck(b,params.stroke,params.rodLength,h);
    if(b>0&&h>0&&validEngineParams({...params,deckClearance:d})){
      if(Math.abs(params.deckClearance-d)>1e-8)setParams(p=>({...p,deckClearance:d}));
    }else{
      setAdvanced(a=>({...a,linked:false}));setNote("Automatyczny deck wyłączony: geometria poza zakresem.");
    }
  },[advanced.linked,advanced.blockHeight,advanced.compressionHeight,params]);

  useEffect(() => {
    if (!running) return;
    let frame = 0, previous: number | undefined;
    const tick = (now: number) => {
      if (previous !== undefined) {
        const delta = Math.min(now - previous, 100);
        setAngle(a => (a + delta * rpm * 360 / 60000) % 720);
      }
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, rpm]);
  const calc = useMemo(() => calculateCompression(params), [params]);
  const volume = volumeAtAngle(params, angle);
  const travel = pistonTravel(params, angle);
  const targetPistonCc = useMemo(() => requiredPistonCc(params, target), [params, target]);

  const change = (key: NumericKey, value: number) => {
    setPreset("custom");
    setActive(key);
    if(key==="deckClearance")setAdvanced(a=>({...a,linked:false}));
    setParams(p => ({ ...p, [key]: value }));
    setNote("");
  };
  const selectPreset = (id: EnginePresetId) => {
    setPreset(id);
    setAdvanced({...DEFAULT_ADVANCED});
    setActive(null);
    setParams({ ...PRESETS[id].params });
    setAngle(0);
    setRunning(false);
    setNote("");
  };
  const applyTarget = () => {
    if (!Number.isFinite(targetPistonCc) || targetPistonCc < -30 || targetPistonCc > 40) {
      setNote("Wymagana objętość denka jest poza zakresem kalkulatora (−30 do +40 cm³).");
      return;
    }
    change("pistonCc", Math.round(targetPistonCc * 100) / 100);
    setNote("Zastosowano obliczoną objętość denka tłoka. Wynik jest geometryczny.");
  };
  const save = () => {
    const data = { app: "RPM Custom CR Calculator 2D", version: 2, parameters: params, baseline, advanced, result: { valid: calc.valid, ratio: calc.valid ? calc.ratio : null, swept: calc.swept, clearance: calc.clearance } };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "RPM_Custom_CR_Configuration.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote("Zapisano projekt JSON.");
  };
  const importProject=async(file:File)=>{
    try{
      if(file.size>500000)throw Error("Plik jest zbyt duży.");
      const data=readProject(JSON.parse(await file.text()));
      setParams(data.p);setAdvanced(data.adv);setBaseline(data.baseline);setPreset("custom");setRunning(false);setAngle(0);setActive(null);
      setNote("Wczytano projekt JSON.");
    }catch(error){setNote(error instanceof Error?error.message:"Nie udało się wczytać projektu.");}
  };
  const applyGeometry=(p:EngineParams)=>{
    if(!validEngineParams(p)||!calculateCompression(p).valid){setNote("Nieprawidłowa geometria.");return;}
    setParams(p);setPreset("custom");setActive(null);
  };
  const baseCalc=baseline?calculateCompression(baseline):null;
  const cycle = angle % 720;
  const phase = cycle < 180 ? "PRACA" : cycle < 360 ? "WYDECH" : cycle < 540 ? "SSANIE" : "SPRĘŻANIE";
  const jump = (value: number) => { setRunning(false); setAngle(value); };
  return <><StandaloneStorefrontHeader/><main className={styles.page}>

    <div className={styles.container}>
      <MotoLabNavigation active="cr"/>
      <section className={styles.hero}>
        <div className={styles.kicker}><span className={styles.liveDot} /> MOTOLAB / ENGINE SIMULATION / 001</div>
        <div className={styles.heroTitle}>
          <div>
            <h1>CR <em>Calculator</em> <span>2D.</span></h1>
            <p>Techniczny przekrój cylindra, rzeczywista kinematyka tłoka i korbowodu oraz obliczenia geometrycznego stopnia sprężania. Zmień wymiary i obserwuj ich wpływ na silnik.</p>
          </div>
          <div className={styles.heroStamp}>ENGINE<br />LAB<span>01 / 03</span></div>
        </div>
      </section>

      <div className={styles.dashboard+" "+styles.workspace}>
        <section className={styles.stageColumn} aria-label="Techniczny przekrój cylindra">
          <div className={styles.stage}>
            <div className={styles.stageTop}>
              <span className={styles.stageTag}>TECHNICAL VIEW / 2D</span>
              <span className={styles.stageTopRight}>JEDEN CYLINDER · 720°</span>
            </div>
            <EngineBlueprint p={params} angle={angle} showGas={showGas} technical={technical} active={active}/>
            <div className={styles.stageHUD}>
              <div className={styles.hudMetric}><small>SUW / {format(angle,0)}°</small><strong>{phase}</strong></div>
              <div className={styles.hudMetric}><small>RUCH TŁOKA</small><strong>{format(travel,1)} <span>mm</span></strong></div>
              <div className={styles.hudMetric}><small>OBJĘTOŚĆ CHWILOWA</small><strong>{calc.valid ? format(volume,1) : "—"} <span>cm³</span></strong></div>
              <div className={styles.hudMetric}><small>STOPIEŃ SPRĘŻANIA</small><strong>{calc.valid ? format(calc.ratio) : "—"} <span>:1</span></strong></div>
            </div>
          </div>
          <div className={styles.player}>
            <button type="button" className={styles.playButton} onClick={() => setRunning(v=>!v)}><Icon name={running?"pause":"play"}/>{running?"PAUZA":"START"}</button>
            <div className={styles.cameraViews} role="group" aria-label="Położenie tłoka">
              <button type="button" onClick={()=>jump(0)}>GMP</button><button type="button" onClick={()=>jump(180)}>DMP</button>
            </div>
            <div className={styles.speedControl}>
              <div><span>TEMPO ANIMACJI</span><strong>{rpm} obr./min</strong></div>
              <input type="range" min="2" max="60" step="1" value={rpm} onChange={e=>setRpm(Number(e.currentTarget.value))} aria-label="Prędkość obrotowa animacji"/>
            </div>
            <div className={styles.toggles}>
              <button type="button" aria-pressed={showGas} className={showGas?styles.toggleActive:""} onClick={()=>setShowGas(v=>!v)}>Przepływ / zapłon</button>
              <button type="button" aria-pressed={technical} className={technical?styles.toggleActive:""} onClick={()=>setTechnical(v=>!v)}>Wymiary</button>
            </div>
          </div>
          <div className={styles.manual}>
            <div className={styles.manualLabel}><span>RĘCZNY OBRÓT WAŁU · 4 SUWY</span><strong>{format(angle,0)}°</strong></div>
            <input type="range" min="0" max="720" step="1" value={angle} onChange={e=>jump(Number(e.currentTarget.value))} aria-label="Ręczny kąt wału korbowego"/>
            <div className={styles.angleStops}><span>0° GMP</span><span>180° DMP</span><span>360° GMP</span><span>540° DMP</span><span>720° GMP</span></div>
          </div>
        </section>

        <aside className={styles.inputColumn} aria-label="Wybór silnika i geometria bloku">
          <section className={styles.panel}>
            <div className={styles.panelTitle}><span className={styles.number}>01</span><h2>Wybierz silnik</h2></div>
            <div style={{display:"grid",gap:12}}>
              {POWER_ENGINES.map(group => <div key={group.id}>
                <div style={{fontSize:11,fontWeight:800,letterSpacing:".06em",color:"#a6b8ca",marginBottom:7}}>{group.make} · {group.name}</div>
                <div className={styles.presetGrid}>
                  {group.versions.map(version => {
                    const id = (version.id === "m54b30" ? "m54" : version.id) as EnginePresetId;
                    return <button key={id} type="button" className={preset === id ? styles.presetActive : styles.preset} onClick={() => selectPreset(id)} aria-pressed={preset === id}>{version.id==="2jz-ge"?"GE non-VVT-i":version.name}</button>;
                  })}
                  {group.id==="2jz"&&<button type="button" className={preset==="2jz-ge-vvti"?styles.presetActive:styles.preset} onClick={()=>selectPreset("2jz-ge-vvti")} aria-pressed={preset==="2jz-ge-vvti"}>GE VVT-i</button>}
                </div>
              </div>)}
              <div className={styles.presetGrid} style={{gridTemplateColumns:"1fr"}}>
                <button type="button" className={preset === "custom" ? styles.presetActive : styles.preset} onClick={() => selectPreset("custom")} aria-pressed={preset === "custom"}>Własny silnik</button>
              </div>
            </div>
            {PRESETS[preset].note && <p className={styles.helper}>{PRESETS[preset].note}</p>}
            <p className={styles.helper}>Przekrój przedstawia jeden cylinder. Pole „Liczba cylindrów” wpływa na pojemność obliczeniową całego silnika. Presety są orientacyjne: objętości komory i denka, uszczelka oraz deck mogą być wartościami modelowymi, a nie danymi pomiarowymi. Przed budową wprowadź własne pomiary.</p>
          </section>
          <section className={styles.panel}>
            <div className={styles.panelTitle}><span className={styles.number}>02</span><h2>Blok i mechanizm</h2></div>
            {dimensions.map(field => <Field key={field.key} field={field} value={params[field.key]} params={params} onChange={v => change(field.key, v)} />)}
          </section>
          <section className={styles.panel}>
            <div className={styles.panelTitle}><h2>Projekt</h2></div>
            <div className={styles.projectActions}>
              <button type="button" className={styles.saveButton} onClick={save}><Icon name="download"/> Zapisz JSON</button>
              <label className={styles.saveButton}>Wczytaj JSON<input type="file" accept=".json,application/json" onChange={e=>{const file=e.currentTarget.files?.[0];if(file)void importProject(file);e.currentTarget.value="";}}/></label>
              <button type="button" className={styles.saveButton} disabled={!calc.valid} onClick={()=>{if(!calc.valid)return;setRunning(false);window.print();}}>Raport / PDF</button>
              <button type="button" className={styles.saveButton} onClick={()=>{selectPreset("m54");setBaseline(null);setNote("Przywrócono ustawienia domyślne.");}}>Reset projektu</button>
            </div>
            <p className={styles.helper}>Ostatni projekt zapisywany lokalnie w tej przeglądarce.</p>
          </section>
          {note && <div className={styles.notice} role="status">{note}</div>}
        </aside>

        <aside className={styles.resultColumn} aria-label="Wyniki CR, komora spalania i docelowy stopień sprężania">
          <section className={styles.resultCard}>
            <div className={styles.resultEyebrow}>GEOMETRYCZNY STOPIEŃ SPRĘŻANIA</div>
            <div className={styles.resultValue}>{calc.valid ? format(calc.ratio) : "—"}<span>:1</span></div>
            <div className={styles.resultCaption}>COMPRESSION RATIO <span>CR</span></div>
            <div className={styles.resultLine} />
            <div className={styles.resultStats}>
              <div><small>POJEMNOŚĆ SILNIKA</small><strong>{format(calc.displacement / 1000, 3)} l</strong></div>
              <div><small>POJEMNOŚĆ CYLINDRA</small><strong>{format(calc.swept, 1)} cm³</strong></div>
              <div><small>OBJĘTOŚĆ W GMP</small><strong>{calc.valid ? format(calc.clearance, 2) : "—"} cm³</strong></div>
              <div><small>OBJĘTOŚĆ USZCZELKI</small><strong>{format(calc.gasket, 2)} cm³</strong></div>
            </div>
            <details className={styles.measurementHelp}>
              <summary>Jak obliczono CR?</summary>
              <div className={styles.measurementBody}>
                {[
                  ["Pojemność skokowa Vₛ",calc.swept],
                  ["Komora głowicy",params.chamber],
                  ["Uszczelka",calc.gasket],
                  ["Deck clearance",calc.deck],
                  ["Denko tłoka",params.pistonCc],
                  ["Suma objętości w GMP Vc",calc.clearance],
                ].map(([label,v])=><div key={String(label)} className={styles.measurementRow}><span>{label}</span><strong>{format(Number(v))} cm³</strong></div>)}
                <div className={styles.measurementFormula}>CR = (Vₛ + Vc) / Vc<br/>
                {calc.valid ? `(${format(calc.swept)} + ${format(calc.clearance)}) / ${format(calc.clearance)} = ${format(calc.ratio)} : 1` : "Nieprawidłowa objętość w GMP."}</div>
                <small>1 ml = 1 cm³. Objętości w mm³ dzielimy przez 1000.</small>
                <a href="https://www.jepistons.com/je-auto-blog/how-to-calculate-engine-compression-ratio-and-displacement/" target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline"}}>Poradnik techniczny JE Pistons ↗</a>
              </div>
            </details>
            {!calc.valid && <div className={styles.warning}>Nieprawidłowa geometria. Sprawdź wymiary, średnicę uszczelki, nominalny luz tłok–głowica i objętość komory. Raport obliczeniowy jest zablokowany.</div>}
            {params.gasketBore<params.bore&&<div className={styles.warning}>Otwór uszczelki mniejszy od cylindra. Zweryfikuj dopasowanie.</div>}
            {nominalSquish(params)<=0&&<div className={styles.warning}>Nominalny squish ≤ 0 mm. Ryzyko kontaktu tłoka z głowicą.</div>}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelTitle}><span className={styles.number}>03</span><h2>Komora spalania</h2></div>
            {combustion.map(field => <Field key={field.key} field={field} value={params[field.key]} params={params} onChange={v => change(field.key, v)} />)}
          </section>
          <section className={styles.targetCard}>
            <div className={styles.panelTitle}><span className={styles.number}>04</span><h2>Oblicz docelowe CR</h2></div>
            <p>Podaj wymagany stopień sprężania. Obliczymy potrzebną objętość denka tłoka, przy pozostałych parametrach bez zmian.</p>
            <div className={styles.targetForm}>
              <label>DOCELOWY CR
                <ExactNumber value={target} min={2} max={25} onChange={setTarget}/>
              </label>
              <div className={styles.targetResult}><small>WYMAGANE DENKO TŁOKA</small><strong>{format(targetPistonCc)} <span>cm³</span></strong></div>
            </div>
            <button type="button" className={styles.applyButton} disabled={!Number.isFinite(targetPistonCc)||targetPistonCc< -30||targetPistonCc>40} onClick={applyTarget}>Zastosuj do projektu ↗</button>
            {Number.isFinite(targetPistonCc)&&(targetPistonCc< -30||targetPistonCc>40)&&<p className={styles.warning}>Wymagane denko jest poza zakresem (−30 do +40 cm³).</p>}
            <p className={styles.helper}>Ujemny wynik oznacza kopułę. Rzeczywisty CR wymaga pomiaru głowicy, tłoka, uszczelki i wysokości tłoka w GMP.</p>
          </section>
          <AdvancedGeometry p={params} a={advanced} setA={setAdvanced} apply={applyGeometry}/>
          <StrokerBuilder base={params} apply={(p,b,h)=>{applyGeometry(p);setAdvanced(a=>({...a,blockHeight:String(b),compressionHeight:String(h),linked:true}));setNote("Przeniesiono geometrię strokera do CR.");}}/>
          <section className={styles.panel}>
            <div className={styles.panelTitle}><span className={styles.number}>06</span><h2>Porównanie A/B</h2></div>
            <button type="button" className={styles.applyButton} onClick={()=>setBaseline({...params})}>Zapisz aktualny setup jako A</button>
            {baseline&&baseCalc&&<div className={styles.measurementBody}>
              <div className={styles.measurementRow}><span>Setup A / CR</span><strong>{format(baseCalc.ratio)} :1</strong></div>
              <div className={styles.measurementRow}><span>Setup B / CR</span><strong>{format(calc.ratio)} :1</strong></div>
              <div className={styles.measurementRow}><span>Różnica B − A</span><strong>{format(calc.ratio-baseCalc.ratio)}</strong></div>
              {[...dimensions,...combustion].filter(f=>baseline[f.key]!==params[f.key]).map(f=><div key={f.key} className={styles.measurementRow}><span>{f.title}</span><strong>{format(baseline[f.key])} → {format(params[f.key])} {f.unit}</strong></div>)}
              <button type="button" className={styles.saveButton} onClick={()=>{setAdvanced({...DEFAULT_ADVANCED});applyGeometry({...baseline});}}>Przywróć A do edycji</button>
              <button type="button" className={styles.saveButton} onClick={()=>setBaseline(null)}>Wyczyść porównanie</button>
            </div>}
          </section>
          <div className={styles.assetInfo}>
            <strong>{active ? parameterNames[active] : "Geometria silnika"}</strong>
            <p>{active ? parameterHints[active] : "Zmień dowolny parametr, aby wyróżnić jego wpływ na przekrój i wynik CR."}</p>
            <details><summary>Założenia i ograniczenia wizualizacji</summary><p>Głowica DOHC: w płaszczyźnie przekroju widoczny jeden zawór ssący i jeden wydechowy. Wałki obracają się z połową prędkości wału. Wznios i fazy rozrządu są przykładowe (nie są danymi seryjnego silnika). Kolory mieszanki, spalanie i strzałki przepływu są ilustracją czterech suwów, a nie symulacją CFD ani ciśnienia. Geometria nie służy do sprawdzania kolizji ani luzów.</p></details>
            {(params.gasketBore<params.bore || params.gasketThickness+params.deckClearance<=0) && <p className={styles.assetError}>Uwaga: sprawdź średnicę uszczelki oraz luz tłok–głowica. Nie można zatwierdzić wyniku. Nawet dodatni nominalny luz nie gwarantuje bezkolizyjnego montażu.</p>}
          </div>
        </aside>
      </div>

      <KinematicsAnalyzer params={params} baseline={baseline} angle={angle}/>
      <section className={styles.printReport}>
        <div className={styles.printHeader}><img src="/optimized/logo.webp" alt="RPM Custom"/><div><h1>Raport geometrii silnika</h1><p>MotoLab / CR Calculator · konfiguracja poglądowa</p></div></div>
        <div className={styles.printGrid}><div><h2>CR {format(calc.ratio)} : 1</h2><table><tbody>
          {[...dimensions,...combustion].map(f=><tr key={f.key}><th>{f.title}</th><td>{format(params[f.key],3)} {f.unit}</td></tr>)}
          <tr><th>Pojemność silnika</th><td>{format(calc.displacement,1)} cm³</td></tr><tr><th>Objętość w GMP</th><td>{format(calc.clearance)} cm³</td></tr>
          <tr><th>Nominalny squish</th><td>{format(nominalSquish(params),3)} mm</td></tr>
          {Number.isFinite(dynamicCompression(params,parseDecimal(advanced.ivc)))&&<tr><th>Geometryczny DCR</th><td>{format(dynamicCompression(params,parseDecimal(advanced.ivc)))} :1</td></tr>}
          {baseCalc&&<tr><th>CR bazowy A</th><td>{format(baseCalc.ratio)} :1</td></tr>}
        </tbody></table><p>CR = (Vₛ + Vc) / Vc. Dane wymagają potwierdzenia pomiarami; schemat nie sprawdza kolizji.</p></div>
        <EngineBlueprint p={params} angle={0} showGas={false} technical={true} active={null}/></div>
      </section>
      <footer className={styles.foot}>
        <div><strong>RPM CUSTOM // ENGINEERING TOOLS</strong><p>CR = (pojemność skokowa jednego cylindra + objętość nad tłokiem w GMP) / objętość nad tłokiem w GMP.</p></div>
        <p>Przekrój 2D korzysta z tych samych parametrów i kinematyki co kalkulator. Kształt komory, denka i rozrząd są poglądowe i nie zastępują pomiarów ani dokumentacji technicznej.</p>
      </footer>
    </div>
  </main><StorefrontFooter/></>;
}
