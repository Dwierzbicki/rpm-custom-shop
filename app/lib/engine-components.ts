import {calculateCompression,geometryDeck,nominalSquish,validEngineParams,type EngineParams} from '../cr-calculator/model';
export type ComponentKind='crank'|'rod'|'piston';
export type EngineFamily='BMW M50/M52/M54'|'Toyota 2JZ';
export type ComponentRow={id:string;family:EngineFamily;kind:ComponentKind;label:string;dimension:number;bore:number|null;volume:number|null;source:string;status:'reference'|'measured'|'unverified';note:string};
const bmw='https://www.eatsleepboost.lt/tech-info/bmw-tech-info/bmw-engine-bore-stroke-and-rod-lengths/';
const mahle='https://www.e30.de/content_detail.php?stid=65';
const jz='https://www.speedingparts.eu/i/guides-and-information/model-specific-info/toyota-2jz-pistons.html';
const row=(id:string,family:EngineFamily,kind:ComponentKind,label:string,dimension:number,source:string,bore:number|null=null,volume:number|null=null,note=''):ComponentRow=>({id,family,kind,label,dimension,bore,volume,source,status:'reference',note});
export const COMPONENT_SEED:ComponentRow[]=[
 row('m50b25-crank','BMW M50/M52/M54','crank','M50B25 / M52B25 / M54B25',75,bmw),
 row('m52b28-crank','BMW M50/M52/M54','crank','M52B28',84,bmw),
 row('m54b22-crank','BMW M50/M52/M54','crank','M54B22',72,bmw),
 row('m54b30-crank','BMW M50/M52/M54','crank','M54B30',89.6,bmw),
 row('m50b25nv-rod','BMW M50/M52/M54','rod','M50B25 NV / M54B30 — 135 mm',135,bmw),
 row('m54b25-rod','BMW M50/M52/M54','rod','M54B25 — 140 mm',140,bmw),
 row('m50b25-piston','BMW M50/M52/M54','piston','M50B25 NV — CH 38,20',38.2,mahle,84,null,'Źródło wtórne cytujące katalog MAHLE. Sprawdź numer części i objętość denka.'),
 row('m50b25tu-piston','BMW M50/M52/M54','piston','M50B25 TU — CH 32,55',32.55,mahle,84),
 row('m52b25-piston','BMW M50/M52/M54','piston','M52B25 — CH 32,70',32.7,mahle,84),
 row('m52b28-piston','BMW M50/M52/M54','piston','M52B28 — CH 31,82',31.82,mahle,84,null,'Istnieją różne warianty tłoków.'),
 row('2jz-crank','Toyota 2JZ','crank','2JZ seryjny',86,jz),
 row('2jz-rod','Toyota 2JZ','rod','2JZ — 142 mm',142,jz),
 row('2jz-piston-ref','Toyota 2JZ','piston','2JZ — CH 34 mm (referencja)',34,jz,86,null,'Objętość denka zależy od konkretnego tłoka.'),
];
export function validateComponents(raw:unknown):raw is ComponentRow[]{
 if(!Array.isArray(raw)||raw.length>500)return false;
 const ids=new Set<string>();
 const num=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 return raw.every(x=>{
 if(!x||typeof x!=='object')return false;
 const p=x as ComponentRow;
 if(typeof p.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(p.id)||ids.has(p.id))return false;
 ids.add(p.id);
 return ['BMW M50/M52/M54','Toyota 2JZ'].includes(p.family)&&['crank','rod','piston'].includes(p.kind)&&
 typeof p.label==='string'&&p.label.trim().length>0&&p.label.length<=180&&
 num(p.dimension,p.kind==='crank'?40:p.kind==='rod'?90:10,p.kind==='crank'?130:p.kind==='rod'?230:80)&&
 (p.kind==='piston'?(p.bore===null||num(p.bore,45,130))&&(p.volume===null||num(p.volume,-30,40)):p.bore===null&&p.volume===null)&&
 ['reference','measured','unverified'].includes(p.status)&&typeof p.source==='string'&&p.source.length<=500&&
 (p.status==='unverified'||p.source.trim().length>0)&&typeof p.note==='string'&&p.note.length<=1000;
 });
}
export function strokerGeometry(base:EngineParams,dimensions:{bore:number;stroke:number;rodLength:number;blockHeight:number;compressionHeight:number;pistonCc:number}){
 const {bore,stroke,rodLength,blockHeight,compressionHeight,pistonCc}=dimensions;
 const deck=geometryDeck(blockHeight,stroke,rodLength,compressionHeight);
 const params={...base,bore,stroke,rodLength,pistonCc,deckClearance:deck};
 const calc=calculateCompression(params);
 const complete=Object.values(dimensions).every(Number.isFinite)&&blockHeight>0&&compressionHeight>0;
 return {params,calc,deck,requiredCH:blockHeight-stroke/2-rodLength-base.deckClearance,rodRatio:rodLength/stroke,squish:nominalSquish(params),valid:complete&&validEngineParams(params)&&calc.valid&&params.gasketBore>=bore&&nominalSquish(params)>0};
}
