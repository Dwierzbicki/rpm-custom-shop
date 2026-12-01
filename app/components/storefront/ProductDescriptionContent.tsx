import {formatProductDescription,productDescriptionPreview,splitDescriptionSections,specificationRows,type DescriptionSection} from '../../lib/product-description-format';
import {AlertTriangle,CarFront,Package,ScanBarcode,ListChecks} from 'lucide-react';
import '../../styles/product-description-format.css';
function Section({section}:{section:DescriptionSection}){
 const {kind,title,items}=section;
 const Icon=kind==='notes'?AlertTriangle:kind==='fitment'?CarFront:kind==='contents'?Package:kind==='oe'?ScanBarcode:ListChecks;
 const rows=kind==='specs'?specificationRows(items):null;
 const content=rows?<dl className="rpm-description-spec-table">{rows.map((row,i)=><div key={i}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>:<ul className={'rpm-description-section-list is-'+kind}>{items.map((item,i)=><li key={i}>{item}</li>)}</ul>;
 return <section className={'rpm-description-section is-'+kind}><h3><Icon size={18} aria-hidden="true"/>{title}<span className="rpm-description-count">{items.length}</span></h3>{items.length>8&&kind!=='notes'?<details><summary>Pokaż wszystkie ({items.length})</summary>{content}</details>:content}</section>;
}
export default function ProductDescriptionContent({description,name,sku,preview=false,mode='all'}:{description:string;name?:string;sku?:string;preview?:boolean;mode?:'all'|'prose'|'sections'}){
 const {narrative,sections}=splitDescriptionSections(formatProductDescription(description,name,sku));
 const blocks=preview?productDescriptionPreview(narrative).blocks:narrative;
 if((mode==='sections'&&!sections.length)||(mode==='prose'&&!blocks.length))return null;
 return <div className={'rpm-description-formatted'+(preview?' is-preview':'')+(mode==='sections'?' is-structured':'')}>{mode!=='sections'&&blocks.map((block,i)=>block.kind==='heading'?<h3 key={i}>{block.text}</h3>:block.kind==='list'?<ul key={i} className={block.items.length>=4?'is-feature-grid':''}>{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>:<p key={i} className={i===0?'rpm-description-lead':undefined}>{block.text}</p>)}{mode!=='prose'&&sections.length>0&&<div className="rpm-description-sections">{sections.map((section,i)=><Section key={i} section={section}/>)}</div>}</div>
}
