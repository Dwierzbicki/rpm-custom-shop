'use client';
import {useState} from 'react';
import {ChevronLeft,ChevronRight,Plus} from 'lucide-react';
import styles from './office.module.css';
type Item={id:number;kind?:'client'|'job'|'note'|'price'|'contact';client_id?:number;data:Record<string,string>;updated_at:string};
type Task={item:Item;date:string;label:string;client:string};
const iso=(d:Date)=>d.toISOString().slice(0,10);
export default function OfficeCalendar({tasks,onOpen,onAdd,today,compact=false}:{tasks:Task[];onOpen:(item:Item)=>void;onAdd:(date:string)=>void;today:string;compact?:boolean}){
 const [month,setMonth]=useState(today.slice(0,7)),[selected,setSelected]=useState(today);
 const first=new Date(month+'-01T00:00:00Z'),year=first.getUTCFullYear(),m=first.getUTCMonth(),offset=(first.getUTCDay()+6)%7;
 const count=new Date(Date.UTC(year,m+1,0)).getUTCDate();
 const dates=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>iso(new Date(Date.UTC(year,m,i-offset+1))));
 const change=(n:number)=>{const next=iso(new Date(Date.UTC(year,m+n,1)));setMonth(next.slice(0,7));setSelected(next)};
 const daily=tasks.filter(t=>t.date===selected);
 return <div className={styles.calendar+(compact?' '+styles.miniCalendar:'')}><div className={styles.heading}><h2>{new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'}).format(first)}</h2><div className={styles.calendarControls}><button aria-label="Poprzedni miesiąc" onClick={()=>change(-1)}><ChevronLeft size={17}/></button><button onClick={()=>{setMonth(today.slice(0,7));setSelected(today)}}>Dzisiaj</button><button aria-label="Następny miesiąc" onClick={()=>change(1)}><ChevronRight size={17}/></button></div></div>
 <div className={styles.calendarGrid}>{['Pon','Wt','Śr','Czw','Pt','Sob','Nd'].map(d=><span className={styles.weekday} key={d}>{d}</span>)}{dates.map(d=>{const events=tasks.filter(t=>t.date===d);return <button key={d} aria-label={d+', liczba terminów: '+events.length} aria-pressed={selected===d} className={[styles.day,d.slice(0,7)!==month?styles.otherMonth:'',d===today?styles.today:'',d===selected?styles.chosen:''].join(' ')} onClick={()=>{setSelected(d);setMonth(d.slice(0,7))}}><strong>{Number(d.slice(8))}</strong>{!compact&&<span className={styles.dayEvents}>{events.slice(0,2).map((t,i)=><span className={styles.dayEvent} key={i}><i className={t.label==='Realizacja'?styles.production:t.label==='Kontakt'?styles.contactDot:styles.noteDot}/><span>{t.item.data.title}</span></span>)}</span>}<span className={styles.dots}>{events.slice(0,4).map((t,i)=><i key={i} className={t.label==='Realizacja'?styles.production:t.label==='Kontakt'?styles.contactDot:styles.noteDot}/>)}</span>{!compact&&events.length>0&&<small>{events.length}</small>}</button>})}</div>
 <div className={styles.legend}><span><i className={styles.production}/> Realizacja</span><span><i className={styles.contactDot}/> Kontakt</span><span><i className={styles.noteDot}/> Notatka</span></div>
 <div className={styles.heading}><h2 className={styles.calendarDate}>{new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(selected+'T00:00:00Z'))}</h2><button onClick={()=>onAdd(selected)}><Plus size={16}/> Dodaj termin</button></div>
 <div className={compact?styles.miniAgenda:styles.list}>{daily.length?daily.map((t,i)=><button className={styles.task} key={t.item.kind+'-'+t.item.id+'-'+i} onClick={()=>onOpen(t.item)}><strong>{t.item.data.title}</strong><span>{t.label}</span><span>{t.client}</span></button>):<p className={styles.muted}>Brak terminów tego dnia.</p>}</div>
 {!compact&&<details><summary>Wszystkie zaplanowane i zaległe terminy ({tasks.length})</summary>{tasks.map((t,i)=><button className={styles.task} key={t.item.kind+'-'+t.item.id+'-'+i} onClick={()=>onOpen(t.item)}><span className={t.date<today?styles.overdue:styles.muted}>{t.date}</span><strong>{t.item.data.title}</strong><span>{t.label} · {t.client}</span></button>)}</details>}</div>
}
