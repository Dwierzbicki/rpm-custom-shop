'use client';
import {useEffect,useRef,useState} from 'react';
import {CalendarDays,RefreshCw} from 'lucide-react';
import styles from './office.module.css';
export default function ICloudSync({revision,result}:{revision:number;result:{status:string;count:number}|null}){
 const [status,setStatus]=useState('checking'),[count,setCount]=useState(0),[busy,setBusy]=useState(false);
 const wanted=useRef(0),running=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 async function sync(){
  wanted.current++;
  if(running.current)return;
  running.current=true;setBusy(true);
  try{
   do{
    const version=wanted.current;
    try{const r=await fetch('/api/admin/office/icloud',{method:'POST'});const v=await r.json();if(mounted.current){setStatus(v.status||'error');setCount(v.count||0)}}catch{if(mounted.current)setStatus('error')}
    if(version===wanted.current)break;
   }while(mounted.current);
  }finally{running.current=false;if(mounted.current)setBusy(false)}
 }
 useEffect(()=>{if(revision>0)void sync()},[revision]);
 useEffect(()=>{if(result){setStatus(result.status);setCount(result.count)}},[result]);
 const label=status==='synced'?'Zsynchronizowano: '+count+' wydarzeń':status==='disabled'?'Wymaga konfiguracji na Render':status==='calendar_missing'?'Utwórz jeden kalendarz RPM OFFICE w iCloud':status==='busy'?'Synchronizacja zajęta – ponów':status==='invalid_schedule'?'Nieprawidłowy termin w RPM Office (sprawdź zmianę czasu). Kalendarz nie został zmieniony.':status==='checking'?'Sprawdzanie połączenia…':'Błąd połączenia – ponów synchronizację';
 return <section className={styles.icloudBar}><CalendarDays size={20}/><div><strong>Apple Calendar / iCloud</strong><small role="status">{busy?'Synchronizacja…':label}</small></div><button type="button" disabled={busy||revision===0} onClick={()=>void sync()}><RefreshCw size={15}/> Synchronizuj</button></section>
}
