import {formatProductDescription} from '../../lib/product-description-format';
import '../../styles/product-description-format.css';
export default function ProductDescriptionContent({description,name,sku}:{description:string;name?:string;sku?:string}){
 const blocks=formatProductDescription(description,name,sku);
 return <div className="rpm-description-formatted">{blocks.map((block,i)=>block.kind==='heading'?<h3 key={i}>{block.text}</h3>:block.kind==='list'?<ul key={i}>{block.items.map((item,j)=><li key={j}>{item}</li>)}</ul>:<p key={i}>{block.text}</p>)}</div>
}
