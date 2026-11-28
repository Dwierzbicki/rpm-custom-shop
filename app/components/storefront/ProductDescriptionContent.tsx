import {formatProductDescription,productDescriptionPreview} from '../../lib/product-description-format';
import '../../styles/product-description-format.css';
export default function ProductDescriptionContent({description,name,sku,preview=false}:{description:string;name?:string;sku?:string;preview?:boolean}){
 const all=formatProductDescription(description,name,sku);
 const blocks=preview?productDescriptionPreview(all).blocks:all;
 return <div className={'rpm-description-formatted'+(preview?' is-preview':'')}>{blocks.map((block,i)=>block.kind==='heading'?<h3 key={i}>{block.text}</h3>:block.kind==='list'?<ul key={i} className={block.items.length>=4?'is-feature-grid':''}>{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>:<p key={i} className={i===0?'rpm-description-lead':undefined}>{block.text}</p>)}</div>
}
