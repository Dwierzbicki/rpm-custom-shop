import {formatProductDescription,storefrontDescriptionPreview,splitDescriptionSections,specificationRows,withoutDisplayedSpecifications,isCautionNote,type DisplayFact,type DescriptionSection} from '../../lib/product-description-format';
import {orderProductFields} from '../../lib/pdp-specifications';
import {AlertTriangle,Info,CarFront,Package,ScanBarcode,ListChecks} from 'lucide-react';
import '../../styles/product-description-format.css';
function Section({section,category}:{section:DescriptionSection;category:string[]}){
 const {kind,title,items}=section;
 const warning=kind==='notes'&&items.some(isCautionNote);
 const Icon=kind==='notes'?(warning?AlertTriangle:Info):kind==='fitment'?CarFront:kind==='contents'?Package:kind==='oe'?ScanBarcode:ListChecks;
 const parsedRows=kind==='specs'?specificationRows(items):null;
 const rows=parsedRows?orderProductFields(parsedRows,category):null;
 const content=rows?<dl className="rpm-description-spec-table">{rows.map((row,i)=><div key={i}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>:<ul className={'rpm-description-section-list is-'+kind}>{items.map((item,i)=><li key={i}>{item}</li>)}</ul>;
 return <section className={'rpm-description-section is-'+kind+(warning?' is-caution':'')}><h3><Icon size={18} aria-hidden="true"/>{title}<span className="rpm-description-count">{items.length}</span></h3>{items.length>12&&kind!=='notes'&&kind!=='specs'?<details><summary>Pokaż wszystkie ({items.length})</summary>{content}</details>:content}</section>;
}
export default function ProductDescriptionContent({description,name,sku,preview=false,mode='all',shownSpecifications=[],category=[]}:{description:string;name?:string;sku?:string;preview?:boolean;mode?:'all'|'prose'|'sections';shownSpecifications?:DisplayFact[];category?:string[]}){
 const {narrative,sections:rawSections}=splitDescriptionSections(formatProductDescription(description,name,sku));
 const sectionOrder=['specs','fitment','contents','notes','oe'];
 const sections=withoutDisplayedSpecifications(rawSections,shownSpecifications).sort((a,b)=>sectionOrder.indexOf(a.kind)-sectionOrder.indexOf(b.kind));
 const blocks=preview?storefrontDescriptionPreview(narrative).blocks:narrative;
 if((mode==='sections'&&!sections.length)||(mode==='prose'&&!blocks.length))return null;
 return <div className={'rpm-description-formatted'+(preview?' is-preview':'')+(mode==='sections'?' is-structured':'')}>{mode!=='sections'&&blocks.map((block,i)=>block.kind==='heading'?<h3 key={i}>{block.text}</h3>:block.kind==='list'?<ul key={i} className={block.items.length>=4?'is-feature-grid':''}>{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>:<p key={i} className={i===0?'rpm-description-lead':undefined}>{block.text}</p>)}{mode!=='prose'&&sections.length>0&&<div className="rpm-description-sections">{sections.map((section,i)=><Section key={i} section={section} category={category}/>)}</div>}</div>
}
