'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Camera,Plus,Trash2,Package,Wallet,ImagePlus,Check,RefreshCw} from 'lucide-react';
import {materialStatuses,photoLimit} from '../../lib/office-job-resources';
import styles from './office.module.css';
export type ResourceView='photo'|'material'|'cost';
type Resource={id:number;kind:ResourceView;data:{title?:string;quantity?:string;unit?:string;status?:string;cents?:number;category?:string};created_at:string};
const money=(n:number)=>n.toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
async function compress(file:File):Promise<Blob>{
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight)throw Error('Nie można otworzyć zdjęcia');
  const ratio=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Nie można przygotować zdjęcia');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.78));
  if(!blob||blob.type!=='image/jpeg'||blob.size>2_000_000)throw Error('Nie udało się zmniejszyć zdjęcia');
  return blob;
 }finally{URL.revokeObjectURL(url)}
}
export default function JobResources({jobId,title,price,initial,onClose}:{jobId:number;title:string;price:string;initial:ResourceView;onClose:()=>void}){
 const [view,setView]=useState(initial),[items,setItems]=useState<Resource[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[name,setName]=useState(''),[qty,setQty]=useState('1'),[unit,setUnit]=useState('szt.'),[status,setStatus]=useState('Do kupienia'),[amount,setAmount]=useState(''),[category,setCategory]=useState('Materiał'),[preview,setPreview]=useState<number|null>(null);
 const lock=useRef(false),endpoint='/api/admin/office/job-resources?job='+jobId;
 const photoUrl=(id:number)=>endpoint+'&photo='+id;
 async function load(){const r=await fetch(endpoint,{cache:'no-store'});const v=await r.json();if(!r.ok)throw Error(v.error||'Błąd odczytu');setItems(v.items)}
 useEffect(()=>{load().then(()=>setLoading(false)).catch(e=>setError(e.message))},[jobId]);
 async function mutate(data:Record<string,unknown>|Blob){if(lock.current)return false;lock.current=true;setBusy(true);setError('');try{
 const photo=data instanceof Blob;
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':photo?'image/jpeg':'application/json'},body:data instanceof Blob?data:JSON.stringify(data)});
 const v=await r.json();if(!r.ok){if(r.status===409)await load();throw Error(v.error||'Błąd zapisu')}
 try{await load()}catch{setError('Zapisano, lecz nie odświeżono listy. Odśwież przed kolejnym zapisem.');setLoading(true)}
 return true;
 }catch(e){setError(e instanceof Error?e.message:'Błąd zapisu');return false}finally{lock.current=false;setBusy(false)}}
 const [preparing,setPreparing]=useState(false),working=busy||preparing;
 async function upload(file?:File){if(!file||working)return;setPreparing(true);setError('');try{const blob=await compress(file);await mutate(blob)}catch{setError('Nie można odczytać tego zdjęcia. Spróbuj zrobić zdjęcie aparatem lub wybrać JPEG.')}finally{setPreparing(false)}}
 const rows=items.filter(i=>i.kind===view),photos=items.filter(i=>i.kind==='photo'),total=items.filter(i=>i.kind==='cost').reduce((n,i)=>n+(i.data.cents||0),0)/100;
 const dirty=!!(name.trim()||amount.trim()||qty!=='1'||unit!=='szt.'||status!=='Do kupienia'||category!=='Materiał');
 function clear(){setName('');setAmount('');setQty('1');setUnit('szt.');setStatus('Do kupienia');setCategory('Materiał')}
 function changeView(next:ResourceView){if(next===view||working)return;if(dirty&&!window.confirm('Odrzucić niezapisany wpis?'))return;clear();setView(next);setPreview(null)}
 function close(){if(!working&&(!dirty||window.confirm('Odrzucić niezapisany wpis?')))onClose()}
 async function add(){if(await mutate({action:'add',kind:view,data:{title:name,quantity:qty,unit,status,amount,category}}))clear()}
 async function remove(id:number){if(window.confirm('Trwale usunąć ten wpis?')){if(await mutate({action:'delete',id}))setPreview(null)}}
 return <div className={styles.overlay}><section className={styles.dialog+' '+styles.resourceDialog} role="dialog" aria-modal="true" aria-label="Dokumentacja zlecenia">
 <div className={styles.heading}><div><small>#{String(jobId).padStart(4,'0')} · {title}</small><h2>Dokumentacja zlecenia</h2></div><button type="button" disabled={working} onClick={close}><ArrowLeft size={17}/> Wróć</button></div>
 <div className={styles.resourceTabs}>{([{k:'photo',label:'Zdjęcia',Icon:Camera},{k:'material',label:'Materiały',Icon:Package},{k:'cost',label:'Koszty',Icon:Wallet}] as const).map(({k,label,Icon})=><button type="button" key={k} aria-pressed={view===k} disabled={working} onClick={()=>changeView(k)}><Icon size={20}/>{label}<small>{items.filter(i=>i.kind===k).length}</small></button>)}</div>
 {error&&<p role="alert" className={styles.error}>{error}</p>}
 {loading?<div className={styles.actions}><button type="button" onClick={()=>{setError('');load().then(()=>setLoading(false)).catch(e=>setError(e.message))}}><RefreshCw size={17}/> Odśwież dokumentację</button></div>:<>
 {view==='photo'?<>
 <div className={styles.resourceUpload}>
 <label className={styles.resourceFile}><Camera size={24}/> Zrób zdjęcie<input aria-label="Zrób zdjęcie" type="file" accept="image/*" capture="environment" disabled={working||photos.length>=photoLimit} onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}}/></label>
 <label className={styles.resourceFile}><ImagePlus size={24}/> Z galerii<input aria-label="Wybierz zdjęcie z galerii" type="file" accept="image/*" disabled={working||photos.length>=photoLimit} onChange={e=>{void upload(e.target.files?.[0]);e.target.value=''}}/></label></div>
 <p className={styles.resourceHint}>{working?'Przygotowywanie / zapisywanie zdjęcia…':photos.length+' / '+photoLimit+' zdjęć · prywatne, automatycznie kompresowane'}</p>
 {preview!==null&&<div className={styles.resourcePreview}><img src={photoUrl(preview)} alt="Zdjęcie realizacji"/><div className={styles.actions}><button type="button" onClick={()=>setPreview(null)}>Zamknij podgląd</button><button type="button" disabled={working} onClick={()=>void remove(preview)}><Trash2 size={16}/> Usuń</button></div></div>}
 <div className={styles.resourcePhotos}>{rows.map(i=><button key={i.id} type="button" onClick={()=>setPreview(i.id)} aria-label={'Pokaż zdjęcie '+i.id}><img loading="lazy" src={photoUrl(i.id)} alt="Zdjęcie realizacji"/></button>)}</div>
 {!rows.length&&<p className={styles.resourceHint}>Nie ma jeszcze zdjęć. Dodaj pierwsze z aparatu.</p>}
 </>:<>
 {view==='cost'&&<div className={styles.jobActionMetrics}><div><small>Wartość</small><strong>{price?money(Number(price)):'Do wyceny'}</strong></div><div><small>Wpisane koszty</small><strong>{money(total)}</strong></div><div><small>Pozostało po kosztach</small><strong>{price?money(Number(price)-total):'—'}</strong></div></div>}
 {view==='cost'&&<p className={styles.resourceHint}>Różnica ceny i zapisanych wydatków, nie zysk księgowy. Kwoty wpisuj na tej samej podstawie netto lub brutto.</p>}
 <form className={styles.jobActionForm} onSubmit={e=>{e.preventDefault();void add()}}><h2>{view==='material'?'Dodaj materiał':'Dodaj poniesiony koszt'}</h2><label>{view==='material'?'Nazwa materiału':'Opis wydatku'}<input value={name} onChange={e=>setName(e.target.value)} required maxLength={200} placeholder={view==='material'?'Np. kolanko 42,4 × 3,2':'Np. flansze laser'}/></label>
 {view==='material'?<><div className={styles.resourcePair}><label>Ilość<input inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)} required maxLength={30}/></label><label>Jednostka<input value={unit} onChange={e=>setUnit(e.target.value)} maxLength={30}/></label></div><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>{materialStatuses.map(s=><option key={s}>{s}</option>)}</select></label></>:<><label>Kwota (PLN)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} required placeholder="0,00" maxLength={14}/></label><label>Rodzaj<select value={category} onChange={e=>setCategory(e.target.value)}><option>Materiał</option><option>Usługa zewnętrzna</option></select></label></>}
 <button type="submit" className={styles.primary} disabled={working||!name.trim()}><Plus size={18}/>{working?'Zapisywanie…':'Dodaj'}</button></form>
 <div className={styles.resourceList}>{rows.map(i=><article key={i.id}><div><strong>{i.data.title}</strong><small>{view==='material'?i.data.quantity+' '+i.data.unit:i.data.category}</small></div>{view==='material'?<select aria-label={'Status: '+i.data.title} value={i.data.status} disabled={working} onChange={e=>void mutate({action:'material-status',id:i.id,status:e.target.value,previous:i.data.status})}>{materialStatuses.map(s=><option key={s}>{s}</option>)}</select>:<strong>{money((i.data.cents||0)/100)}</strong>}<button type="button" disabled={working} aria-label={'Usuń: '+i.data.title} onClick={()=>void remove(i.id)}><Trash2 size={17}/></button></article>)}</div>
 {!rows.length&&<p className={styles.resourceHint}>Brak pozycji.</p>}
 {view==='material'&&<p className={styles.resourceHint}>Lista zapotrzebowania nie nalicza automatycznie kosztów. Rzeczywiste wydatki wpisz w Kosztach.</p>}
 </>}
 </>}
 </section></div>
}
