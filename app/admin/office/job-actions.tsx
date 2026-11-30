'use client';
import {useState,useRef,useEffect} from 'react';
import {ArrowLeft,Wallet,CalendarDays,Mic,NotebookPen,CheckCircle2,Phone,MessageSquare,Pencil,Clock3,Check,Car,Mail,Camera,Package,Copy,ListChecks,Pin,PinOff} from 'lucide-react';
import styles from './office.module.css';
import {getTemplate,readSpec,readChecks} from '../../lib/office-production';
import JobResources,{type ResourceView} from './job-resources';
type Data=Record<string,string>;
type Job={id:number;data:Data;client_id?:number};
export type JobOperation='payment'|'deadline'|'note';
type Props={job:Job;client?:{id:number;data:Data};statuses:string[];busy:boolean;error:string;initialNote?:string;initialResource?:ResourceView|null;onClose:()=>void;onEdit:()=>void;onVoice:()=>void;onContact:()=>void;onMove:(id:number,status:string)=>Promise<boolean>;onPatch:(job:Job,operation:JobOperation,data:Data)=>Promise<boolean>};
function nativeActivity(){return (window as Window & {webkit?:{messageHandlers?:{rpmOfficeActivity?:{postMessage:(data:Record<string,string>)=>void}}}}).webkit?.messageHandlers?.rpmOfficeActivity}
const money=(n:number)=>n.toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
function safeContact(raw:string){try{const u=new URL(raw);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
export default function JobActions({job,client,statuses,busy,error,initialNote,initialResource,onClose,onEdit,onVoice,onContact,onMove,onPatch}:Props){
 const [action,setAction]=useState<JobOperation|'status'|null>(initialNote?'note':null),[received,setReceived]=useState(''),[due,setDue]=useState(''),[dueTime,setDueTime]=useState('09:00'),[dueAlarm,setDueAlarm]=useState('15'),[notes,setNotes]=useState(initialNote||''),[next,setNext]=useState(job.data.status),[pending,setPending]=useState(false),[resources,setResources]=useState<ResourceView|null>(initialResource||null);
 const [native,setNative]=useState(false);
 useEffect(()=>{setNative(!!nativeActivity())},[]);
 const [copied,setCopied]=useState(false),[copyError,setCopyError]=useState(false);
 const actionForm=useRef<HTMLFormElement>(null);
 useEffect(()=>{if(action)actionForm.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[action]);
 const lock=useRef(false),d=job.data,closed=['Zakończone','Anulowane'].includes(d.status),phone=(client?.data.phone||'').replace(/[^+0-9]/g,''),profile=safeContact(client?.data.contact||''),email=client?.data.email,price=Number(d.price||0),paid=Number(d.deposit||0),balance=Math.max(0,price-paid),working=busy||pending;
 function start(kind:JobOperation|'status'){if(action===kind)return;if(action&&!window.confirm('Odrzucić niezapisane zmiany?'))return;setReceived('');setDue(d.due||'');setDueTime(d.dueTime||'09:00');setDueAlarm(d.dueAlarm||'15');setNotes('');setNext(d.status);setAction(kind)}
 const abandon=()=>{if(action&&!window.confirm('Odrzucić niezapisane zmiany?'))return;onClose()};
 const dateShortcut=(days:number)=>{const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const date=new Date(today+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+days);setDue(date.toISOString().slice(0,10))};
 async function save(){if(lock.current||working||!action)return;lock.current=true;setPending(true);try{
  if(action==='status'){if(next!==d.status){if(await onMove(job.id,next))setAction(null)}}
  else {const data:Data=action==='payment'?{received}:action==='deadline'?{due,dueTime,dueAlarm}:{notes};if(await onPatch(job,action,data))setAction(null)}
 }finally{lock.current=false;setPending(false)}}
 const openResources=(view:ResourceView)=>{if(action&&!window.confirm('Odrzucić niezapisane zmiany?'))return;setAction(null);setResources(view)};
 if(resources)return <JobResources jobId={job.id} title={d.title} price={d.price||''} initial={resources} onClose={()=>setResources(null)}/>;
 const template=getTemplate(d.template),spec=readSpec(d.specification),checks=readChecks(d.checklist);
 const valid=action==='payment'?/^\d{1,8}([.,]\d{1,2})?$/.test(received.trim())&&Number(received.replace(',','.'))>0:action==='note'?!!notes.trim():action==='status'?next!==d.status:true;
 return <div className={styles.overlay}><section className={styles.dialog+' '+styles.jobActionDialog} role="dialog" aria-modal="true" aria-label="Karta zlecenia"><div className={styles.heading}><div><small>RPM OFFICE / #{String(job.id).padStart(4,'0')}</small><h2>Karta zlecenia</h2></div><button type="button" disabled={working} onClick={abandon}><ArrowLeft size={17}/> Zamknij</button></div>
 <div className={styles.jobActionTitle}><h2>{d.title}</h2><p>{client?.data.name||'—'}{d.vehicle?' · '+d.vehicle:''}</p><span className={styles.status} data-tone={closed?'muted':d.status==='W trakcie'?'blue':'neutral'}>{d.status}</span></div>
 <div className={styles.jobActionMetrics}><div><small>Wartość</small><strong>{d.price?money(price):'Do wyceny'}</strong></div><div><small>Wpłacono</small><strong>{money(paid)}</strong></div><div><small>Do wpłaty</small><strong>{d.price?money(balance):'—'}</strong></div></div>
 <div className={styles.jobActionDate}><CalendarDays size={17}/><span>Termin: {d.due?d.due+' · '+(d.dueTime||'09:00'):'Nie ustalono'}</span>{d.followup&&d.followupDone!=='1'&&<small>Kontakt: {d.followup} · {d.followupTime||'09:00'}</small>}</div>
 {template&&<div className={styles.templateSummary}><strong>{template.label}</strong><small>Checklista: {checks.length}/{template.checks.length}</small><div className={styles.templateProgress}><span style={{width:100*checks.length/template.checks.length+'%'}}/></div>{Object.entries(spec).map(([k,v])=><div key={k}><small>{k}</small><span>{v}</span></div>)}<button type="button" disabled={working} onClick={()=>{if(!action||window.confirm('Odrzucić niezapisane zmiany?'))onEdit()}}><ListChecks size={17}/> Specyfikacja i checklista</button></div>}
 {native&&<div className={styles.actions}><button type="button" disabled={working||closed} onClick={()=>nativeActivity()?.postMessage({action:'pin',status:d.status,due:d.due||''})}><Pin size={18}/> Przypnij na wyspie</button><button type="button" disabled={working} onClick={()=>nativeActivity()?.postMessage({action:'end'})}><PinOff size={18}/> Zdejmij z wyspy</button></div>}
 <div className={styles.jobActionGrid}>
 <button type="button" disabled={working} onClick={()=>openResources('photo')}><Camera size={23}/><span>Zdjęcia</span></button>
 <button type="button" disabled={working} onClick={()=>openResources('material')}><Package size={23}/><span>Materiały</span></button>
 <button type="button" disabled={working} onClick={()=>openResources('cost')}><Wallet size={23}/><span>Koszty</span></button>
 <button type="button" disabled={working||d.status==='Anulowane'} onClick={()=>start('payment')}><Wallet size={23}/><span>Wpłata</span></button>
 <button type="button" disabled={working||closed} onClick={()=>start('deadline')}><CalendarDays size={23}/><span>Termin</span></button>
 <button type="button" disabled={working} onClick={()=>start('status')}><CheckCircle2 size={23}/><span>Status</span></button>
 <button type="button" disabled={working} onClick={()=>start('note')}><NotebookPen size={23}/><span>Notatka</span></button>
 <button type="button" disabled={working} onClick={()=>{if(!action||window.confirm('Odrzucić niezapisane zmiany?'))onVoice()}}><Mic size={23}/><span>Notatka AI</span></button>
 <button type="button" disabled={working||!client} onClick={()=>{if(!action||window.confirm('Odrzucić niezapisane zmiany?'))onContact()}}><MessageSquare size={23}/><span>Zapisz rozmowę</span></button>
 {phone&&<a href={'tel:'+phone}><Phone size={23}/><span>Zadzwoń</span></a>}
 {profile&&<a href={profile} target="_blank" rel="noopener noreferrer"><MessageSquare size={23}/><span>Profil klienta</span></a>}
 {email&&<a href={'mailto:'+email}><Mail size={23}/><span>E-mail</span></a>}
 <button type="button" disabled={working} onClick={async()=>{try{await navigator.clipboard.writeText([d.title,client?.data.name,d.vehicle,...Object.entries(spec).map(([k,v])=>k+': '+v),d.price?'Cena: '+money(price):'',d.notes].filter(Boolean).join('\n'));setCopied(true)}catch{setCopied(false);setCopyError(true)}}}><Copy size={23}/><span>{copied?'Skopiowano':'Kopiuj dane'}</span></button>
 <button type="button" disabled={working} onClick={()=>{if(!action||window.confirm('Odrzucić niezapisane zmiany?'))onEdit()}}><Pencil size={23}/><span>Edytuj wszystko</span></button></div>
 {copyError&&<p role="alert" className={styles.error}>Nie udało się skopiować danych.</p>}
 {error&&<p role="alert" className={styles.error}>{error}</p>}
 {action&&<form ref={actionForm} className={styles.jobActionForm} onSubmit={e=>{e.preventDefault();void save()}}><h2>{action==='payment'?'Dodaj otrzymaną wpłatę':action==='deadline'?'Termin realizacji':action==='note'?'Dopisz notatkę':'Zmień status'}</h2>
 {action==='payment'&&<><label>Kwota otrzymana (PLN)<input inputMode="decimal" required value={received} onChange={e=>setReceived(e.target.value)} placeholder="0,00"/></label>{d.price&&balance>0&&<button type="button" onClick={()=>setReceived(balance.toFixed(2))}>Całe pozostałe saldo: {money(balance)}</button>}<small>Kwota zostanie dodana do już otrzymanych wpłat, nie zastąpi ich.</small></>}
 {action==='deadline'&&<><label>Data<input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label><div className={styles.quickDateActions}>{[['Dzisiaj',0],['Jutro',1],['Za tydzień',7]].map(([label,days])=><button type="button" key={label} onClick={()=>dateShortcut(Number(days))}>{label}</button>)}</div>{due&&<><label>Godzina<input type="time" required value={dueTime} onChange={e=>setDueTime(e.target.value)}/></label><label>Alert<select value={dueAlarm} onChange={e=>setDueAlarm(e.target.value)}>{[['none','Bez alertu'],['0','W momencie wydarzenia'],['15','15 min wcześniej'],['60','Godzinę wcześniej'],['1440','Dzień wcześniej'],['10080','Tydzień wcześniej']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></>}</>}
 {action==='note'&&<label>Treść<textarea rows={4} maxLength={5000} required value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Wpisz lub podyktuj notatkę…"/></label>}
 {action==='status'&&<label>Status<select value={next} onChange={e=>setNext(e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>}
 <div className={styles.actions}><button type="button" disabled={working} onClick={()=>setAction(null)}>Anuluj</button><button type="submit" className={styles.primary} disabled={working||!valid}><Check size={17}/>{working?'Zapisywanie…':'Zapisz'}</button></div></form>}
 {d.notes&&<details className={styles.jobActionNotes}><summary>Ustalenia i notatki</summary><p>{d.notes}</p></details>}
 </section></div>
}
