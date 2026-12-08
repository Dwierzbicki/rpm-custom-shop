'use client';
import {useState,useMemo} from 'react';
import {ChevronLeft,ChevronRight,Plus,CalendarDays} from 'lucide-react';
import styles from './office.module.css';
type Item={id:number;kind?:'client'|'job'|'note'|'price'|'contact';client_id?:number;data:Record<string,string>;updated_at:string;edit_version:string};
type Task={item:Item;date:string;label:string;client:string};
const iso=(d:Date)=>d.toISOString().slice(0,10);
const monthFormat=new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric',timeZone:'UTC'});
const dayFormat=new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const eventColor=(label:string)=>label==='Realizacja'?styles.production:label==='Kontakt'?styles.contactDot:styles.noteDot;
export default function OfficeCalendar({tasks,onOpen,onAdd,today,compact=false}:{tasks:Task[];onOpen:(item:Item)=>void;onAdd:(date:string)=>void;today:string;compact?:boolean}){
 const [month,setMonth]=useState(today.slice(0,7)),[selected,setSelected]=useState(today);
 const first=new Date(month+'-01T00:00:00Z'),year=first.getUTCFullYear(),m=first.getUTCMonth(),offset=(first.getUTCDay()+6)%7;
 const count=new Date(Date.UTC(year,m+1,0)).getUTCDate();
 const dates=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>iso(new Date(Date.UTC(year,m,i-offset+1))));
 const byDate=useMemo(()=>{const map=new Map<string,Task[]>();for(const t of tasks){const list=map.get(t.date);if(list)list.push(t);else map.set(t.date,[t])}return map},[tasks]);
 const change=(n:number)=>{const next=iso(new Date(Date.UTC(year,m+n,1)));setMonth(next.slice(0,7));setSelected(next)};
 const daily=byDate.get(selected)||[];
 return <div className={styles.calendar+(compact?' '+styles.miniCalendar:'')}>
 <div className={styles.calendarMain}>
 <div className={styles.heading}><h2 className={styles.monthTitle}>{monthFormat.format(first)}</h2><div className={styles.calendarControls}><button type="button" aria-label="Poprzedni miesiąc" onClick={()=>change(-1)}><ChevronLeft size={17}/></button><button type="button" onClick={()=>{setMonth(today.slice(0,7));setSelected(today)}}>Dzisiaj</button><button type="button" aria-label="Następny miesiąc" onClick={()=>change(1)}><ChevronRight size={17}/></button></div></div>
 <div className={styles.calendarGrid}>{['Pon','Wt','Śr','Czw','Pt','Sob','Nd'].map(d=><span className={styles.weekday} key={d}>{d}</span>)}{dates.map(d=>{const events=byDate.get(d)||[];return <button type="button" key={d} aria-label={d+', liczba terminów: '+events.length} aria-current={d===today?'date':undefined} aria-pressed={selected===d} className={[styles.day,d.slice(0,7)!==month?styles.otherMonth:'',d===today?styles.today:'',d===selected?styles.chosen:''].join(' ')} onClick={()=>{setSelected(d);setMonth(d.slice(0,7))}}><strong>{Number(d.slice(8))}</strong>{!compact&&<span className={styles.dayEvents}>{events.slice(0,2).map((t,i)=><span className={styles.dayEvent} key={i}><i className={eventColor(t.label)}/><span>{t.item.data.title}</span></span>)}</span>}<span className={styles.dots}>{Array.from(new Set(events.map(t=>t.label))).map(label=><i key={label} className={eventColor(label)}/>)}</span>{!compact&&events.length>2&&<small>+{events.length-2}</small>}</button>})}</div>
 <div className={styles.legend}><span><i className={styles.production}/> Realizacja</span><span><i className={styles.contactDot}/> Kontakt</span><span><i className={styles.noteDot}/> Notatka</span></div>
 </div>
 <div className={styles.calendarAgenda}>
 <div className={styles.heading}><div><h2 className={styles.calendarDate}>{dayFormat.format(new Date(selected+'T00:00:00Z'))}</h2><p>{daily.length?daily.length+' zaplanowanych':'Plan dnia'}</p></div><button type="button" title="Dodaj termin" onClick={()=>onAdd(selected)}><Plus size={16}/> <span>Dodaj</span></button></div>
 <div className={compact?styles.miniAgenda:styles.agendaList}>{daily.length?daily.map((t,i)=><button type="button" className={styles.agendaEvent} key={t.item.kind+'-'+t.item.id+'-'+i} onClick={()=>onOpen(t.item)}><i className={eventColor(t.label)}/><span><strong>{t.item.data.title}</strong><small>{t.label}{t.client?' · '+t.client:''}</small></span><ChevronRight size={14}/></button>):<div className={styles.calendarEmpty}><CalendarDays size={20}/><p>Brak terminów tego dnia.</p></div>}</div>
 {!compact&&<details><summary>Wszystkie terminy ({tasks.length})</summary>{tasks.map((t,i)=><button type="button" className={styles.agendaEvent} key={t.item.kind+'-'+t.item.id+'-'+i} onClick={()=>onOpen(t.item)}><i className={eventColor(t.label)}/><span><strong>{t.item.data.title}</strong><small className={t.date<today?styles.overdue:styles.muted}>{t.date} · {t.label}{t.client?' · '+t.client:''}</small></span><ChevronRight size={14}/></button>)}</details>}
 </div></div>
}
