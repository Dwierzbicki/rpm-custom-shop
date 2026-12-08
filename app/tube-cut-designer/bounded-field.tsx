"use client";
import {useRef,useState} from "react";
import {bounded,validRange,type Range} from "./limits";
import styles from "./tube.module.css";
export default function BoundedField({label,value,min,max,step=1,unit="mm",lang,onCommit}:{label:string;value:number;min:number;max:number;step?:number;unit?:string;lang:"pl"|"en";onCommit:(value:number)=>void}){
 const [draft,setDraft]=useState<string|null>(null),[corrected,setCorrected]=useState(false);
 const cancelled=useRef(false);
 const range:Range={min,max},possible=validRange(range);
 const commit=(raw:string)=>{if(!possible){setDraft(null);return;}if(cancelled.current){cancelled.current=false;setDraft(null);return;}const n=raw.trim()===""?NaN:Number(raw),v=bounded(n,range,value);setDraft(null);setCorrected(Number.isFinite(n)&&Math.abs(v-n)>1e-9);if(Number.isFinite(v)&&v!==value)onCommit(v);};
 const format=(n:number)=>n.toLocaleString(lang==="pl"?"pl-PL":"en-US",{maximumFractionDigits:2});
 return <label className={styles.field}><span>{label}</span><div><input type="number" aria-label={label} disabled={!possible} min={possible?range.min:undefined} max={possible?range.max:undefined} step={step} value={draft??(Number.isFinite(value)?String(value):"")} onFocus={()=>{setCorrected(false);setDraft(Number.isFinite(value)?String(value):"");}} onChange={e=>{setDraft(e.target.value);setCorrected(false);}} onBlur={e=>commit(e.currentTarget.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}if(e.key==="Escape"){e.preventDefault();cancelled.current=true;e.currentTarget.blur();}}}/><small>{unit}</small></div><span className={styles.rangeHint}>{possible?<>{lang==="pl"?"Zakres":"Range"}: {format(range.min)}–{format(range.max)} {unit}{corrected?lang==="pl"?" · skorygowano":" · adjusted":""}</>:<span role="alert">{lang==="pl"?"Brak możliwego zakresu. Zmień powiązane wymiary.":"No feasible range. Change related dimensions."}</span>}</span></label>;
}
