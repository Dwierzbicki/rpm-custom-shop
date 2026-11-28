import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {parts,diagrams,hasLicensedImage} from '../catalog';
import {getHardwareRelease} from '../release-loader';
import {buildHardwareReport} from '../report-data';
import {parseKitCategories} from '../kit-selection';
import PrintReportButton from './PrintReportButton';
import './report.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Engine Hardware – zestawienie części',robots:{index:false,follow:false}};
type Query={engine?:string|string[];profile?:string|string[];lang?:string|string[];groups?:string|string[]};
export default async function HardwareReportPage({searchParams}:{searchParams:Promise<Query>}){
 const q=await searchParams,check=getHardwareRelease(),release=check.ok?check.release:null;
 if(!release&&process.env.ENGINE_HARDWARE_PREVIEW!=='1')notFound();
 const engine=typeof q.engine==='string'?q.engine:'',profileId=typeof q.profile==='string'?q.profile:'';
 const en=q.lang==='en',tr=(pl:string,english:string)=>en?english:pl;
 const categoryIds=q.groups===undefined?undefined:typeof q.groups==='string'?parseKitCategories(q.groups):null;
 if(categoryIds===null)notFound();
 const report=buildHardwareReport({categoryIds,engine,profileId,revision:release?.revision??null,profiles:release?.profiles??[],parts:release?.parts??parts,diagrams:release?.diagrams??diagrams});
 if(!report)notFound();
 const language=en?'en':'pl',maker=engine.startsWith('2JZ')?'Toyota':'BMW';
 const date=new Intl.DateTimeFormat(en?'en-GB':'pl-PL',{dateStyle:'long',timeZone:'Europe/Warsaw'}).format(new Date());
 const pending=tr('Do weryfikacji','Pending verification');
 const technicalNotes=report.groups.flatMap(({diagram,rows})=>rows.filter(({usage,part})=>usage.mountingEvidence||(usage.torque&&usage.torqueSource)||usage.replacement||part?.technicalEvidence).map(({usage,part})=>({diagram,usage,part})));
 return <main className="ehr" lang={language}>
 <div className="ehr-actions"><div><a href="/engine-hardware">{tr('← Wróć do katalogu','← Back to catalogue')}</a><small>{tr('W oknie drukowania wybierz „Zapisz jako PDF”.','Choose Save as PDF in the print dialog.')}</small></div><PrintReportButton en={en}/></div>
 <div className="ehr-paper">
 <header className="ehr-header"><div className="ehr-header-top"><img className="ehr-logo" src="/optimized/report-logo.png" width={1024} height={350} alt="RPM Custom" loading="eager"/><div className="ehr-header-identity"><div className="ehr-brand">ENGINE HARDWARE</div><h1>{maker} {engine}</h1></div><div className="ehr-meta">{date}<span>{report.revision?tr('Wydanie ','Release ')+report.revision:tr('WERSJA ROBOCZA','DRAFT')}</span></div></div><p>{report.profile?[report.profile.vehicle,report.profile.market,report.profile.production].join(' · '):tr('E46 330i · sam silnik, bez osprzętu i kolektorów · różne profile źródłowe','E46 330i · core engine, no accessories or manifolds · mixed reference profiles')}</p>
 {report.categories.length>0&&<p className="ehr-selected">{report.categories.map(g=>g.title[language]).join(' · ')}</p>}
 <div className="ehr-stats"><span><strong>{report.groups.length}</strong> {tr('schematów','diagrams')}</span><span><strong>{report.uniqueOem}</strong> OEM</span><span><strong>{report.usageCount}</strong> {tr('pozycji katalogowych','catalogue rows')}</span></div></header>
 <div className="ehr-notice"><strong>{report.revision?tr('Zestawienie źródłowe','Source listing'):tr('KATALOG NIEKOMPLETNY – NIE JEST LISTĄ ZAKUPOWĄ','INCOMPLETE CATALOGUE – NOT A SHOPPING LIST')}</strong><p>{tr('Ilości są referencyjne; nie sumujemy ich między schematami. Dopasowanie, skład i wymiary wymagają potwierdzenia.','Quantities are reference values and are not added across diagrams. Fitment, contents and dimensions require confirmation.')}</p></div>
 {report.groups.map(({diagram,rows},i)=><section className="ehr-section" key={diagram.id}>
 <div className="ehr-section-heading"><h2><span>{String(i+1).padStart(2,'0')}</span> {diagram.title[language]}</h2><p className="ehr-section-meta">{diagram.vehicle} · <a href={diagram.source} target="_blank" rel="noopener noreferrer">{diagram.sourceId??diagram.id} ↗</a></p></div>
 {report.revision&&hasLicensedImage(diagram)&&diagram.image&&<img className="ehr-diagram" src={diagram.image.path} alt={diagram.title[language]}/>}
 <table><colgroup><col className="ehr-col-pos"/><col className="ehr-col-item"/><col className="ehr-col-qty"/><col/></colgroup><thead><tr><th>{tr('Poz.','Pos.')}</th><th>{tr('Wymiar / element','Size / part')}</th><th>{tr('Ilość','Qty')}</th><th>{tr('Miejsce montażu','Installation')}</th></tr></thead><tbody>
 {rows.map(({usage:u,part:p})=><tr key={u.position+':'+u.oem}><td>{u.position}</td><td><strong className="ehr-dimension">{p?.dimension||pending}</strong>{p?.dimensionStatus==='partial'&&<small className="ehr-warning">{tr('Wymiar niepełny','Partial dimension')}</small>}<span>{p?.name[language]??pending}</span><small className="ehr-oem">OEM: {u.oem}</small>{p?.catalogStatus==='discontinued'&&<small className="ehr-warning">{tr('Wycofany w źródle; następca niepotwierdzony','Discontinued in source; successor unverified')}</small>}</td><td className="ehr-qty"><span className="ehr-qty-inline">{u.quantity} <small>{u.quantityUnit==='set'?tr('kpl.','sets'):tr('szt.','pcs.')}</small></span></td><td>{u.location[language]}</td></tr>)}
 </tbody></table></section>)}
 {report.gaps.length>0&&<section className="ehr-gaps"><h2>{tr('Obszary do dalszej weryfikacji','Areas requiring further verification')}</h2><p>{report.gaps.reduce((n,g)=>n+g.items.length,0)} {tr('obszarów z listy kontrolnej. Pozostałe obszary mają dane częściowe; żaden licznik nie stanowi dowodu kompletności.','checklist areas. Other areas have partial data; counts do not prove completeness.')}</p>{report.gaps.map(g=><div key={g.id} className="ehr-gap-group"><h3>{g.title[language]} ({g.items.length})</h3><ul>{g.items.map(c=><li key={c.id}>{c.title[language]}</li>)}</ul></div>)}</section>}
 {report.reviewed.length>0&&<section className="ehr-gaps"><h2>{tr('Rozliczenie powtórzeń i przypadki szczególne','Overlap reconciliation and special cases')}</h2>{report.reviewed.map(c=><p key={c.id}><strong>{c.title[language]}:</strong> {c.review.note[language]} <a href={c.review.source}>{tr('Źródło','Source')}</a></p>)}</section>}
 {report.missingDimensions.length>0&&<section className="ehr-gaps"><h2>{tr('Lista elementów bez pełnego wymiaru','Parts with missing or partial dimensions')}</h2><p>{tr('Do pomiaru na właściwym wariancie silnika. Ilości źródłowe nie są sumą zakupową.','Measure on the correct engine variant. Reference quantities are not purchasing totals.')}</p><table><thead><tr><th>{tr('Element / OEM','Part / OEM')}</th><th>{tr('Ilość katalogowa','Catalogue quantity')}</th><th>{tr('Źródło i wariant','Source and variant')}</th></tr></thead><tbody>{report.missingDimensions.map(({usage,part,diagramId,source,vehicle})=><tr key={diagramId+':'+usage.position}><td><strong>{part?.name[language]??pending}</strong><small>{usage.oem}</small>{part?.dimension&&<small>{part.dimension}</small>}</td><td>{usage.quantity} {usage.quantityUnit==='set'?tr('kpl.','sets'):tr('szt.','pcs.')}</td><td>{vehicle}<small><a href={source}>{diagramId} / {usage.position}</a></small></td></tr>)}</tbody></table></section>}
 {technicalNotes.length>0&&<section className="ehr-gaps ehr-technical"><h2>{tr('Dodatkowe dane techniczne','Additional technical data')}</h2>{technicalNotes.map(({diagram,usage:u,part:p})=><div className="ehr-tech-entry" key={diagram.id+':'+u.position}><strong>{p?.name[language]??pending} · {u.oem} · {diagram.sourceId??diagram.id}/{u.position}</strong>{u.mountingEvidence&&<p>{tr('Dokładny montaż: ','Exact mounting: ')}{u.mountingEvidence}</p>}{u.torque&&u.torqueSource&&<p>{tr('Moment: ','Torque: ')}{u.torque} · {u.torqueSource}</p>}{u.replacement&&<p>{tr('Wymiana: ','Replacement: ')}{u.replacement==='always'?tr('Zawsze nowy','Always replace'):u.replacement==='inspect'?tr('Według instrukcji','Per instructions'):tr('Nie dotyczy','Not applicable')}</p>}{p?.technicalEvidence&&<p>{tr('Źródło techniczne: ','Technical evidence: ')}{p.technicalEvidence}</p>}</div>)}</section>}
 <footer>RPM CUSTOM · rpmcustom.pl · {tr('Dokument informacyjny – nie zastępuje instrukcji producenta.','Reference document – not a substitute for manufacturer instructions.')}</footer>
 </div></main>;
}
