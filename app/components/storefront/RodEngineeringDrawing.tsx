import {useId} from 'react';
import type {TechnicalField} from '../../lib/fmic-technical';

export const rodDimensionLetters:Record<string,string>={rod_length:'A',pin_diameter:'B',big_end_bore:'C'};
export function rodProfile(fields:TechnicalField[]){
 const values=fields.filter(f=>f.key==='rod_type').map(f=>f.value.trim().toUpperCase().replace(/\s+/g,''));
 return values.length&&values.every(v=>v===values[0])&&['H-BEAM','I-BEAM'].includes(values[0])?values[0][0]+'-Beam':undefined;
}
/** Generic orthographic reference, not a reconstruction of a manufacturer's part. */
export default function RodEngineeringDrawing({dimensions:d,fields,en}:{dimensions:Record<string,string>;fields:TechnicalField[];en:boolean}){
 const id=useId(),hatch=id+'-hatch',profile=rodProfile(fields);
 const dim=(x1:number,y1:number,x2:number,y2:number)=>{
  const angle=Math.atan2(y2-y1,x2-x1),ux=Math.cos(angle),uy=Math.sin(angle),px=-uy,py=ux;
  const arrow=(x:number,y:number,sign:number)=>`${x},${y} ${x+sign*ux*9+px*2.7},${y+sign*uy*9+py*2.7} ${x+sign*ux*9-px*2.7},${y+sign*uy*9-py*2.7}`;
  return <g className="rpm-rod-measure"><line x1={x1} y1={y1} x2={x2} y2={y2}/><polygon points={arrow(x1,y1,1)}/><polygon points={arrow(x2,y2,-1)}/></g>
 };
 return <svg className="rpm-rod-engineering" viewBox="0 0 540 430" role="img" aria-label={en?'Connecting rod schematic, not to scale':'Schemat korbowodu, bez skali'}>
 <defs><pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" className="rpm-rod-hatch"/></pattern></defs>
 <rect x="10" y="10" width="520" height="410" className="rpm-rod-frame"/>
 <text x="25" y="31" className="rpm-rod-caption">{en?'01 / FRONT VIEW':'01 / WIDOK GŁÓWNY'}</text>
 <text x="515" y="31" textAnchor="end" className="rpm-rod-caption">{en?'REFERENCE ONLY':'RYSUNEK POGLĄDOWY'}</text>
 {/* Symmetric reference outline with blended shoulders and a split bearing cap. */}
 <g className="rpm-rod-outline">
  <path d="M216 50 C240 50 259 69 259 92 C259 108 250 120 241 129 C235 136 233 145 236 159 L252 239 C255 254 266 263 279 274 L287 281 L287 326 C287 350 255 376 216 376 C177 376 145 350 145 326 L145 281 L153 274 C166 263 177 254 180 239 L196 159 C199 145 197 136 191 129 C182 120 173 108 173 92 C173 69 192 50 216 50Z"/>
  <circle cx="216" cy="92" r="25" className="rpm-rod-hole"/>
  <circle cx="216" cy="311" r="44" className="rpm-rod-hole"/>
  <path d="M198 135 Q216 143 234 135 L245 243 Q216 234 187 243Z" className="rpm-rod-recess"/>
  <path d="M204 149 L194 231 M228 149 L238 231 M198 118 Q216 126 234 118 M183 253 Q216 243 249 253" className="rpm-rod-fine"/>
  <path d="M145 311 H172 M260 311 H287" className="rpm-rod-split"/>
  { [151,265].map(x=><g key={x}>
    <rect x={x} y="278" width="16" height="66" rx="2" className="rpm-rod-recess"/>
    <path d={`M${x-2} 282 h20 v8 h-20 Z M${x+3} 294 v44 M${x+13} 294 v44`} className="rpm-rod-fine"/>
    <path d={`M${x+2} 302 h12 M${x+2} 308 h12 M${x+2} 314 h12 M${x+2} 320 h12 M${x+2} 326 h12 M${x+2} 332 h12`} className="rpm-rod-hidden"/>
  </g>)}
  <path d="M216 41 V385 M159 92 H273 M130 311 H301" className="rpm-rod-axis"/>
 </g>
 {d.rod_length&&<g><path d="M83 92 H165 M83 311 H130" className="rpm-rod-extension"/>{dim(91,92,91,311)}<text transform="translate(78 201.5) rotate(-90)" textAnchor="middle" className="rpm-rod-dimension">A = {d.rod_length}</text></g>}
 {d.pin_diameter&&<g>{dim(191,92,241,92)}<path d="M241 92 L305 57 H393" className="rpm-rod-extension"/><text x="309" y="50" className="rpm-rod-dimension">B = Ø {d.pin_diameter}</text></g>}
 {d.big_end_bore&&<g>{dim(172,311,260,311)}<path d="M260 311 L318 352 H445" className="rpm-rod-extension"/><text x="322" y="345" className="rpm-rod-dimension">C = Ø {d.big_end_bore}</text></g>}
 <g className="rpm-rod-note"><path d="M286 311 H321 L344 291 H499" className="rpm-rod-fine"/><text x="348" y="284">{en?'Cap split line':'Linia podziału stopy'}</text></g>
 {profile&&<g>
  <rect x="340" y="120" width="165" height="137" className="rpm-rod-detail-frame"/>
  <text x="353" y="139" className="rpm-rod-caption">{en?'02 / SECTION TYPE':'02 / TYP PRZEKROJU'}</text>
  <g transform={`translate(422 184) rotate(${profile==='H-Beam'?90:0})`}>
   <path d="M-30 -30 H30 V-20 H7 V20 H30 V30 H-30 V20 H-7 V-20 H-30 Z" fill={`url(#${hatch})`} className="rpm-rod-section"/>
   <path d="M-40 0 H40 M0 -40 V40" className="rpm-rod-axis"/>
  </g>
  <text x="422" y="239" textAnchor="middle" className="rpm-rod-dimension">{profile}</text>
 </g>}
 <path d="M10 392 H530 M326 392 V420 M450 392 V420" className="rpm-rod-frame"/>
 <text x="25" y="409" className="rpm-rod-caption">RPM CUSTOM / {en?'CONNECTING ROD':'KORBOWÓD'}</text>
 <text x="339" y="409" className="rpm-rod-caption">{en?'UNITS: mm':'JEDN.: mm'}</text>
 <text x="463" y="409" className="rpm-rod-caption">NTS</text>
 </svg>
}
