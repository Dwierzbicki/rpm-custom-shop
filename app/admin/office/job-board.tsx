'use client';
import {useState,useRef} from 'react';
import {CalendarDays,Wallet,GripVertical,ChevronRight} from 'lucide-react';
import styles from './office.module.css';
type Job={id:number;client_id?:number;data:Record<string,string>};
type Props={jobs:Job[];statuses:string[];names:Map<number,string>;today:string;busy:boolean;onOpen:(jobId:number)=>void;onMove:(jobId:number,status:string)=>Promise<void>};
const closed=(s:string)=>s==='Zakończone'||s==='Anulowane';
const cash=(n:number)=>n.toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
export default function JobBoard({jobs,statuses,names,today,busy,onOpen,onMove}:Props){
 const [showClosed,setShowClosed]=useState(false),[mobileStatus,setMobileStatus]=useState(''),[target,setTarget]=useState(''),[dragged,setDragged]=useState<number|null>(null);
 const drag=useRef<number|null>(null);
 const visible=statuses.filter(s=>showClosed||!closed(s)||jobs.some(j=>j.data.status===s)&&jobs.every(j=>closed(j.data.status)));
 const selected=visible.includes(mobileStatus)?mobileStatus:visible.find(s=>jobs.some(j=>j.data.status===s))||visible[0];
 const move=async(id:number,status:string)=>{drag.current=null;setDragged(null);setTarget('');if(!busy&&jobs.some(j=>j.id===id&&j.data.status!==status))await onMove(id,status)};
 return <div className={styles.board}>
 <div className={styles.boardToolbar}><p>Przeciągnij kartę do innego statusu lub zmień status na karcie. Na telefonie wybierz etap i zmień status bez otwierania zlecenia.</p><label><input type="checkbox" checked={showClosed} onChange={e=>setShowClosed(e.target.checked)}/> Pokaż zakończone i anulowane</label></div>
 <div className={styles.boardMobilePicker}><label>Etap realizacji<select value={selected||''} onChange={e=>setMobileStatus(e.target.value)}>{visible.map(s=><option key={s} value={s}>{s} ({jobs.filter(j=>j.data.status===s).length})</option>)}</select></label><div className={styles.boardStageButtons}>{visible.filter(s=>jobs.some(j=>j.data.status===s)).map(s=><button type="button" key={s} aria-pressed={selected===s} onClick={()=>setMobileStatus(s)}>{s} · {jobs.filter(j=>j.data.status===s).length}</button>)}</div></div>
 <div className={styles.boardColumns} aria-label="Tablica realizacji">{visible.map((s,i)=>{
 const items=jobs.filter(j=>j.data.status===s).sort((a,b)=>(a.data.due||'9999').localeCompare(b.data.due||'9999')||b.id-a.id);
 return <section key={s} className={styles.boardColumn} data-mobile-active={selected===s?'true':undefined} data-drop={target===s?'true':undefined} onDragOver={e=>{if(drag.current!==null&&!busy){e.preventDefault();e.dataTransfer.dropEffect='move';setTarget(s)}}} onDrop={e=>{if(drag.current!==null){e.preventDefault();void move(drag.current,s)}}}>
 <header><span className={styles.boardDot} data-stage={i}/><strong>{s}</strong><small>{items.length}</small></header>
 {items.length===0?<p className={styles.boardEmpty}>Brak zleceń</p>:items.map(j=><article key={j.id} className={styles.boardCard} data-dragging={dragged===j.id?'true':undefined} draggable={!busy} onDragStart={e=>{drag.current=j.id;setDragged(j.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(j.id))}} onDragEnd={()=>{drag.current=null;setDragged(null);setTarget('')}}>
 <div className={styles.boardCardTop}><GripVertical size={16}/><button type="button" className={styles.nameLink} onClick={()=>onOpen(j.id)}>{j.data.title}</button><ChevronRight size={14}/></div>
 <small>{names.get(j.client_id||0)||'—'}{j.data.vehicle?' · '+j.data.vehicle:''}</small>
 {j.data.due&&<div className={styles.boardInfo} data-overdue={!closed(s)&&j.data.due<today?'true':undefined}><CalendarDays size={14}/>{j.data.due}{!closed(s)&&j.data.due<today?' · zaległe':''}</div>}
 <div className={styles.boardInfo}><Wallet size={14}/>{j.data.price?cash(Number(j.data.price)):'Do wyceny'}</div>
 {j.data.price&&<small>Do wpłaty: {cash(Math.max(0,Number(j.data.price)-Number(j.data.deposit||0)))}</small>}
 <label className={styles.boardSelect}>Status<select disabled={busy} aria-label={'Status: '+j.data.title} value={s} onChange={e=>void move(j.id,e.target.value)}>{statuses.map(x=><option key={x}>{x}</option>)}</select></label>
 </article>)}
 </section>})}</div></div>
}
