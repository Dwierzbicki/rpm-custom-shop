'use client';
import {useState} from 'react';
import {productionTemplates,getTemplate,readSpec,readChecks} from '../../lib/office-production';
import styles from './office.module.css';
export default function ProductionFields({data,onChange,checklist=false}:{data:Record<string,string>;onChange:(patch:Record<string,string>)=>void;checklist?:boolean}){
 const [expanded,setExpanded]=useState(!!data.template),t=getTemplate(data.template),spec=readSpec(data.specification),checks=readChecks(data.checklist);
 function select(id:string){
  if(id===data.template)return;
  if(data.template&&(Object.keys(spec).length||checks.length)&&!window.confirm('Zmienić szablon i usunąć jego dotychczasowe parametry?'))return;
  const next=getTemplate(id);
  onChange({template:id,specification:'{}',checklist:'[]',...(next&&!data.title?.trim()?{title:next.label}:{})});
 }
 return <div className={styles.productionFields}><button type="button" className={styles.productionToggle} aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)}>{t?'Szablon: '+t.label:'Szablon produkcyjny (opcjonalnie)'} <span>{expanded?'−':'+'}</span></button>
 {expanded&&<div className={styles.productionBody}><div className={styles.productionChoices}>{productionTemplates.map(x=><button type="button" key={x.id} aria-pressed={x.id===t?.id} onClick={()=>select(x.id)}>{x.label}</button>)}</div>{t&&<><button type="button" onClick={()=>select('')}>Bez szablonu</button><div className={styles.form}>{t.fields.map(f=><label key={f}>{f}<input maxLength={500} value={spec[f]||''} onChange={e=>onChange({specification:JSON.stringify({...spec,[f]:e.target.value})})}/></label>)}</div>{checklist&&<div className={styles.productionChecks}><strong>Etapy realizacji · {checks.length}/{t.checks.length}</strong>{t.checks.map(c=><label key={c}><input type="checkbox" checked={checks.includes(c)} onChange={e=>onChange({checklist:JSON.stringify(e.target.checked?[...checks,c]:checks.filter(x=>x!==c))})}/>{c}</label>)}</div>}</>}</div>}</div>
}
