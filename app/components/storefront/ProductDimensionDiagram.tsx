import {Ruler} from 'lucide-react';
import TurboEngineeringDrawing,{turboPilotSku,turboPilotDimensions} from './TurboEngineeringDrawing';
import RodEngineeringDrawing,{rodDimensionLetters,rodProfile} from './RodEngineeringDrawing';
import {productDiagram} from '../../lib/product-dimension-diagram';
import type {TechnicalField} from '../../lib/fmic-technical';
import '../../styles/product-dimension-diagram.css';

export default function ProductDimensionDiagram({fields,category,lang,sku}:{fields:TechnicalField[];category:string[];lang:'pl'|'en';sku?:string}){
 if(sku===turboPilotSku){
  const en=lang==='en',{compressor,turbine}=turboPilotDimensions(fields);
  if(!compressor&&!turbine)return null;
  const rows=[...(compressor?[{letter:'A',label:en?'Compressor inducer':'Sprężarka – inducer',value:compressor[0]},{letter:'B',label:en?'Compressor exducer':'Sprężarka – exducer',value:compressor[1]}]:[]),...(turbine?[{letter:'C',label:en?'Turbine inducer':'Turbina – inducer',value:turbine[0]},{letter:'D',label:en?'Turbine exducer':'Turbina – exducer',value:turbine[1]}]:[])];
  return <section className="rpm-pdp-dimension-panel is-rod-engineering is-turbo-engineering" aria-label={en?'Turbo dimensional schematic':'Schemat wymiarowy turbosprężarki'}>
   <div className="rpm-pdp-dimension-head"><Ruler size={21}/><h2>{en?'Turbo dimensions':'Wymiary turbosprężarki'}</h2><span>{en?'Schematic • not to scale':'Schemat • bez skali'}</span></div>
   <div className="rpm-pdp-dimension-layout"><div className="rpm-pdp-dimension-canvas"><TurboEngineeringDrawing fields={fields} en={en}/></div>
   <div className="rpm-pdp-dimension-data"><dl>{rows.map(row=><div key={row.letter}><dt><span className="rpm-rod-letter">{row.letter}</span>{row.label}</dt><dd>Ø {row.value} mm</dd></div>)}</dl>
    <div className="rpm-rod-construction"><h3>Super Core</h3><p>{en?'Turbine housing is not included. Housing A/R and mounting flange depend on the selected housing.':'Zestaw bez muszli wydechowej. A/R i flansza montażowa zależą od wybranej obudowy.'}</p></div>
    <p>{en?'Reference schematic only. Not a manufacturer CAD drawing. Verify installation dimensions in the manufacturer documentation.':'Schemat poglądowy, nie dokumentacja CAD producenta. Wymiary montażowe sprawdź w dokumentacji producenta.'}</p></div></div></section>;
 }
 const diagram=productDiagram(fields,category);
 if(!diagram)return null;
 const en=lang==='en',d=diagram.dimensions;
 const isRod=diagram.kind==='rod';
 const explicit=(key:string)=>{const values=fields.filter(f=>f.key===key).map(f=>f.value.trim()).filter(Boolean);return values.length&&values.every(v=>v===values[0])?values[0]:undefined};
 const construction=isRod?[[en?'Section type':'Typ profilu',rodProfile(fields)],[en?'Material':'Materiał',explicit('material')],[en?'Rod bolts':'Śruby korbowodu',explicit('rod_bolts')]].filter((entry):entry is [string,string]=>!!entry[1]):[];
 const labels:Record<string,[string,string]>={rod_length:['Długość między osiami','Centre-to-centre length'],pin_diameter:['Średnica sworznia','Pin diameter'],big_end_bore:['Średnica otworu stopy','Big-end bore'],piston_bore:['Średnica nominalna','Nominal bore'],compression_height:['Wysokość kompresyjna','Compression height'],compressor_wheel:['Wirnik sprężarki','Compressor wheel'],turbine_wheel:['Wirnik turbiny','Turbine wheel'],core_dimensions:['Wymiary rdzenia (wg źródła)','Core dimensions (as supplied)']};
 const line=(x1:number,y1:number,x2:number,y2:number)=><g className="rpm-dim-measure"><line x1={x1} y1={y1} x2={x2} y2={y2}/>{x1===x2?<><path d={`M${x1-4} ${y1+7} L${x1} ${y1} L${x1+4} ${y1+7} M${x2-4} ${y2-7} L${x2} ${y2} L${x2+4} ${y2-7}`}/></>:<><path d={`M${x1+7} ${y1-4} L${x1} ${y1} L${x1+7} ${y1+4} M${x2-7} ${y2-4} L${x2} ${y2} L${x2-7} ${y2+4}`}/></>}</g>;
 const label=(x:number,y:number,value:string,anchor:'start'|'middle'|'end'='middle')=><text x={x} y={y} textAnchor={anchor} className="rpm-dim-value">{value}</text>;
 return <section className={"rpm-pdp-dimension-panel"+(isRod?" is-rod-engineering":"")} aria-label={en?'Dimensional schematic':'Schemat wymiarowy'}>
 <div className="rpm-pdp-dimension-head"><Ruler size={21}/><h2>{en?'Dimensions':'Wymiary produktu'}</h2><span>{en?'Schematic • not to scale':'Schemat • bez skali'}</span></div>
 <div className="rpm-pdp-dimension-layout"><div className="rpm-pdp-dimension-canvas">{isRod?<RodEngineeringDrawing dimensions={d} fields={fields} en={en}/>:<svg viewBox="0 0 360 270" role="img" aria-label={en?'Illustrative schematic; measurements listed alongside':'Schemat poglądowy; wymiary podano obok'}>
 <g className="rpm-dim-part">
 {diagram.kind==='piston'&&<>
 <path d="M112 60 Q180 45 248 60 L248 204 Q232 217 214 210 L205 170 H155 L146 210 Q128 217 112 204Z"/>
 <path d="M112 74 H248 M112 81 H248 M112 91 H248 M112 99 H248 M112 111 H248 M112 119 H248" className="rpm-dim-secondary"/>
 <circle cx="180" cy="151" r="22"/><circle cx="180" cy="151" r="29" className="rpm-dim-secondary"/>
 <path d="M180 45 V227 M101 151 H259" className="rpm-dim-center"/>
 </>}
 {diagram.kind==='turbo'&&<>
 {[{x:91,r:61},{x:269,r:61}].map(({x,r},i)=><g key={i} transform={'translate('+x+' 126)'}>
 <circle r={r}/><circle r="30" className="rpm-dim-secondary"/><circle r="9"/>
 {Array.from({length:9},(_,j)=><path key={j} d="M9 0 Q28 -5 48 -32 L55 -20 Q35 5 9 0Z" transform={'rotate('+(j*40)+')'} className="rpm-dim-blade"/>)}
 <path d="M-67 0 H67 M0 -67 V67" className="rpm-dim-center"/>
 </g>)}
 </>}
 {diagram.kind==='intercooler'&&<>
 <rect x="76" y="70" width="208" height="130" rx="3"/><path d="M76 85 L43 105 L43 165 L76 185 M284 85 L317 105 L317 165 L284 185"/>
 <path d="M43 120 H24 V150 H43 M317 120 H336 V150 H317"/>
 {Array.from({length:15},(_,i)=><line key={i} x1={82+i*13.8} y1="73" x2={82+i*13.8} y2="197" className="rpm-dim-secondary"/>)}
 </>}
 </g>
 {diagram.kind==='piston'&&<>
 {d.piston_bore&&<><path className="rpm-dim-extension" d="M112 31 V56 M248 31 V56"/>{line(112,32,248,32)}{label(180,23,'Ø '+d.piston_bore)}</>}
 {d.compression_height&&<><path className="rpm-dim-extension" d="M253 55 H300 M253 151 H300"/>{line(298,55,298,151)}<text className="rpm-dim-value" x="313" y="103" textAnchor="middle" transform="rotate(-90 313 103)">{d.compression_height}</text></>}
 {d.pin_diameter&&<>{line(158,151,202,151)}<path className="rpm-dim-extension" d="M158 151 L92 176 H79"/>{label(75,172,'Ø '+d.pin_diameter,'end')}</>}
 </>}
 {diagram.kind==='turbo'&&<>
 {label(91,44,en?'Compressor':'Sprężarka')}{label(269,44,en?'Turbine':'Turbina')}
 {d.compressor_wheel&&label(91,211,d.compressor_wheel)}
 {d.turbine_wheel&&label(269,211,d.turbine_wheel)}
 </>}
 {diagram.kind==='intercooler'&&d.core_dimensions&&label(180,231,d.core_dimensions)}
 </svg>}</div>
 <div className="rpm-pdp-dimension-data"><dl>{Object.entries(d).map(([key,value])=><div key={key}><dt>{isRod&&rodDimensionLetters[key]&&<span className="rpm-rod-letter">{rodDimensionLetters[key]}</span>}{labels[key]?.[en?1:0]??key}</dt><dd>{isRod&&key!=='rod_length'?'Ø ':''}{value}</dd></div>)}</dl>{construction.length>0&&<div className="rpm-rod-construction"><h3>{en?'Construction':'Konstrukcja'}</h3><dl>{construction.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>}<p>{en?'Illustration only. Shape and proportions are indicative. Confirm installation against the manufacturer’s drawing.':'Rysunek poglądowy. Kształt i proporcje są orientacyjne. Przed montażem sprawdź dokumentację producenta.'}</p></div></div></section>
}
