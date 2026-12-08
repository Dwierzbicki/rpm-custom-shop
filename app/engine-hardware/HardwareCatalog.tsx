'use client';
import {useRef,useState} from 'react';
import {ChevronRight,FileText,ShoppingCart,PackageCheck} from 'lucide-react';
import MotoLabNavigation from '../components/storefront/MotoLabNavigation';
import {useStorefrontLanguage} from '../components/storefront/hooks/useStorefrontLanguage';
import {families,type Part,type Diagram} from './catalog';
import type {Profile} from './release';
import {hardwareReportHref} from './report-data';
import {kitCategoryIds,kitSections} from './kit-selection';
import {addHardwareKitToCart} from './kit-cart';
import type {KitOffer} from './kit-offers';
import {money} from '../data';
import '../motolab/motolab.css';
import './hardware.css';

export default function HardwareCatalog({catalogParts,catalogDiagrams,profiles,revision,kitOffers}:{catalogParts:Part[];catalogDiagrams:Diagram[];profiles:Profile[];revision:string|null;kitOffers:KitOffer[]}){
 const {lang}=useStorefrontLanguage(),en=lang==='en',language=en?'en':'pl',tr=(pl:string,english:string)=>en?english:pl;
 const [engine,setEngine]=useState('M54B30'),[profileId,setProfileId]=useState(profiles.find(p=>p.engine==='M54B30')?.id??'');
 const [selected,setSelected]=useState<string[]>(()=>[...kitCategoryIds]);
 const [activeGroup,setActiveGroup]=useState(kitCategoryIds[0]);
 const profileOptions=profiles.filter(p=>p.engine===engine),effectiveProfile=profileOptions.find(p=>p.id===profileId)??profileOptions[0];
 const diagrams=catalogDiagrams.filter(d=>d.engine===engine&&(!revision||d.profileId===effectiveProfile?.id));
 const groups=!revision&&engine==='M54B30'?kitSections(diagrams,catalogParts):[];
 const active=groups.find(g=>g.id===activeGroup)??groups[0];
 const activeRows=active?.sections.flatMap(({connection,diagram,rows})=>rows.map(row=>({...row,connection,diagram})))??[];
 const reviews=active?.sections.filter(s=>s.connection.review||s.rows.length===0)??[];
 const isFull=selected.length===kitCategoryIds.length;
 const fullHref=hardwareReportHref(engine,revision?effectiveProfile?.id??'':'',language);
 const selectedHref=hardwareReportHref(engine,'',language,selected);
 const [adding,setAdding]=useState(false),[cartError,setCartError]=useState('');
 const addLock=useRef(false);
 const selectedOffers=kitOffers.filter(o=>selected.includes(o.categoryId));
 const canAdd=selected.length>0&&selectedOffers.length===selected.length&&!adding;
 const total=selectedOffers.reduce((sum,o)=>sum+o.price,0);
 async function addKit(){if(!canAdd||addLock.current)return;addLock.current=true;setAdding(true);setCartError('');try{await addHardwareKitToCart(selected,selectedOffers);window.location.assign('/koszyk')}catch{setCartError(tr('Nie udało się dodać całego zestawu. Sprawdź dostępność i ceny, odśwież stronę.','Could not add the entire kit. Check prices and availability, refresh the page.'));addLock.current=false;setAdding(false)}}
 function toggle(id:string){setSelected(old=>kitCategoryIds.filter(x=>x===id?!old.includes(x):old.includes(x)))}
 function changeEngine(next:string){setEngine(next);setProfileId(profiles.find(p=>p.engine===next)?.id??'');setSelected([...kitCategoryIds]);setActiveGroup(kitCategoryIds[0])}
 return <main className="rpm-lab eh">
 <nav className="rpm-lab-breadcrumb" aria-label={tr('Ścieżka nawigacji','Breadcrumb')}><a href="/">{tr('Strona główna','Home')}</a> / <a href="/#rpm-motolab">MotoLab</a> / Engine Hardware</nav>
 <MotoLabNavigation active="hardware"/>
 <header className="rpm-lab-hero eh-hero eh-engine-header">
  <div><span className="rpm-lab-kicker">RPM CUSTOM / ENGINE HARDWARE</span><h1>{engine.startsWith('2JZ')?'Toyota':'BMW'} <span>{engine}</span></h1><p>{tr('Zestawy montażowe silnika','Engine hardware kits')}</p></div>
  <div className="eh-engine-controls"><label>{tr('Silnik','Engine')}<select value={engine} disabled={adding} onChange={e=>changeEngine(e.target.value)}>{families.filter(f=>revision||f.name==='BMW M54').map(f=><optgroup key={f.name} label={f.name}>{f.versions.filter(v=>revision||v==='M54B30').map(v=><option key={v}>{v}</option>)}</optgroup>)}</select></label>
  {revision&&<label>{tr('Wariant pojazdu','Vehicle profile')}<select value={effectiveProfile?.id??''} onChange={e=>setProfileId(e.target.value)}>{profileOptions.map(p=><option key={p.id} value={p.id}>{p.vehicle} · {p.market} · {p.production}</option>)}</select></label>}</div>
 </header>
 {groups.length>0?<><div className="eh-preview-note" role="note">{tr('Dane techniczne mają charakter referencyjny. Do sprzedaży dopuszczamy wyłącznie zatwierdzone zestawy kategorii.','Technical data is reference-only. Only approved category kits are available for purchase.')}</div>
 <div className="eh-catalog-layout">
  <nav className="eh-panel eh-catalog-nav" aria-label={tr('Kategorie zestawu','Kit categories')}>
   <div className="eh-catalog-nav-head"><h2>{tr('Kategorie','Categories')}</h2><span>{selected.length}/{groups.length}</span></div>
   <p>{tr('Kliknij nazwę, aby zobaczyć zawartość. Zaznacz pole, aby dodać całą kategorię do zestawu.','Click the name to view contents. Check the box to include the whole category.')}</p>
   <div className="eh-category-list">{groups.map(g=>{const checked=selected.includes(g.id);return <div key={g.id} className="eh-category-row" data-active={g.id===active?.id}>
    <input type="checkbox" checked={checked} disabled={adding} onChange={()=>toggle(g.id)} aria-label={tr('Uwzględnij: ','Include: ')+g.title[language]}/>
    <button type="button" className="eh-category-link" aria-current={g.id===active?.id?'true':undefined} onClick={()=>setActiveGroup(g.id)}><span>{g.title[language]}</span><ChevronRight size={17} aria-hidden="true"/></button>
   </div>})}</div>
   <div className="eh-selection-actions"><button type="button" disabled={adding||isFull} onClick={()=>setSelected([...kitCategoryIds])}>{tr('Zaznacz wszystkie','Select all')}</button><button type="button" disabled={adding||!selected.length} onClick={()=>setSelected([])}>{tr('Wyczyść','Clear')}</button></div>
  </nav>
  <section className="eh-panel eh-catalog-content" aria-labelledby="eh-active-title" key={active?.id}>
   <div className="eh-content-heading"><div><span className="eh-kicker">{tr('Zawartość kategorii','Category contents')}</span><h2 id="eh-active-title">{active?.title[language]}</h2></div><span className="eh-inclusion-state" data-included={selected.includes(active?.id??'')}>{selected.includes(active?.id??'')?tr('W zestawie','Included'):tr('Poza zestawem','Not included')}</span></div>
   <table className="eh-catalog-table"><colgroup><col className="eh-size-col"/><col/><col className="eh-qty-col"/></colgroup><thead><tr><th scope="col">{tr('Wymiar','Size')}</th><th scope="col">{tr('Element','Part')}</th><th scope="col">{tr('Ilość','Qty')}</th></tr></thead><tbody>
    {activeRows.map(({usage,part,connection,diagram})=><tr key={diagram!.id+':'+usage.position}>
     <td><strong className="eh-row-size">{part?.dimension||tr('Nieustalony','Pending')}</strong>{(!part?.dimension||part.dimensionStatus==='partial')&&<small className="eh-dimension-pending">{tr('Do weryfikacji','Pending verification')}</small>}</td>
     <td><span className="eh-part-name">{part?.name[language]??tr('Element referencyjny','Reference part')}</span><details className="eh-row-details"><summary>{tr('Szczegóły','Details')}</summary><div><small>{connection.title[language]}</small><small>{usage.location[language]}</small><small>OEM: {usage.oem}</small>{part?.catalogStatus==='discontinued'&&<small>{tr('Numer wycofany; zamiennik do potwierdzenia.','Discontinued; replacement pending.')}</small>}{usage.torque&&usage.torqueSource&&<small>{usage.torque} · {usage.torqueSource}</small>}{part?.technicalEvidence&&<small>{part.technicalEvidence}</small>}{diagram&&<a href={diagram.source} target="_blank" rel="noopener noreferrer">{tr('Źródło OEM ↗','OEM source ↗')}</a>}</div></details></td>
     <td className="eh-config-qty"><span className="eh-qty-inline">{usage.quantity}<small>{usage.quantityUnit==='set'?tr('kpl.','sets'):tr('szt.','pcs.')}</small></span></td>
    </tr>)}
    {!activeRows.length&&<tr><td colSpan={3}>{tr('Zawartość do potwierdzenia.','Contents pending verification.')}</td></tr>}
   </tbody></table>
   <p className="eh-table-note">{tr('Ilości katalogowe – nie są jeszcze zatwierdzonymi ilościami do zakupu.','Reference quantities – not yet approved purchasing quantities.')}</p>
   {reviews.length>0&&<details className="eh-config-details"><summary>{tr('Uwagi techniczne i brakujące dane','Technical notes and missing data')} ({reviews.length})</summary><ul>{reviews.map(({connection})=><li key={connection.id}><strong>{connection.title[language]}</strong><p>{connection.review?.note[language]??tr('Dane do potwierdzenia.','Data pending.')}</p>{connection.review&&<a href={connection.review.source} target="_blank" rel="noopener noreferrer">{tr('Źródło ↗','Source ↗')}</a>}</li>)}</ul></details>}
  </section>
  <aside className="eh-panel eh-config-summary">
   <div className="eh-summary-title"><PackageCheck size={21} aria-hidden="true"/><h2>{tr('Twój zestaw','Your kit')}</h2></div>
   <strong className="eh-summary-count">{selected.length} / {groups.length} <small>{tr('kategorii','categories')}</small></strong>
   <p>{isFull?tr('Wszystkie kategorie','All categories'):selected.length?tr('Zestaw indywidualny','Custom kit'):tr('Wybierz przynajmniej jedną kategorię.','Select at least one category.')}</p>
   <p className="eh-summary-price">{selected.length>0&&selectedOffers.length===selected.length?money(total):tr('Cena nieustalona','Price not set')}</p>
   <button className="eh-cta" type="button" disabled={!canAdd} onClick={()=>void addKit()}><ShoppingCart size={17} aria-hidden="true"/>{adding?tr('Dodawanie…','Adding…'):tr('Dodaj do koszyka','Add to cart')}</button>
   {selected.length>0&&<a className="eh-pdf" href={selectedHref} target="_blank" rel="noopener noreferrer"><FileText size={17} aria-hidden="true"/>{tr('Zestawienie PDF','PDF report')}</a>}
   {selected.length>0&&selectedOffers.length!==selected.length&&<small className="eh-summary-note">{tr('Nie wszystkie wybrane zestawy mają aktywną, zatwierdzoną ofertę.','Not all selected kits have an active approved offer.')}</small>}
   {cartError&&<p role="alert">{cartError}</p>}
  </aside>
 </div>
 <details className="eh-scope"><summary>{tr('Zakres i źródła katalogu','Catalogue scope and sources')}</summary><p>{tr('Sam M54B30 bez osprzętu i kolektorów. Dane referencyjne z różnych wariantów produkcyjnych E46 330i; ilości nie są sumowane. Przewód olejowy ujęto w VANOS, nie doliczamy go w smarowaniu.','M54B30 core only, excluding accessories and manifolds. Mixed E46 330i production references; quantities are not summed. Oil feed line is included under VANOS, not counted again in lubrication.')}</p></details>
 </>:<section className="eh-panel"><h2>{tr('Zestawienie silnika','Engine report')}</h2><p>{tr('Kategorie sprzedażowe tego wariantu wymagają osobnego zatwierdzenia.','Sales categories for this variant require separate approval.')}</p>{diagrams.length>0&&<a className="eh-pdf" href={fullHref} target="_blank" rel="noopener noreferrer">{tr('Zobacz zestawienie PDF','View PDF report')}</a>}</section>}
 </main>
}
