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
 {...row('m54b25-rod','BMW M50/M52/M54','rod','140 mm — wcześniejsza referencja M54B25',140,bmw,null,null,'Rozbieżność źródeł: ZRP kataloguje dla M54B25 145 mm. Nie traktuj 140 mm jako potwierdzonego seryjnego wymiaru.'),status:'unverified'},
 row('m50b25-piston','BMW M50/M52/M54','piston','M50B25 NV — CH 38,20',38.2,mahle,84,null,'Źródło wtórne cytujące katalog MAHLE. Sprawdź numer części i objętość denka.'),
 row('m50b25tu-piston','BMW M50/M52/M54','piston','M50B25 TU — CH 32,55',32.55,mahle,84),
 row('m52b25-piston','BMW M50/M52/M54','piston','M52B25 — CH 32,70',32.7,mahle,84),
 row('m52b28-piston','BMW M50/M52/M54','piston','M52B28 — CH 31,82',31.82,mahle,84,null,'Istnieją różne warianty tłoków.'),
 row('2jz-crank','Toyota 2JZ','crank','2JZ seryjny',86,jz),
 row('2jz-rod','Toyota 2JZ','rod','2JZ — 142 mm',142,jz),
 row('2jz-piston-ref','Toyota 2JZ','piston','2JZ — CH 34 mm (referencja)',34,jz,86,null,'Objętość denka zależy od konkretnego tłoka.'),
 row('m50b20-crank','BMW M50/M52/M54','crank','M50B20 / M52B20 — skok 66 mm',66,'https://en.wikipedia.org/wiki/BMW_M50',null,null,'Referencja wymiarowa; sprawdź czopy, koło impulsowe i oznaczenie wału.'),
 row('zrp-bmw-135','BMW M50/M52/M54','rod','ZRP Classic — 135 mm',135,'https://zrp-rods.com/shop/bmw-m20b25-m50b25-m52b25-m50b28-m52b28-m54b30-m52b32-classic-series-connecting-rods/',null,null,'Kuty korbowód; zgodność z tłokiem i blokiem wymaga kontroli.'),
 row('zrp-bmw-140','BMW M50/M52/M54','rod','ZRP HD M50/M52 single VANOS — 140 mm',140,'https://zrp-rods.com/shop/bmw-m50b25-m52b25-single-vanos-hd-series-connecting-rods/',null,null,'R-BMW-002-I; sworzeń 22 mm.'),
 row('zrp-bmw-145','BMW M50/M52/M54','rod','ZRP M54B25 — 145 mm',145,'https://zrp-rods.com/shop/bmw-2-5l-m54b25-325-connecting-rods/',null,null,'R-BMW-003H; sworzeń 22 mm. To specyfikacja konkretnego produktu, nie dowód wymiaru każdego seryjnego korbowodu.'),
 row('zrp-2jz-142','Toyota 2JZ','rod','ZRP HD 2JZ — 142 mm',142,'https://zrp-rods.com/shop/toyota-supra-2jz-hd-series-connecting-rods/',null,null,'Sworzeń 22 mm.'),
 row('mahle-0831300','BMW M50/M52/M54','piston','MAHLE 083 13 00 — M54B30 STD',28.32,'https://www.wilminkengineparts.com/en/piston/wg1213504',84,null,'Zamiennik seryjny; zmierz objętość denka.'),
 row('mahle-0831301','BMW M50/M52/M54','piston','MAHLE 083 13 01 — M54B30 +0,25',28.32,'https://www.buycarparts.co.uk/bmw/3-coupe-e46/30325/10629/piston',84.25,null,'Nominalna średnica cylindra, nie średnica płaszcza tłoka.'),
 row('wiseco-ke325m84','BMW M50/M52/M54','piston','Wiseco KE325M84 — M54B30',28.32,'https://fcp-engineering.com/en/m54b30/1133-bmw-30-24v-m54b30-wiseco-pistons-cr-90-84mm-ke325m84.html',84,7.3,'Dome volume −7,3 cm³ wg sprzedawcy = +7,3 w konwencji naszego CR (wklęsłość). Potwierdź kartą producenta.'),
 row('wiseco-ke325m845','BMW M50/M52/M54','piston','Wiseco KE325M845 — M54B30',28.32,'https://fcp-engineering.com/en/m54b30/1137-bmw-30-24v-m54b30-wiseco-pistons-cr-90-845mm-ke325m845.html',84.5,7.3,'Dome volume −7,3 cm³ wg sprzedawcy = +7,3 w konwencji naszego CR. Sworzeń 22 mm.'),
 row('fcp-b30-845','BMW M50/M52/M54','piston','FCP FCPPB845090M54 — M54B30',30.5,'https://fcp-engineering.com/en/m54b30/1306-bmw-30-m54b30-turbo-fcp-forged-pistons-845mm-cr-90.html',84.5,null,'Kuty tłok, wał 89,6 mm i korbowód 135 mm wg FCP. Deklarowane CR nie jest objętością denka.'),
 row('fcp-b30-840','BMW M50/M52/M54','piston','FCP M54B30 Turbo — Ø84',30.5,'https://fcp-engineering.com/en/m54b30/1305-bmw-30-m54b30-turbo-fcp-forged-pistons-84mm-cr-90.html',84,null,'Kuty tłok. Wymaga pomiaru denka i kontroli deck.'),
 row('zrp-b28-840','BMW M50/M52/M54','piston','ZRP/Wössner M5x 2.8 — Ø84',32.5,'https://zrp-rods.com/shop/bmw-2-8l-m50-m52-m54-zrp-forged-pistons/',84,null,'Dla skoku 84 mm i korbowodu 135 mm; objętość denka do potwierdzenia.'),
 row('zrp-b28-845','BMW M50/M52/M54','piston','ZRP/Wössner M5x 2.8 — Ø84,5',32.5,'https://zrp-rods.com/shop/bmw-2-8l-m50-m52-m54-zrp-forged-pistons/',84.5,null,'Dla skoku 84 mm i korbowodu 135 mm; objętość denka do potwierdzenia.'),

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
 const complete=Object.values(dimensions).every(Number.isFinite)&&blockHeight>0&&compressionHeight>=10&&compressionHeight<=80;
 return {params,calc,deck,requiredCH:blockHeight-stroke/2-rodLength-base.deckClearance,rodRatio:rodLength/stroke,squish:nominalSquish(params),valid:complete&&validEngineParams(params)&&calc.valid&&params.gasketBore>=bore&&nominalSquish(params)>0};
}
