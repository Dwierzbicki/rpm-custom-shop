'use client';
import {useState} from 'react';
import {CarFront,Plus} from 'lucide-react';
import GarageSetups from './GarageSetups';
import {VEHICLE_LIMIT,type GarageVehicle,type VehicleInput} from '../lib/garage-vehicle';
const empty={make:'',model:'',engine:'',year:'',currentPower:'',targetPower:''};
type Draft=typeof empty;
export default function GarageVehicles({vehicles,parts,onChanged,disabled=false}:{vehicles:GarageVehicle[];parts:{key:string;item:{name:string;sku:string;qty:number}}[];onChanged:()=>void;disabled?:boolean}){
 const [selected,setSelected]=useState<string|null>(null);
 const selectedVehicle=vehicles.find(v=>v.id===selected);
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState<Draft>(empty),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 function begin(v?:GarageVehicle){setEditing(v?.id??'new');setDraft(v?{make:v.make,model:v.model,engine:v.engine,year:String(v.year??''),currentPower:String(v.currentPower??''),targetPower:String(v.targetPower??'')}:empty);setError('');setNotice('')}
 async function mutate(body:Record<string,unknown>){
  if(busy||disabled)return;setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/account/vehicles',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
   if(r.status===401){location.replace('/login');return}
   if(!r.ok)throw Error((await r.json()).error||'Błąd zapisu.');
   setEditing(null);setNotice('Zapisano zmiany w garażu.');onChanged();
  }catch(e){setError(e instanceof Error?e.message:'Błąd zapisu.')}finally{setBusy(false)}
 }
 function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const n=(s:string)=>s===''?null:Number(s);const vehicle:VehicleInput={make:draft.make,model:draft.model,engine:draft.engine,year:n(draft.year),currentPower:n(draft.currentPower),targetPower:n(draft.targetPower)};void mutate({action:editing==='new'?'create':'update',id:editing,vehicle})}
 const fields=[{key:'make',label:'Marka',maxLength:60,required:true},{key:'model',label:'Model / generacja',maxLength:80,required:true},{key:'engine',label:'Silnik / kod silnika',maxLength:80},{key:'year',label:'Rok produkcji',min:1886,max:new Date().getUTCFullYear()+1},{key:'currentPower',label:'Aktualna moc (KM)',min:1,max:5000},{key:'targetPower',label:'Docelowa moc (KM)',min:1,max:5000}] as const;
 return <section className="rpm-garage-vehicles" aria-label="Moje samochody"><header className="rpm-garage-title"><div><h3>Moje samochody</h3><p className="rpm-account-muted">Zapisz swoje pojazdy i cele modyfikacji.</p></div><button type="button" className="primary" disabled={busy||disabled||editing!==null||vehicles.length>=VEHICLE_LIMIT} onClick={()=>begin()}><Plus size={18}/> Dodaj samochód</button></header>
 {error&&<p role="alert" className="rpm-auth-alert rpm-auth-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 {!vehicles.length&&editing===null&&<div className="rpm-account-empty"><CarFront size={34}/><h4>Nie masz jeszcze samochodów</h4><p>Dodaj pierwszy pojazd do swojego garażu.</p></div>}
 <div className="rpm-garage-grid">{vehicles.map(v=><article className="rpm-garage-car" key={v.id}><CarFront size={25}/><h4>{v.make} {v.model}</h4><p>{[v.engine,v.year].filter(Boolean).join(' · ')||'Brak dodatkowych danych'}</p><dl><div><dt>Aktualna moc</dt><dd>{v.currentPower===null?'—':v.currentPower+' KM'}</dd></div><div><dt>Cel</dt><dd>{v.targetPower===null?'—':v.targetPower+' KM'}</dd></div></dl><div className="rpm-account-item-actions"><button type="button" className="outline" disabled={busy||disabled||editing!==null} onClick={()=>begin(v)}>Edytuj</button><button type="button" className="outline" disabled={busy||disabled||editing!==null} aria-pressed={selected===v.id} onClick={()=>setSelected(old=>old===v.id?null:v.id)}>Konfiguracje silnika</button><button type="button" className="outline" disabled={busy||disabled||editing!==null} onClick={()=>{if(confirm('Usunąć ten samochód, wszystkie jego wersje konfiguracji i prywatne pomiary? Zapisane części pozostaną w garażu.'))void mutate({action:'delete',id:v.id})}}>Usuń samochód</button></div></article>)}</div>
 {editing!==null&&<form className="rpm-account-form rpm-garage-form" onSubmit={submit}><h4>{editing==='new'?'Nowy samochód':'Edytuj samochód'}</h4><div className="rpm-garage-grid">{fields.map(f=><label key={f.key}>{f.label}<input value={draft[f.key]} onChange={e=>setDraft(old=>({...old,[f.key]:e.target.value}))} type={'min' in f?'number':'text'} min={'min' in f?f.min:undefined} max={'max' in f?f.max:undefined} step={'min' in f?1:undefined} maxLength={'maxLength' in f?f.maxLength:undefined} required={'required' in f&&f.required}/></label>)}</div><p className="rpm-account-muted">Wymagane są tylko marka i model. Nie wpisuj VIN ani danych osobowych. Moc ma charakter deklaratywny.</p><div className="rpm-account-item-actions"><button className="primary" disabled={busy||disabled}>Zapisz samochód</button><button type="button" className="outline" disabled={busy} onClick={()=>{setEditing(null);setError('')}}>Anuluj</button></div></form>}
 {selectedVehicle&&editing===null&&<GarageSetups key={selectedVehicle.id} vehicle={selectedVehicle} parts={parts}/>}
 </section>
}
