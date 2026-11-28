import type {TechnicalField} from '../../lib/fmic-technical';
export const turboPilotSku='851154-5001S';
export function turboPilotDimensions(fields:TechnicalField[]){
 const pair=(key:string)=>{
  const raw=fields.filter(f=>f.key===key).map(f=>f.value.trim());
  const pairs=raw.map(s=>{const m=/^(\d+(?:[.,]\d+)?)\s*[/x×*]\s*(\d+(?:[.,]\d+)?)\s*mm$/i.exec(s);return m?[Number(m[1].replace(',','.')),Number(m[2].replace(',','.'))]:null});
  if(!pairs.length||pairs.some(p=>!p||p.some(n=>!Number.isFinite(n)||n<=0)))return undefined;
  const first=pairs[0]!;
  return pairs.every(p=>p&&p[0]===first[0]&&p[1]===first[1])?first:undefined;
 };
 return {compressor:pair('compressor_wheel'),turbine:pair('turbine_wheel')};
}
export default function TurboEngineeringDrawing({fields,en}:{fields:TechnicalField[];en:boolean}){
 const {compressor,turbine}=turboPilotDimensions(fields);
 const dim=(x:number,y1:number,y2:number,label:string)=><g className="rpm-rod-measure"><line x1={x} y1={y1} x2={x} y2={y2}/><polygon points={`${x},${y1} ${x-3},${y1+9} ${x+3},${y1+9}`}/><polygon points={`${x},${y2} ${x-3},${y2-9} ${x+3},${y2-9}`}/><text transform={`translate(${x-7} ${(y1+y2)/2}) rotate(-90)`} textAnchor="middle" className="rpm-rod-dimension">{label}</text></g>;
 return <svg className="rpm-rod-engineering rpm-turbo-engineering" viewBox="0 0 640 410" role="img" aria-label={en?'Super core schematic, not to scale':'Schemat Super Core, bez skali'}>
 <rect x="10" y="10" width="620" height="390" className="rpm-rod-frame"/>
 <text x="24" y="30" className="rpm-rod-caption">{en?'01 / LONGITUDINAL REFERENCE':'01 / WIDOK WZDŁUŻNY POGLĄDOWY'}</text>
 <text x="616" y="30" textAnchor="end" className="rpm-rod-caption">SUPER CORE / NTS</text>
 <g className="rpm-rod-outline">
 {/* Compressor cover and scroll, shaft housing, exposed turbine wheel. */}
 <path d="M92 159 H126 L126 127 Q129 100 160 89 L185 85 L185 57 H245 V83 Q273 100 280 131 L280 165 L303 165 L303 247 H280 V279 Q262 314 221 321 Q160 328 130 282 L126 255 H92 Z"/>
 <path d="M92 159 H126 V255 H92 Z M102 159 V255 M115 159 V255 M185 57 V83 H245 V57" className="rpm-rod-fine"/>
 <path d="M139 151 Q147 114 187 107 Q235 100 259 137 L260 277 Q238 300 193 300 Q147 291 139 260" className="rpm-rod-fine"/>
 <path d="M280 165 H295 V151 H320 V139 H371 V151 H395 V164 H409 V248 H395 V261 H371 V273 H320 V261 H295 V247 H280 Z"/>
 <path d="M305 165 V247 M320 139 V273 M371 139 V273 M395 164 V248 M327 151 H364 M327 261 H364" className="rpm-rod-fine"/>
 <path d="M335 139 V119 H356 V139 M335 273 V288 H356 V273 M328 288 H363 V297 H328 Z" className="rpm-rod-recess"/>
 <path d="M299 198 H455 V214 H299 Z" className="rpm-rod-recess"/>
 <rect x="321" y="184" width="15" height="44" rx="3" className="rpm-rod-recess"/><rect x="359" y="184" width="15" height="44" rx="3" className="rpm-rod-recess"/>
 {/* A stylized compressor meridional envelope and turbine meridional envelope, not blade geometry. */}
 <path d="M151 160 Q191 157 211 135 L240 119 V192 L207 206 L240 220 V293 L211 277 Q191 255 151 252 L151 219 L191 206 L151 193 Z" className="rpm-rod-recess"/>
 <path d="M151 160 Q209 171 240 119 M151 252 Q209 241 240 293 M151 183 Q206 187 240 149 M151 229 Q206 225 240 263" className="rpm-rod-fine"/>
 <path d="M409 137 Q443 145 461 163 L484 167 V197 L455 206 L484 215 V245 L461 249 Q443 267 409 275 L409 231 L435 206 L409 181 Z"/>
 <path d="M409 137 Q432 184 484 167 M409 275 Q432 228 484 245 M409 163 Q435 197 484 188 M409 249 Q435 215 484 224" className="rpm-rod-fine"/>
 <path d="M77 206 H510 M345 105 V306" className="rpm-rod-axis"/>
 </g>
 {compressor&&<g><path d="M55 160 H147 M55 252 H147 M240 119 H268 M240 293 H268" className="rpm-rod-extension"/>{dim(61,160,252,'A = Ø '+compressor[0])}{dim(271,119,293,'B = Ø '+compressor[1])}</g>}
 {turbine&&<g><path d="M409 137 H531 M409 275 H531 M484 167 H585 M484 245 H585" className="rpm-rod-extension"/>{dim(537,137,275,'C = Ø '+turbine[0])}{dim(591,167,245,'D = Ø '+turbine[1])}</g>}
 <g className="rpm-rod-note">
 <path d="M206 83 V48 H158" className="rpm-rod-fine"/><text x="155" y="45" textAnchor="end">{en?'Compressor cover':'Muszla ssąca'}</text>
 <path d="M346 119 V90 H426" className="rpm-rod-fine"/><text x="426" y="82" textAnchor="end">{en?'Bearing housing':'Korpus łożyskowania'}</text>
 <path d="M445 269 L470 313 H594" className="rpm-rod-fine"/><text x="594" y="328" textAnchor="end">{en?'Exposed turbine wheel':'Odsłonięty wirnik turbiny'}</text>
 </g>
 <text x="26" y="350" className="rpm-rod-caption">{en?'TURBINE HOUSING NOT INCLUDED':'BEZ MUSZLI WYDECHOWEJ'}</text>
 <path d="M10 370 H630 M378 370 V400 M545 370 V400" className="rpm-rod-frame"/>
 <text x="24" y="388" className="rpm-rod-caption">RPM CUSTOM / GTX3076R GEN II</text>
 <text x="391" y="388" className="rpm-rod-caption">851154-5001S / mm</text>
 <text x="559" y="388" className="rpm-rod-caption">NTS</text>
 </svg>
}
