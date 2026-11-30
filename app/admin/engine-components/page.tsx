'use client';
import {useEffect,useState} from 'react';
import {validateComponents,type ComponentRow,type ComponentKind,type EngineFamily} from '../../lib/engine-components';
const kindNames={crank:'Wał',rod:'Korbowód',piston:'Tłok'};
export default function Page(){
 const [rows,setRows]=useState<ComponentRow[]>([]),[busy,setBusy]=useState(true),[ready,setReady]=useState(false),[note,setNote]=useState(''),[family,setFamily]=useState<EngineFamily>('BMW M50/M52/M54'),[kind,setKind]=useState<ComponentKind>('crank');
 async function reload(){setBusy(true);setNote('');try{const r=await fetch('/api/admin/engine-components',{cache:'no-store'});const d=await r.json();if(!r.ok||!validateComponents(d.rows))throw Error(d.error||'Błąd odczytu');setRows(d.rows);setReady(true)}catch(e){setReady(false);setNote(e instanceof Error?e.message:'Błąd')}finally{setBusy(false)}}
 useEffect(()=>{void reload()},[]);
 const update=(id:string,v:Partial<ComponentRow>)=>setRows(prev=>prev.map(r=>r.id===id?{...r,...v}:r));
 async function save(){if(!validateComponents(rows)){setNote('Sprawdź zakresy, etykiety, źródła oraz wartości liczbowe.');return}setBusy(true);try{const r=await fetch('/api/admin/engine-components',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(rows)});const d=await r.json();if(!r.ok)throw Error(d.error||'Błąd zapisu');setNote('Zapisano '+d.count+' pozycji.')}catch(e){setNote(e instanceof Error?e.message:'Błąd')}finally{setBusy(false)}}
 return <main className="admin-page"><div className="admin-top"><div><span className="eyebrow">MOTOLAB / ENGINE GEOMETRY</span><h1>Baza komponentów silnika</h1><p>Wymiary referencyjne i pomiary. Nie jest to katalog potwierdzonej kompatybilności.</p></div><div className="admin-toolbar"><button className="outline" disabled={busy} onClick={()=>{if(window.confirm('Wczytać ponownie dane z bazy? Niezapisane zmiany zostaną utracone.'))void reload()}}>Odśwież</button><button disabled={busy||!ready} onClick={()=>void save()}>Zapisz katalog</button></div></div>
 <p role="status">{note|| (busy?'Ładowanie…':'Pozycji: '+rows.length)}</p>
 <div style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'end',margin:'16px 0'}}><label>Rodzina <select value={family} onChange={e=>setFamily(e.target.value as EngineFamily)}><option>BMW M50/M52/M54</option><option>Toyota 2JZ</option></select></label><label>Typ <select value={kind} onChange={e=>setKind(e.target.value as ComponentKind)}>{Object.entries(kindNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><button className="outline" disabled={busy||!ready} onClick={()=>setRows(r=>[...r,{id:crypto.randomUUID(),family,kind,label:'Nowa część',dimension:kind==='crank'?75:kind==='rod'?135:32,bore:null,volume:null,source:'',status:'unverified',note:''}])}>+ Dodaj komponent</button></div>
 <div style={{display:'grid',gap:12}}>{rows.filter(r=>r.family===family&&r.kind===kind).map(r=><article key={r.id} style={{padding:16,border:'1px solid #48515d',borderRadius:8}}>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12}}>
 <label>Nazwa<input value={r.label} onChange={e=>update(r.id,{label:e.target.value})}/></label>
 <label>{kind==='crank'?'Skok [mm]':kind==='rod'?'Oś–oś [mm]':'CH [mm]'}<input type="number" step="0.01" value={Number.isFinite(r.dimension)?r.dimension:''} onChange={e=>update(r.id,{dimension:e.target.valueAsNumber})}/></label>
 {kind==='piston'&&<><label>Średnica cylindra [mm]<input type="number" step="0.01" value={r.bore??''} onChange={e=>update(r.id,{bore:e.target.value===''?null:e.target.valueAsNumber})}/></label><label>Denko [cm³] (+ wklęsłe)<input type="number" step="0.01" value={r.volume??''} onChange={e=>update(r.id,{volume:e.target.value===''?null:e.target.valueAsNumber})}/></label></>}
 <label>Status<select value={r.status} onChange={e=>update(r.id,{status:e.target.value as ComponentRow['status']})}><option value="unverified">Niezweryfikowane</option><option value="reference">Referencja</option><option value="measured">Pomiar</option></select></label>
 <label>Źródło / identyfikacja pomiaru<input value={r.source} onChange={e=>update(r.id,{source:e.target.value})}/></label>
 <label>Uwagi<textarea value={r.note} onChange={e=>update(r.id,{note:e.target.value})}/></label>
 </div><button className="outline" style={{marginTop:10}} disabled={busy} onClick={()=>{if(window.confirm('Usunąć tę pozycję z katalogu?'))setRows(prev=>prev.filter(x=>x.id!==r.id))}}>Usuń</button></article>)}</div>
 <p>Zmiany publikują wymiary w Stroker Builderze po zapisaniu. W źródle nie umieszczaj danych prywatnych.</p>
 </main>
}
