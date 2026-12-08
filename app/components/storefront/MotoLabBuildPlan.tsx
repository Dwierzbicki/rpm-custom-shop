'use client';
import MotoLabDynoBuilds from './MotoLabDynoBuilds';
import ProductImage from './ProductImage';
import MessengerLink from './MessengerLink';
import {oemReferences,localizedOemVariant} from '../../lib/power-builder-oem';
import {productPath} from '../../lib/product-path';
import {manifoldConfiguration} from '../../lib/motolab-manifold-config';
import {autoRecommendKey,automaticSlots,autoQuoteReference,intakeIncludesRailAndThrottle,measurementReviewSlots,requiresMeasurementReview} from '../../lib/power-builder-auto';
import {fuelModel,budgetRemaining,type BuildProfile} from '../../lib/power-build-profile';
import {useEffect,useLayoutEffect,useMemo,useState,useRef,type ReactNode} from 'react';
import {ArrowRight,CheckCircle2,Package,ExternalLink,AlertTriangle,Wrench,ShoppingCart,ChevronDown,Gauge,Wind,Droplets,Cpu,Settings2,Flame,FileDown,Settings,LockKeyhole} from 'lucide-react';
import {chargeClampSuggestion,filterInjectorSlot,injectorNominalFlow,pumpNominalFlow,injectorQuantityIssue,buildParts,allCandidates as supplierCandidates,partOptions,selectedPart,estimateFuel,assessBuild,candidateBrand,turboAssemblySlots,supportsMs43MapOption,isTuPilot,hasCatalogBuild,resolveTuDependencies,tuManifoldSpec,tuManifoldEstimate,tuTurboSpec,type Fuel,type BuildCandidate,type PartsSlot} from '../../lib/motolab-build-plan';
import {eligibleRpmParts,type RpmOption} from '../../lib/motolab-rpm-parts';
import {isRetiredDemoProductId,type CartLine} from '../../data';
import {addFmicToCart,FmicCartQuoteChanged,quoteFmicBuild,CART_EVENT,type FmicQuote} from '../../lib/fmic-cart';
import {useStorefrontLanguage} from './hooks/useStorefrontLanguage';
import {renderBuildOffer,type OfferSnapshot,type OfferRow} from '../../lib/power-builder-offer';
import {POWER_ENGINES,powerRangesFor} from '../../lib/storefront-config';
import {intercoolerDimensions,intercoolerDimensionOptions,airFilterDiameter,suggestedFilterDiameter,extraDiscoveryPaths,turboCatalogueData,compareTurboCatalogue,pistonCatalogueData,enginePartData,engineDiscoveryPaths,isCompleteEngineSalesUnit,engineGeometryConflicts,type DiscoveredPart} from '../../lib/power-builder-discovery';
import './motolab-build-plan.css';
type VariantChoice={key:string;candidate:BuildCandidate;quote:FmicQuote};
// Keep failed or stalled requests from leaving the initial loader running forever.
const initialRequestSignal=(signal:AbortSignal,timeout=90000)=>AbortSignal.any([signal,AbortSignal.timeout(timeout)]);
function ManifoldTurboChangeDialog({en,canConfigure,onClose,onConfigure}:{en:boolean;canConfigure:boolean;onClose:()=>void;onConfigure:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);
 return <dialog ref={ref} className="rpm-manifold-turbo-dialog" aria-labelledby="rpm-manifold-turbo-dialog-title" aria-describedby="rpm-manifold-turbo-dialog-description" onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="rpm-manifold-turbo-dialog-head"><AlertTriangle size={24} aria-hidden="true"/><h2 id="rpm-manifold-turbo-dialog-title">{en?'Turbocharger changed':'Zmieniono turbosprężarkę'}</h2></div>
  <p id="rpm-manifold-turbo-dialog-description">{en?'Your previous manifold configuration is no longer valid. Reconfigure it for the newly selected turbocharger, even if the flange type is unchanged.':'Poprzednia konfiguracja kolektora została anulowana. Skonfiguruj kolektor ponownie pod nową turbosprężarkę, nawet jeśli typ flanszy jest taki sam.'}</p>
  <small>{en?'Items already in your cart are not changed. Review them separately.':'Produkty dodane wcześniej do koszyka nie zostały zmienione. Sprawdź je osobno.'}</small>
  <div className="rpm-manifold-turbo-dialog-actions"><button type="button" className="outline" onClick={onClose}>{en?'Later':'Później'}</button>{canConfigure&&<button type="button" className="primary" autoFocus onClick={onConfigure}>{en?'Configure manifold':'Skonfiguruj kolektor'} <ArrowRight size={16}/></button>}</div>
 </dialog>
}
function PartsCarousel({count,en,children}:{count:number;en:boolean;children:ReactNode}){
 const track=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState({first:1,last:Math.min(count,4),left:0,max:0});
 useLayoutEffect(()=>{
  const el=track.current;if(!el)return;
  const update=()=>{
   const max=Math.max(0,el.scrollWidth-el.clientWidth);
   const left=Math.max(0,Math.min(max,el.scrollLeft)),right=left+el.clientWidth;
   const cards=Array.from(el.children) as HTMLElement[];
   const visible=cards.map((card,i)=>({i,start:card.offsetLeft,end:card.offsetLeft+card.offsetWidth})).filter(c=>c.end>left+2&&c.start<right-2);
   setPosition(old=>{const next={first:visible.length?visible[0].i+1:0,last:visible.length?visible[visible.length-1].i+1:0,left,max};return old.first===next.first&&old.last===next.last&&old.left===next.left&&old.max===next.max?old:next});
  };
  update();el.addEventListener('scroll',update,{passive:true});
  const observer=new ResizeObserver(update);observer.observe(el);
  return()=>{el.removeEventListener('scroll',update);observer.disconnect()};
 },[count]);
 const slide=(value:number)=>{
  const el=track.current;if(!el)return;
  el.scrollLeft=value;
  setPosition(old=>({...old,left:Math.max(0,Math.min(old.max,el.scrollLeft))}));
 };
 if(!count)return null;
 return <div className="rpm-parts-carousel"><div className="rpm-carousel-toolbar"><span>{en?'Products':'Produkty'} <b>{position.first}–{position.last} / {count}</b></span></div><div className="rpm-carousel-stage"><div className="rpm-picker-magazine-grid rpm-carousel-track" ref={track} role="region" aria-label={en?'Product alternatives':'Alternatywy produktów'} tabIndex={0}>{children}</div></div>{position.max>2&&<><div className="rpm-carousel-scroll-control"><input className="rpm-carousel-slider" type="range" min={0} max={Math.ceil(position.max)} step={1} value={Math.round(position.left)} aria-label={en?'Scroll product alternatives':'Przewijanie alternatyw produktów'} aria-valuetext={position.first+'–'+position.last+' / '+count} onChange={e=>slide(Number(e.currentTarget.value))}/></div><div className="rpm-carousel-hint"><span>{en?'Drag the slider or swipe the products':'Przeciągnij suwak lub przesuń produkty w bok'}</span><small>{en?'Remaining':'Pozostało'}: {Math.max(0,count-position.last)}</small></div></>}</div>
}

function MaterialVariants({options,picked,busy,en,onChoose}:{options:VariantChoice[];picked?:string;busy:boolean;en:boolean;onChoose:(key:string)=>void}){
 const tr=(pl:string,english:string)=>en?english:pl;
 const initial=options.find(o=>o.key===picked)?.candidate.variant;
 const [diameter,setDiameter]=useState(initial?String(initial.diameterMm):'');
 const [color,setColor]=useState(initial?.color??'');
 const [length,setLength]=useState(initial?.lengthMm?String(initial.lengthMm):'');
 const sizes=[...new Set(options.map(o=>o.candidate.variant!.diameterMm))].sort((a,b)=>a-b);
 const sizeOptions=options.filter(o=>String(o.candidate.variant!.diameterMm)===diameter);
 const colors=[...new Set(sizeOptions.flatMap(o=>o.candidate.variant?.color?[o.candidate.variant.color]:[]))];
 const lengths=[...new Set(sizeOptions.flatMap(o=>o.candidate.variant?.lengthMm?[o.candidate.variant.lengthMm]:[]))].sort((a,b)=>a-b);
 const choices=sizeOptions.filter(o=>(!colors.length||o.candidate.variant?.color===color)&&(!lengths.length||String(o.candidate.variant?.lengthMm)===length)).sort((a,b)=>{const price=(q:FmicQuote)=>q.available&&Number.isFinite(q.unitPrice)&&q.unitPrice>0?q.unitPrice:Infinity;return price(a.quote)===price(b.quote)?0:price(a.quote)-price(b.quote)});
 const colorLabel=(value:string)=>({black:tr('Czarny','Black'),red:tr('Czerwony','Red'),blue:tr('Niebieski','Blue')} as Record<string,string>)[value]??value;
 const money=(n:number)=>n.toLocaleString(en?'en-GB':'pl-PL',{style:'currency',currency:'PLN'});
 return <div className="rpm-build-material-variants"><div className="rpm-build-variant-fields">
  <label>{tr('Średnica nominalna','Nominal diameter')}<select value={diameter} disabled={busy} onChange={e=>{setDiameter(e.target.value);setColor('');setLength('')}}><option value="">{tr('Wybierz średnicę','Choose diameter')}</option>{sizes.map(d=><option key={d} value={d}>{d} mm</option>)}</select></label>
  {colors.length>0&&<label>{tr('Kolor','Colour')}<select value={color} disabled={busy} onChange={e=>{setColor(e.target.value as typeof color)}}><option value="">{tr('Wybierz kolor','Choose colour')}</option>{colors.map(c=><option key={c} value={c}>{colorLabel(c)}</option>)}</select></label>}
  {lengths.length>0&&<label>{tr('Długość odcinka','Section length')}<select value={length} disabled={busy} onChange={e=>{setLength(e.target.value)}}><option value="">{tr('Wybierz długość','Choose length')}</option>{lengths.map(n=><option key={n} value={n}>{n} mm</option>)}</select></label>}
 </div>
 <small>{tr('Wybierz średnicę po sprawdzeniu króćców lub zewnętrznej średnicy chronionego przewodu. Kolory i rozmiary odpowiadają rzeczywistym SKU.','Confirm diameter against fittings or the protected line outer diameter. Colours and sizes correspond to actual SKUs.')}</small>
 <PartsCarousel key={diameter+':'+color+':'+length} count={choices.length} en={en}>{choices.map(({key,candidate,quote})=><div className="rpm-parts-option rpm-carousel-material" key={key}>{quote.image&&<img src={quote.image} alt={quote.name} loading="lazy"/>}<div><small>SKU: {quote.sku}</small><strong>{quote.name}</strong><details className="rpm-build-product-details"><summary>{tr('Parametry i montaż','Specifications & fitment')}</summary><p>{candidate.note[en?1:0]}</p></details><strong>{quote.available&&Number.isFinite(quote.unitPrice)&&quote.unitPrice>0?money(quote.unitPrice)+' / '+(candidate.materialUnitMm?candidate.materialUnitMm/10+' cm':tr('szt.','pc')):tr('Niedostępny / do wyceny','Unavailable / quote required')}</strong></div><button type="button" className={picked===key?'primary':'outline'} disabled={busy||picked===key||!quote.available||!Number.isFinite(quote.unitPrice)||quote.unitPrice<=0} onClick={()=>onChoose(key)}>{picked===key?tr('Wybrano','Selected'):tr('Wybierz wariant','Select variant')}</button></div>)}</PartsCarousel>
 </div>;
}
// Optional purchases of installation materials, not a claim that the
// installed system can operate without them.
const workshopChecks=new Set(['turbo-support','drivetrain-review','thrust-bearings','main-fasteners','timing-kit','engine-seals','harmonic-damper','oil-pump','sump-baffle','water-pump','pump-wiring']);
const optionalPurchaseSlots=new Set(['rail','fuel-surge','fuel-post-filter','fuel-pre-filter','chargepipes','charge-bend-45','charge-bend-90','charge-couplers','charge-clamps','vacuum-lines','fuel-lines','fuel-return','fuel-end-feed-straight','fuel-end-feed-45','fuel-end-feed-90','fuel-end-return-straight','fuel-end-return-45','fuel-end-return-90','fuel-port-adapters','exhaust-pipes','exhaust-bends','exhaust-flex','exhaust-vband','heat-wrap-ties']);
const systems=[
 {id:'turbo',label:["Turbo","Turbo"],icon:Wind,ids:["turbo","turbo-hot","turbo-cold","manifold","wastegate","bov","boost-control","turbo-support"]},
 {id:'intake',label:["Dolot","Intake"],icon:Wind,ids:["intercooler","intake-manifold","chargepipes","charge-bend-45","charge-bend-90","charge-couplers","charge-clamps","filter","throttle","vacuum-lines"]},
 {id:'fuel',label:["Układ paliwowy","Fuel system"],icon:Droplets,ids:["injectors","pump","regulator","rail","fuel-lines","fuel-return","fuel-pre-filter","fuel-post-filter","fuel-fittings","fuel-end-feed-straight","fuel-end-feed-45","fuel-end-feed-90","fuel-end-return-straight","fuel-end-return-45","fuel-end-return-90","fuel-port-adapters","fuel-surge","pump-wiring"]},
 {id:'engine',label:["Dół silnika","Engine bottom end"],icon:Settings2,ids:["pistons","rods","bearings","bearings-rod","bearings-main","rings","crank","thrust-bearings","main-fasteners","harmonic-damper"]},
 {id:'head',label:["Głowica i rozrząd","Cylinder head & timing"],icon:Settings2,ids:["gasket","fasteners","camshafts","valve-train","intake-valves","exhaust-valves","timing-kit","engine-seals"]},
 {id:'oil',label:["Smarowanie","Lubrication"],icon:Droplets,ids:["oil-feed","breather","oil-cooler","oil-cooler-adapter","turbo-oil-restrictor","oil-thermostat","oil-pump","sump-baffle","fluids"]},
 {id:'cooling',label:["Chłodzenie","Cooling"],icon:Gauge,ids:["radiator","cooling-fan","turbo-water","water-pump"]},
 {id:'electronics',label:["Elektronika","Electronics"],icon:Cpu,ids:["ecu","sensors","egt-expansion","ignition-coils","spark-plugs","wideband","map-sensor","iat-sensor","oil-pressure-sensor","oil-temp-sensor","fuel-pressure-sensor","flex-sensor","egt-probe"]},
 {id:'exhaust',label:["Wydech","Exhaust"],icon:Flame,ids:["downpipe","exhaust-hardware","exhaust-system","exhaust-pipes","exhaust-bends","exhaust-flex","exhaust-vband"]},
 {id:'drivetrain',label:["Napęd","Drivetrain"],icon:Wrench,ids:["clutch","flywheel","drivetrain-review"]},
 {id:'thermal',label:["Ochrona termiczna","Heat management"],icon:Flame,ids:["turbo-insulation","exhaust-wrap","heat-sleeve-oil","heat-sleeve-water","heat-sleeve-fuel","heat-sleeve-wiring","heat-sleeve-vacuum","heat-shield-wg","heat-shield-ignition","heat-shield-mat","heat-reflective-tape","heat-wrap-ties"]},
] as const;
export default function MotoLabBuildPlan({version,range,usage,tier,profile,targetPower,editing=false,onEditProject}:{version:string;range:number;usage:string;tier:string;profile:BuildProfile;targetPower?:number|null;editing?:boolean;onEditProject?:()=>void}){
 const {lang}=useStorefrontLanguage(),en=lang==='en';
 const tr=(pl:string,english:string)=>en?english:pl;
 const fuel:Fuel=fuelModel(profile.fuel);
 const [quotes,setQuotes]=useState<FmicQuote[]>([]),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const [rpmProducts,setRpmProducts]=useState<RpmOption[]>([]),[rpmError,setRpmError]=useState(false);
 const [rpmStatus,setRpmStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [baseDiscoveryStatus,setBaseDiscoveryStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [initialRetry,setInitialRetry]=useState(0);
 const [initialShown,setInitialShown]=useState(false);
 const [quoteSettledKey,setQuoteSettledKey]=useState<string|null>(null);
 const [quoteRetry,setQuoteRetry]=useState(0);
 const [refreshedQuotes,setRefreshedQuotes]=useState<Map<string,FmicQuote|null>>(()=>new Map());
 const [cartQuoteNotice,setCartQuoteNotice]=useState<{sku:string;text:string}|null>(null);
 const [estimateFilter,setEstimateFilter]=useState<'matched'|'pending'|'conflict'|null>(null);
 useEffect(()=>{const ctrl=new AbortController();setRpmStatus('loading');setRpmError(false);fetch('/api/catalog',{cache:'no-store',signal:initialRequestSignal(ctrl.signal)}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.products))throw Error();if(!ctrl.signal.aborted){setRpmProducts(d.products);setRpmStatus('ready')}}).catch(()=>{if(!ctrl.signal.aborted){setRpmError(true);setRpmStatus('error')}});return()=>ctrl.abort()},[initialRetry]);
 const eligible=useMemo(()=>eligibleRpmParts(rpmProducts,version,range),[rpmProducts,version,range]);
 const ownByKey=new Map(eligible.map(p=>['rpm:'+p.id,p]));
 const [discovered,setDiscovered]=useState<DiscoveredPart[]>([]);
 const [discoveredQuotes,setDiscoveredQuotes]=useState<FmicQuote[]>([]);
 useEffect(()=>{const ctrl=new AbortController();setBaseDiscoveryStatus('loading');fetch('/api/catalog/fmic/build-discovery',{cache:'no-store',signal:initialRequestSignal(ctrl.signal)}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.items))throw Error();if(!ctrl.signal.aborted){setDiscovered(d.items);setDiscoveredQuotes(Array.isArray(d.quotes)?d.quotes:[]);setBaseDiscoveryStatus('ready')}}).catch(()=>{if(!ctrl.signal.aborted)setBaseDiscoveryStatus('error')});return()=>ctrl.abort()},[initialRetry]);
 const [extraDiscovered,setExtraDiscovered]=useState<Record<string,DiscoveredPart[]>>({});
 const [extraLookup,setExtraLookup]=useState<Record<string,'loading'|'ready'|'error'>>({});
 const [extraQuotes,setExtraQuotes]=useState<Record<string,FmicQuote[]>>({});
 const [initialExtraStatus,setInitialExtraStatus]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{
  const ctrl=new AbortController(),ids=Object.keys(extraDiscoveryPaths);
  setInitialExtraStatus('loading');setExtraLookup(Object.fromEntries(ids.map(id=>[id,'loading'])));
  fetch('/api/catalog/fmic/build-discovery?slot=initial-extras',{cache:'no-store',signal:initialRequestSignal(ctrl.signal,120000)}).then(async r=>{
   if(!r.ok)throw Error('Initial catalogue lookup failed');
   const data=await r.json();if(!Array.isArray(data.items)||!Array.isArray(data.quotes)||!Array.isArray(data.slots)||ids.some(id=>!data.slots.includes(id)))throw Error('Invalid batch response');
   if(ctrl.signal.aborted)return;
   const bySlot:Record<string,DiscoveredPart[]>=Object.fromEntries(ids.map(id=>[id,[]]));
   for(const item of data.items as DiscoveredPart[])if(Object.hasOwn(bySlot,item.slot))bySlot[item.slot].push(item);
   setExtraDiscovered(bySlot);setExtraQuotes({initial:data.quotes});setExtraLookup(Object.fromEntries(ids.map(id=>[id,'ready'])));setInitialExtraStatus('ready');
  }).catch(()=>{if(!ctrl.signal.aborted){setExtraLookup(Object.fromEntries(ids.map(id=>[id,'error'])));setInitialExtraStatus('error')}});
  return()=>ctrl.abort();
 },[initialRetry]);
 const lookUpParts=async(id:string)=>{
  if(!Object.hasOwn(extraDiscoveryPaths,id)||extraLookup[id]==='loading'||extraLookup[id]==='ready')return;
  setExtraLookup(old=>({...old,[id]:'loading'}));
  try{
   const r=await fetch('/api/catalog/fmic/build-discovery?'+new URLSearchParams({slot:id}),{cache:'no-store',signal:AbortSignal.timeout(90000)});
   if(!r.ok)throw Error('Catalogue lookup failed');
   const data=await r.json();if(!Array.isArray(data.items))throw Error('Invalid catalogue response');
   setExtraDiscovered(old=>({...old,[id]:data.items.filter((d:DiscoveredPart)=>d.slot===id)}));
   if(Array.isArray(data.quotes))setExtraQuotes(old=>({...old,[id]:data.quotes}));
   setExtraLookup(old=>({...old,[id]:'ready'}));
  }catch{setExtraLookup(old=>({...old,[id]:'error'}))}
 };
 const turboTarget=targetPower??powerRangesFor(version)[range]?.max??0;
 const [turboSearch,setTurboSearch]=useState<{target:number;items:DiscoveredPart[];quotes:FmicQuote[];scanned:number;status:'loading'|'ready'|'error'}>({target:0,items:[],quotes:[],scanned:0,status:'loading'});
 const [turboRetry,setTurboRetry]=useState(0);
 const [turboArFilter,setTurboArFilter]=useState(''),[turboFlangeFilter,setTurboFlangeFilter]=useState(''),[turboWgFilter,setTurboWgFilter]=useState('');
 useEffect(()=>{setTurboArFilter('');setTurboFlangeFilter('');setTurboWgFilter('')},[turboTarget]);
 useEffect(()=>{
  if(!turboTarget)return;
  const ctrl=new AbortController();
  setTurboSearch({target:turboTarget,items:[],quotes:[],scanned:0,status:'loading'});
  fetch('/api/catalog/fmic/build-discovery?'+new URLSearchParams({slot:'turbo',targetPs:String(turboTarget)}),{cache:'no-store',signal:initialRequestSignal(ctrl.signal)}).then(async r=>{
   if(!r.ok)throw Error('Turbo catalogue lookup failed');
   const data=await r.json();if(!Array.isArray(data.items)||!Array.isArray(data.quotes)||data.targetPs!==turboTarget)throw Error('Invalid turbo catalogue response');
   if(!ctrl.signal.aborted)setTurboSearch({target:turboTarget,items:data.items.filter((d:DiscoveredPart)=>d.slot==='turbo'&&d.turbo),quotes:data.quotes,scanned:Number(data.scanned)||0,status:'ready'});
  }).catch(()=>{if(!ctrl.signal.aborted)setTurboSearch({target:turboTarget,items:[],quotes:[],scanned:0,status:'error'})});
  return()=>ctrl.abort();
 },[turboTarget,turboRetry]);
 const [pistonSearch,setPistonSearch]=useState<{version:string;items:DiscoveredPart[];quotes:FmicQuote[];scanned:number;status:'loading'|'ready'|'error'}>({version:'',items:[],quotes:[],scanned:0,status:'loading'});
 const [pistonRetry,setPistonRetry]=useState(0);
 const [pistonBoreFilter,setPistonBoreFilter]=useState(''),[pistonCrFilter,setPistonCrFilter]=useState('');
 useEffect(()=>{setPistonBoreFilter('');setPistonCrFilter('');if(profile.internals==='stock')return;const ctrl=new AbortController();setPistonSearch({version,items:[],quotes:[],scanned:0,status:'loading'});fetch('/api/catalog/fmic/build-discovery?'+new URLSearchParams({slot:'pistons',version}),{cache:'no-store',signal:initialRequestSignal(ctrl.signal)}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(d.version!==version||!Array.isArray(d.items))throw Error();if(!ctrl.signal.aborted)setPistonSearch({version,items:d.items.filter((p:DiscoveredPart)=>p.slot==='pistons'&&p.piston),quotes:Array.isArray(d.quotes)?d.quotes:[],scanned:Number(d.scanned)||0,status:'ready'})}).catch(()=>{if(!ctrl.signal.aborted)setPistonSearch({version,items:[],quotes:[],scanned:0,status:'error'})});return()=>ctrl.abort()},[version,profile.internals,pistonRetry]);
 const [engineSearch,setEngineSearch]=useState<{version:string;items:DiscoveredPart[];quotes:FmicQuote[];scanned:number;status:'loading'|'ready'|'error'}>({version:'',items:[],quotes:[],scanned:0,status:'loading'});
 const [engineRetry,setEngineRetry]=useState(0);
 const [engineFilters,setEngineFilters]=useState<Record<string,string>>({});
 useEffect(()=>{setEngineFilters({});const ctrl=new AbortController();setEngineSearch({version,items:[],quotes:[],scanned:0,status:'loading'});fetch('/api/catalog/fmic/build-discovery?'+new URLSearchParams({slot:'engine-parts',version}),{cache:'no-store',signal:initialRequestSignal(ctrl.signal)}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(d.version!==version||!Array.isArray(d.items))throw Error();if(!ctrl.signal.aborted)setEngineSearch({version,items:d.items.filter((p:DiscoveredPart)=>p.enginePart&&Object.hasOwn(engineDiscoveryPaths,p.slot)),quotes:Array.isArray(d.quotes)?d.quotes:[],scanned:Number(d.scanned)||0,status:'ready'})}).catch(()=>{if(!ctrl.signal.aborted)setEngineSearch({version,items:[],quotes:[],scanned:0,status:'error'})});return()=>ctrl.abort()},[version,engineRetry]);
 const discoveries=useMemo(()=>[...discovered,...Object.values(extraDiscovered).flat(),...(turboSearch.target===turboTarget?turboSearch.items:[]),...(profile.internals!=='stock'&&pistonSearch.version===version?pistonSearch.items:[]),...(engineSearch.version===version?engineSearch.items:[])], [discovered,extraDiscovered,turboSearch,turboTarget,pistonSearch,version,profile.internals,engineSearch]);
 const discoveryKey=(d:DiscoveredPart)=>'discover:'+d.slot+':'+d.sku;
 const candidates:Record<string,BuildCandidate>={...supplierCandidates,...Object.fromEntries(discoveries.map(d=>[discoveryKey(d),{sku:d.sku,expectedName:d.name,note:d.reason,injectorPackSize:d.injectorPackSize,injectorFlowCc:d.injectorFlowCc,pumpFlowLph:d.pumpFlowLph,turbo:d.turbo,piston:d.piston,enginePart:d.enginePart,variant:d.material,quantityRequired:d.quantityRequired??(d.piston?d.piston.packSize!==6:d.enginePart?d.enginePart.kind==='rod'?d.enginePart.packSize!==6:['intake-valve','exhaust-valve','valve-spring','camshaft'].includes(d.enginePart.kind):undefined),source:d.source,...(d.turbo?{assembly:{kind:'complete',hotIncluded:true,coldIncluded:true}}:{})} as BuildCandidate])),...Object.fromEntries(eligible.map(p=>['rpm:'+p.id,{sku:p.sku,expectedName:p.name,note:[p.motolab!.note,p.motolab!.noteEn||'Workshop recommendation; exact fitment and geometry require confirmation.'] as [string,string]}]))};
 const brandFor=(k:string)=>ownByKey.get(k)?.brand??candidateBrand(k)??discoveries.find(d=>discoveryKey(d)===k)?.brand;
 const tuPilot=isTuPilot(version,range,usage,fuel,profile);
 const pilot=hasCatalogBuild(version,range,usage,tier,fuel,profile);
 const baseSlots=useMemo(()=>buildParts(version,range,usage,tier,fuel,profile).flatMap((s):PartsSlot[]=>{
  if(s.id==='bearings')return [{...s,id:'bearings-rod',label:['Panewki korbowodowe','Rod bearings'],candidate:undefined,alternatives:[],defaultNone:true},{...s,id:'bearings-main',label:['Panewki główne','Main bearings'],candidate:undefined,alternatives:[],defaultNone:true}];
  if(s.id==='valve-train')return [{...s,label:['Sprężyny zaworowe / zestawy z talerzykami','Valve springs / retainer kits']},{...s,id:'intake-valves',label:['Zawory ssące','Intake valves'],candidate:undefined,alternatives:[],defaultNone:true},{...s,id:'exhaust-valves',label:['Zawory wydechowe','Exhaust valves'],candidate:undefined,alternatives:[],defaultNone:true}];
  return [s];
 }).map(s=>({...s,rpmOptions:eligible.filter(p=>p.motolab?.slot===s.id&&(!tuPilot||s.id==='rods'||s.id==='pistons')).map(p=>'rpm:'+p.id)})),[version,range,usage,tier,fuel,profile,eligible,tuPilot]);
 const [selections,setSelections]=useState<Record<string,Record<string,string>>>({});
 const selection=selections[tier]??{};
 const [quoteRequests,setQuoteRequests]=useState<Record<string,Record<string,boolean>>>({});
 const requestedSlots=quoteRequests[tier]??{};
 const ms43Available=supportsMs43MapOption(version);
 const ms43Selected=ms43Available&&selection.ecu==='ms43-map';
 const ms43Title='Siemens MS43 / MS43X + MAP';
 const ms43Note=version==='m52b25tu'?tr('Konwersja MS42 na MS43: potwierdź wiązkę, przepustnicę i pedał. Wymaga adaptacji MAP i strojenia turbo.','MS42 to MS43 conversion: confirm harness, throttle and pedal. MAP retrofit and turbo calibration required.'):tr('Jeżeli samochód ma MS43, można wykorzystać seryjny sterownik. Wymaga adaptacji MAP i strojenia turbo. Wersje MS45 wymagają osobnej weryfikacji.','If the car has MS43, the factory ECU may be retained. MAP retrofit and turbo calibration required. MS45 versions require separate review.');
 const ms43Safety=tr('Potwierdź firmware, zakres MAP w ciśnieniu absolutnym, kalibrację, zabezpieczenie overboost oraz logowanie i pomiar lambda.','Confirm firmware, absolute MAP range, calibration, overboost protection, logging and lambda measurement.');
 const toggleQuoteRequest=(id:string)=>setQuoteRequests(old=>({...old,[tier]:{...old[tier],[id]:!old[tier]?.[id]}}));
 const clearQuoteRequest=(id:string)=>setQuoteRequests(old=>old[tier]?.[id]?({...old,[tier]:{...old[tier],[id]:false}}):old);
 const [materialQty,setMaterialQty]=useState<Record<string,string>>({});
 const materialKey=(slotId:string,candidateKey:string)=>tier+':'+slotId+':'+candidateKey;
 const engineDataFor=(key:string,id:string)=>candidates[key]?.enginePart??enginePartData(candidates[key]?.expectedName??'',version,id);
 const completeEngineUnit=(key:string,id:string)=>!!candidates[key]&&isCompleteEngineSalesUnit(candidates[key].sku,candidates[key].expectedName,engineDataFor(key,id));
 const engineNeedsQty=(key:string,id:string)=>!completeEngineUnit(key,id)&&(id==='rods'?engineDataFor(key,id)?.packSize!==6:Object.hasOwn(engineDiscoveryPaths,id)&&!['gasket','timing-kit'].includes(id));
 const pistonNeedsQty=(key:string)=>(candidates[key]?.piston??pistonCatalogueData(candidates[key]?.expectedName??'',version))?.packSize!==6;
 const qtyFor=(slotId:string,candidateKey:string)=>{if(completeEngineUnit(candidateKey,slotId))return 1;if(slotId==='injectors'&&candidates[candidateKey]?.injectorPackSize===1){const n=Number(materialQty[materialKey(slotId,candidateKey)]??'6');return Number.isSafeInteger(n)&&n>=1&&n<=50?n:0}if(!candidates[candidateKey]?.materialUnitMm&&!candidates[candidateKey]?.quantityRequired&&!(slotId==='pistons'&&pistonNeedsQty(candidateKey))&&!engineNeedsQty(candidateKey,slotId))return 1;const n=Number(materialQty[materialKey(slotId,candidateKey)]);return Number.isSafeInteger(n)&&n>=1&&n<=50?n:0};
 const demand=estimateFuel(version,range,fuel,targetPower,profile.ethanolPercent);
 const [expanded,setExpanded]=useState<string[]>([]);
 const [intercoolerSize,setIntercoolerSize]=useState('');
 const [filterDiameter,setFilterDiameter]=useState('auto');
 const [turboInlet,setTurboInlet]=useState<{sku:string;diameterMm:number|null}|null>(null);
 const turboDataFor=(key:string)=>candidates[key]?.turbo??turboCatalogueData(candidates[key]?.expectedName??'');
 const turboPrices=new Map(turboSearch.items.map(d=>[d.sku,d.cataloguePrice]));
 const rankTurbo=(a:string,b:string)=>{const technical=compareTurboCatalogue(turboDataFor(a),turboDataFor(b),turboTarget,profile.priority,usage);if(technical)return technical;const x=turboPrices.get(candidates[a]?.sku)??Infinity,y=turboPrices.get(candidates[b]?.sku)??Infinity;return x===y?0:x<y?-1:1};
 const slots=useMemo(()=>{
  const knownQuotes=new Map([...quotes,...discoveredQuotes,...Object.values(extraQuotes).flat(),...engineSearch.quotes,...pistonSearch.quotes,...turboSearch.quotes].map(q=>[q.sku,q]));
  for(const [sku,quote] of refreshedQuotes){
   if(quote)knownQuotes.set(sku,quote);
   else knownQuotes.delete(sku);
  }
  const liveOptionsFor=(slot:PartsSlot)=>partOptions(slot).flatMap(key=>{
   const candidate=candidates[key],own=ownByKey.get(key);
   if(!candidate)return [];
   const q=own?{sku:own.sku,name:own.name,unitPrice:own.price,available:own.visible!==false&&own.stockStatus!=='unavailable'}:knownQuotes.get(candidate.sku);
   return q?[{key,candidate:{...candidate,enginePart:candidate.enginePart??enginePartData(candidate.expectedName,version,slot.id)??undefined},quote:q}]:[];
  });
  const mergeDiscovery=(s:PartsSlot):PartsSlot=>{
   const present=partOptions(s),known=new Set(present.map(k=>candidates[k]?.sku));
   const extra=discoveries.filter(d=>d.slot===s.id&&(!known.has(d.sku)||!present.some(k=>candidates[k]?.sku===d.sku&&candidates[k]?.expectedName===d.name))).map(discoveryKey);
   if(!extra.length)return s;
   const existing=partOptions({...s,rpmOptions:[]}).filter(k=>k!==s.candidate);
   return {...s,alternatives:[...existing,...extra],defaultNone:s.defaultNone??!s.candidate};
  };
  // Resolve turbo options BEFORE dependent manifold/WG/outlet calculations.
  const expandedBase=baseSlots.map((s):PartsSlot=>{
   if(s.id==='pistons'){
    if(profile.internals==='stock')return {...s,candidate:undefined,alternatives:[],rpmOptions:[],defaultNone:true};
    const merged=mergeDiscovery(s);
    // Even exact engine listings require measured geometry; no automatic purchase.
    return {...merged,candidate:undefined,alternatives:partOptions({...merged,rpmOptions:[]}).filter(k=>!!pistonCatalogueData(candidates[k]?.expectedName??'',version)||!!candidates[k]?.piston),defaultNone:true,planNote:['Wybierz tłoki dopiero po potwierdzeniu geometrii silnika i liczby sztuk w opakowaniu.','Select pistons only after confirming engine geometry and sales pack quantity.']};
   }
   if(Object.hasOwn(engineDiscoveryPaths,s.id)){
    if(s.id==='rods'&&['stock','m50b25nv'].includes(profile.rods))return {...s,candidate:undefined,alternatives:[],rpmOptions:[],defaultNone:true};
    const merged=mergeDiscovery(s);
    // Keep curated workshop products and explicitly matching catalogue candidates;
    // measured engine parts must be selected by the customer, never auto-added.
    return {...merged,candidate:undefined,alternatives:partOptions({...merged,rpmOptions:[]}).filter(k=>!!engineDataFor(k,s.id)),defaultNone:true};
   }
   if(s.id==='charge-couplers')return mergeDiscovery(s);
   if(s.id!=='turbo')return s;
   const merged=mergeDiscovery(s);
   const explicit=selection.turbo;
   if(turboSearch.target!==turboTarget||turboSearch.status==='loading')return {...merged,defaultNone:true};
   if(turboSearch.status==='error')return {...merged,defaultNone:true};
   const all=partOptions(merged).filter(k=>{const t=turboDataFor(k);return !t||t.ratingPs>=turboTarget&&t.ratingPs<=turboTarget*1.85});
   const fit=all.filter(k=>{const t=turboDataFor(k);return !!t&&t.ar!==null&&!(t.ar<.60&&turboTarget/t.ratingPs>=.75)&&!!tuTurboSpec(k,candidates)});
   const ranked=fit.filter(k=>liveOptionsFor({...merged,candidate:k,alternatives:[],rpmOptions:[]}).some(o=>o.quote.available&&o.quote.unitPrice>0&&o.quote.name===o.candidate.expectedName)).sort(rankTurbo);
   const best=ranked[0];
   // Do not silently substitute a vanished manually selected variant.
   const stale=!!explicit&&explicit!=='default'&&explicit!=='own'&&!all.includes(explicit);
   return {...merged,candidate:best,alternatives:all.filter(k=>k!==best&&!merged.rpmOptions?.includes(k)),rpmOptions:merged.rpmOptions?.filter(k=>all.includes(k)&&k!==best),defaultNone:stale||!best};
  });
  const turboChoice=expandedBase.find(s=>s.id==='turbo');
  const turboSpec=turboChoice?tuTurboSpec(selectedPart(turboChoice,selection),candidates):null;
  const resolved=resolveTuDependencies(expandedBase,selection,candidates).map(s=>s.id==='turbo'||s.id==='pistons'||Object.hasOwn(engineDiscoveryPaths,s.id)||s.id==='wastegate'&&turboSpec?.wg!=='external'?s:mergeDiscovery(s));
  const turboKey=turboChoice?selectedPart(turboChoice,selection):undefined;
  const ecuSlot=resolved.find(s=>s.id==='ecu');
  const ecu=ecuSlot?selectedPart(ecuSlot,selection):undefined;
  const inlet=turboKey&&turboInlet&&turboInlet.sku===candidates[turboKey]?.sku?turboInlet.diameterMm:null;
  const context={version,power:turboTarget,tier,usage,fuel,ecu,inletMm:inlet,externalWg:turboSpec?.wg==='external',injectorCc:demand?.injectorCc??null,pumpLph:demand?.pumpLph??null,internals:profile.internals,rods:profile.rods};
  const intakeSlot=resolved.find(s=>s.id==='intake-manifold');
  const intakeChoice=intakeSlot?(selection['intake-manifold']&&selection['intake-manifold']!=='default'?selectedPart(intakeSlot,selection):autoRecommendKey(intakeSlot,liveOptionsFor(intakeSlot),context)):undefined;
  const intakeSku=intakeChoice?candidates[intakeChoice]?.sku:undefined;
  const contextWithIntake={...context,intakeSku};
  const filtered=resolved.map(s=>filterInjectorSlot(s,selection,demand?.injectorCc??null,candidates)).map((s):PartsSlot=>{
   const explicit=selection[s.id];
   if(['rail','throttle'].includes(s.id)&&intakeIncludesRailAndThrottle(intakeSku)&&explicit!=='own'){
    const previous=!!explicit&&explicit!=='default';
    return {...s,includedInKit:true,candidate:undefined,alternatives:partOptions({...s,rpmOptions:[]}),defaultNone:true,planNote:previous
     ?['Wybrany kolektor zawiera tę część. Wcześniejszy wybór pozostaje poza kosztorysem i wróci po zmianie dolotu.','The selected intake includes this part. Your previous choice is excluded and will return if you change the intake.']
     :['W zestawie wybranego kolektora ssącego. Nie doliczamy drugiego elementu.','Included in the selected intake manifold kit. No duplicate purchase.']};
   }
   if(s.id==='injectors'&&fuel==='ethanol'){
    return {...s,candidate:undefined,alternatives:partOptions({...s,rpmOptions:[]}),defaultNone:true,autoQuote:!!explicit&&explicit!=='own'&&explicit!=='default',planNote:['Potwierdź zgodność wtryskiwaczy z mieszanką paliwa. Wybrane pozycje trafiają do indywidualnej wyceny.','Confirm injector compatibility with the fuel blend. Selected items are sent for individual quotation.']};
   }
   if(s.id==='pump'&&explicit&&explicit!=='default'&&explicit!=='own'){
    const c=candidates[explicit];if(c&&(pumpNominalFlow(c)===null||fuel==='ethanol'&&!/\bE85\b/i.test(c.expectedName)))return {...s,autoQuote:true,planNote:['Brak jednoznacznego przepływu lub potwierdzenia paliwa w katalogu. Dobór do indywidualnej wyceny.','Ambiguous flow or fuel compatibility. Individual quotation required.']};
   }
   if(requiresMeasurementReview(s,selection,partOptions(s)))return {...s,autoQuote:true,planNote:['Wybrany wariant wymaga potwierdzenia wymiarów i kompletności przed zakupem. Trafia do indywidualnej wyceny.','Selected variant requires dimensional and package verification before purchase. Individual quotation required.']};
   if(explicit&&explicit!=='default')return s;
   if(!automaticSlots.has(s.id))return s;
   const options=partOptions(s),live=liveOptionsFor(s);
   const recommended=autoRecommendKey(s,live,contextWithIntake);
   const reviewOnly=measurementReviewSlots.has(s.id);
   const key=recommended??autoQuoteReference(s,live,contextWithIntake);
   if(!key){if(reviewOnly)return {...s,candidate:undefined,alternatives:options,defaultNone:true};if(s.id==='pump')return {...s,candidate:undefined,alternatives:options,defaultNone:true,planNote:['Brak automatycznie dobranej pojedynczej pompy. Potwierdź przepływ przy ciśnieniu roboczym i zgodność z paliwem.','No automatic single-pump match. Confirm operating-pressure flow and fuel compatibility.']};return s;}
   return {...s,candidate:key,autoQuote:reviewOnly||!recommended,alternatives:options.filter(k=>k!==key&&!s.rpmOptions?.includes(k)),rpmOptions:s.rpmOptions?.filter(k=>k!==key),defaultNone:false,qty:s.qty??1};
  });
  const extra=turboAssemblySlots(filtered,selection,candidates);
  return filtered.flatMap(s=>s.id==='turbo'?[s,...extra]:[s]);
 },[baseSlots,selection,discoveries,eligible,demand?.injectorCc,demand?.pumpLph,turboSearch,turboTarget,profile.priority,profile.internals,profile.rods,version,usage,tier,fuel,turboInlet,quotes,discoveredQuotes,extraQuotes,engineSearch.quotes,pistonSearch.quotes,refreshedQuotes]);
 const turboSlot=slots.find(s=>s.id==='turbo');
 const selectedTurbo=turboSlot?selectedPart(turboSlot,selection):undefined;
 const selectedTurboSku=selectedTurbo?candidates[selectedTurbo]?.sku:undefined;
 useEffect(()=>{
  setFilterDiameter('auto');
  if(!selectedTurboSku)return;
  const ctrl=new AbortController();
  fetch('/api/catalog/fmic/build-discovery?'+new URLSearchParams({turboSku:selectedTurboSku}),{signal:initialRequestSignal(ctrl.signal),cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(d.sku!==selectedTurboSku)throw Error();if(!ctrl.signal.aborted)setTurboInlet({sku:d.sku,diameterMm:typeof d.diameterMm==='number'?d.diameterMm:null})}).catch(()=>{if(!ctrl.signal.aborted)setTurboInlet({sku:selectedTurboSku,diameterMm:null})});
  return()=>ctrl.abort();
 },[selectedTurboSku]);
 const inletMm=selectedTurboSku&&turboInlet?.sku===selectedTurboSku?turboInlet.diameterMm:null;
 const [activeSystem,setActiveSystem]=useState<string>('turbo');
 const [onlyAssigned,setOnlyAssigned]=useState(false);
 const systemHeadingRef=useRef<HTMLDivElement>(null);
 const scrollTarget=useRef<{slot?:string;focus?:boolean}|null>(null);
 const [systemScrollRequest,setSystemScrollRequest]=useState(0);
 const requestBuildScroll=(slot?:string,focus=false)=>{scrollTarget.current={slot,focus};setSystemScrollRequest(n=>n+1)};
 const navigateSystem=(id:string,slot?:string)=>{setActiveSystem(id);setExpanded([]);setOnlyAssigned(false);requestBuildScroll(slot,!!slot)};
 useLayoutEffect(()=>{
  if(!systemScrollRequest||!scrollTarget.current)return;
  const target=scrollTarget.current;
  scrollTarget.current=null;
  const heading=systemHeadingRef.current;
  if(!heading)return;
  const card=target.slot?Array.from(heading.parentElement?.querySelectorAll<HTMLElement>('[data-build-slot]')??[]).find(el=>el.dataset.buildSlot===target.slot):undefined;
  const anchor=target.slot?card?.querySelector<HTMLElement>('.rpm-parts-slot-head'):heading;
  if(!anchor)return;
  if(target.focus)anchor.focus({preventScroll:true});
  const rect=anchor.getBoundingClientRect();
  const header=document.querySelector<HTMLElement>('.rpm-header-v2');
  const offset=Math.max(0,header?.getBoundingClientRect().bottom??0)+16;
  // A product selection keeps the current viewport unless its header is out of view.
  if(target.slot&&rect.top>=offset&&rect.bottom<=window.innerHeight-16)return;
  window.scrollTo({top:Math.max(0,window.scrollY+rect.top-offset),behavior:'instant'});
 },[systemScrollRequest]);
 const [brandFilters,setBrandFilters]=useState<Record<string,string>>({});
 const [optionQueries,setOptionQueries]=useState<Record<string,string>>({});
 
 const issues=assessBuild(slots,selection,version,range,fuel,profile.ethanolPercent,targetPower,candidates);
 const injectorSlot=slots.find(s=>s.id==='injectors'),injectorKey=injectorSlot?selectedPart(injectorSlot,selection):undefined;
 if(injectorKey&&injectorQuantityIssue(candidates[injectorKey],qtyFor('injectors',injectorKey)))issues.push({id:'injector-quantity',slots:['injectors'],level:'conflict',message:['Układ sześciocylindrowy wymaga co najmniej 6 pojedynczych wtryskiwaczy. Zwiększ ilość lub pomiń zakup, jeśli masz już komplet.','A six-cylinder system requires at least 6 individual injectors. Increase quantity or exclude the purchase if you already have a complete set.']});
 const selectedKey=(id:string)=>{const slot=slots.find(s=>s.id===id);return slot?selectedPart(slot,selection):undefined};
 const pk=selectedKey('pistons'),rk=selectedKey('rods'),gk=selectedKey('gasket'),ringKey=selectedKey('rings');
 const geometry=engineGeometryConflicts(pk?(candidates[pk]?.piston??pistonCatalogueData(candidates[pk]?.expectedName??'',version)):null,rk?engineDataFor(rk,'rods'):null,gk?engineDataFor(gk,'gasket'):null,ringKey?engineDataFor(ringKey,'rings'):null);
 if(geometry.pin)issues.push({id:'rod-piston-pin',slots:['pistons','rods'],level:'conflict',message:['Niezgodne nominalne średnice sworznia tłoka i korbowodu.','Nominal piston pin and connecting rod pin bore diameters conflict.']});
 if(geometry.gasket)issues.push({id:'piston-gasket-bore',slots:['pistons','gasket'],level:'conflict',message:['Nominalny otwór uszczelki głowicy jest mniejszy niż średnica wybranego tłoka.','Nominal head gasket bore is smaller than the selected piston bore.']});
 if(geometry.rings)issues.push({id:'piston-ring-bore',slots:['pistons','rings'],level:'conflict',message:['Niezgodne nominalne średnice tłoka i pierścieni. Potwierdź także grubość pierścieni, rowki i luz na zamku.','Nominal piston and ring bore mismatch. Confirm ring thickness, grooves and end gap as well.']});
 if(pk&&ringKey&&!geometry.rings)issues.push({id:'piston-ring-review',slots:['pistons','rings'],level:'review',message:['Potwierdź średnicę cylindra, profil i grubość pierścieni oraz luz w rowku i na zamku.','Confirm cylinder bore, ring profile, thickness, groove clearance and end gap.']});
 if(pk&&rk&&!geometry.pin)issues.push({id:'rod-piston-geometry-review',slots:['pistons','rods'],level:'review',message:['Potwierdź skok wału, długość korbowodu, CH, średnicę sworznia i wysokość tłoka względem bloku.','Confirm crank stroke, rod length, compression height, pin and piston deck clearance.']});
 const conflicts=issues.filter(i=>i.level==='conflict');
 const keys=Array.from(new Set(slots.flatMap(partOptions)));
 const manifoldSpec=tuManifoldSpec(slots,selection,tier,candidates),manifold=tuManifoldEstimate(rpmProducts,manifoldSpec);
 const [manifoldChoices,setManifoldChoices]=useState<Record<string,Record<string,string>>>({});
 const [manifoldEditing,setManifoldEditing]=useState(false);
 const turboIdentity=selectedTurboSku??'no-turbo';
 const manifoldKey=tier+':'+(manifoldSpec?.sku??'')+':'+(manifoldSpec?.flange??'')+':'+(manifoldSpec?.wg??'')+':'+turboIdentity;
 const [manifoldRecheck,setManifoldRecheck]=useState<Record<string,boolean>>({});
 const [manifoldTurboWarning,setManifoldTurboWarning]=useState(false);
 const priorManifold=useRef<{tier:string;turbo:string;configured:boolean}|null>(null);
 const customChoices=manifoldChoices[manifoldKey]??{};
 const manifoldProduct=manifold?rpmProducts.find(p=>p.id===manifold.product.id&&p.sku===manifold.product.sku):undefined;
 const configuredManifold=manifoldProduct&&manifoldSpec?manifoldConfiguration(manifoldProduct,manifoldSpec,customChoices):null;
 const manifoldPrice=configuredManifold?.unitPrice??manifold?.price??0;
 const manifoldOptionsComplete=!!configuredManifold?.line;
 const manifoldReady=manifoldOptionsComplete&&!manifoldRecheck[tier];
 useLayoutEffect(()=>{
  const previous=priorManifold.current;
  const changed=!!previous&&previous.tier===tier&&previous.turbo!==turboIdentity;
  if(changed){
   // Clear all variants in the active tier so returning to an earlier turbo
   // cannot silently restore a stale configuration.
   setManifoldChoices(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!key.startsWith(tier+':'))));
   setManifoldEditing(false);
   if(previous?.configured&&selection.manifold!=='own'){
    setManifoldRecheck(old=>({...old,[tier]:true}));
    setManifoldTurboWarning(true);
   }
  }
  priorManifold.current={tier,turbo:turboIdentity,configured:!changed&&selection.manifold!=='own'&&(manifoldReady||!!(previous?.tier===tier&&previous.turbo===turboIdentity&&previous.configured))};
 },[tier,turboIdentity,manifoldReady,selection.manifold]);
 const setManifoldChoice=(id:string,value:string)=>{setManifoldChoices(old=>({...old,[manifoldKey]:{...old[manifoldKey],[id]:value}}));setCartStatus('');setCartError('')};
 const turboQuoteMap=new Map([...discoveredQuotes,...Object.values(extraQuotes).flat(),...(pistonSearch.version===version&&profile.internals!=='stock'&&pistonSearch.status==='ready'?pistonSearch.quotes:[]),...(engineSearch.version===version&&engineSearch.status==='ready'?engineSearch.quotes:[]),...(turboSearch.target===turboTarget&&turboSearch.status==='ready'?turboSearch.quotes:[])].map(q=>[q.sku,q]));
 const skuKey=[...new Set(keys.filter(k=>!ownByKey.has(k)&&turboQuoteMap.get(candidates[k].sku)?.name!==candidates[k].expectedName).map(k=>candidates[k].sku))].sort().join('|');
 const initialDiscoveryPending=rpmStatus==='loading'||baseDiscoveryStatus==='loading'||initialExtraStatus==='loading'||(turboTarget>0&&(turboSearch.target!==turboTarget||turboSearch.status==='loading'))||engineSearch.version!==version||engineSearch.status==='loading'||(profile.internals!=='stock'&&(pistonSearch.version!==version||pistonSearch.status==='loading'))||!!(selectedTurboSku&&turboInlet?.sku!==selectedTurboSku);
 useEffect(()=>{
  if(!initialShown&&initialDiscoveryPending)return;
  const controller=new AbortController();setQuotes([]);setQuoteSettledKey(null);
  if(!skuKey){setState('ready');setQuoteSettledKey(skuKey);return}
  setState('loading');
  quoteFmicBuild(skuKey.split('|'),initialRequestSignal(controller.signal,120000)).then(q=>{if(!controller.signal.aborted){setQuotes(q);setState('ready');setQuoteSettledKey(skuKey)}}).catch(()=>{if(!controller.signal.aborted){setState('error');setQuoteSettledKey(skuKey)}});
  return()=>controller.abort();
 },[skuKey,initialShown||!initialDiscoveryPending,initialRetry,quoteRetry]);
 const pricesPending=quoteSettledKey!==skuKey||state==='loading';
 const quoteError=!pricesPending&&state==='error';
 useLayoutEffect(()=>{if(!initialDiscoveryPending&&!initialShown)setInitialShown(true)},[initialDiscoveryPending,initialShown]);
 const initialWarning=rpmStatus==='error'||baseDiscoveryStatus==='error'||initialExtraStatus==='error'||turboSearch.status==='error'||engineSearch.status==='error'||(profile.internals!=='stock'&&pistonSearch.status==='error');
 const retryInitialSources=()=>{setRefreshedQuotes(new Map());setCartQuoteNotice(null);setInitialRetry(n=>n+1);setTurboRetry(n=>n+1);setEngineRetry(n=>n+1);setPistonRetry(n=>n+1)};
 const supplementalQuotes=new Map((pricesPending||quoteError?[]:quotes).map(q=>[q.sku,q]));
 const quotesByCandidate=new Map(keys.flatMap((key):[string,FmicQuote][]=>{
  const candidate=candidates[key];
  const own=ownByKey.get(key);
  if(own)return [[key,{sku:own.sku,name:own.name,unitPrice:own.price,available:true,image:own.images?.[0]??null,updatedAt:''}]];
  const discovered=turboQuoteMap.get(candidate.sku);
  const quote=refreshedQuotes.has(candidate.sku)?refreshedQuotes.get(candidate.sku)
   :discovered?.name===candidate.expectedName?discovered:supplementalQuotes.get(candidate.sku);
  return quote?.name===candidate.expectedName?[[key,quote]]:[];
 }));
 const choose=(id:string,key:string)=>{clearQuoteRequest(id);setSelections(s=>{const next={...s[tier],[id]:key};if(pilot&&id==='turbo'){delete next.wastegate}if(id==='turbo'&&s[tier]?.turbo!==key&&next.filter!=='own'){delete next.filter}if(id==='charge-couplers'&&s[tier]?.[id]!==key&&next['charge-clamps']!=='own'){delete next['charge-clamps']}return {...s,[tier]:next}});setExpanded(s=>s.filter(x=>x!==id));setCartStatus('');setCartError('');if(key!=='own'&&key!=='default')requestBuildScroll(id)};
 const money=(n:number)=>n.toLocaleString(en?'en-GB':'pl-PL',{style:'currency',currency:'PLN'});
 const [busy,setBusy]=useState(''),[cartStatus,setCartStatus]=useState(''),[cartError,setCartError]=useState('');
 const [offerError,setOfferError]=useState('');
 const lock=useRef(false);
 useEffect(()=>{setExpanded([]);setManifoldEditing(false);setCartStatus('');setCartError('')},[tier,manifoldKey]);
 async function add(slot:PartsSlot,q:FmicQuote,qty:number){
  if(!Number.isSafeInteger(qty)||qty<1||qty>50||lock.current||slot.autoQuote||slot.includedInKit||conflicts.some(i=>i.slots.includes(slot.id)))return;
  const key=selectedPart(slot,selection);
  if(!key)return;
  lock.current=true;setBusy(q.sku);setCartStatus('');setCartError('');setCartQuoteNotice(null);
  try{
   const p=ownByKey.get(key);
   if(p){
    const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.products))throw Error();
    const fresh=eligibleRpmParts(d.products,version,range).find(x=>x.id===p.id&&x.sku===p.sku&&x.name===q.name&&x.price===q.unitPrice&&JSON.stringify(x.motolab)===JSON.stringify(p.motolab));if(!fresh){setRpmProducts(d.products);throw Error()}
    const raw:unknown=JSON.parse(localStorage.getItem('rpm-cart')??'[]');if(!Array.isArray(raw))throw Error();
    const lines=(raw as CartLine[]).filter(l=>l&&(l.fmicSku||!isRetiredDemoProductId(l.productId)));const key=fresh.id+'-'+JSON.stringify({});const existing=lines.find(l=>l.key===key);if((existing?.qty??0)+qty>50||(!existing&&lines.length>=30))throw Error();
    const line:CartLine={key,productId:fresh.id,qty:(existing?.qty??0)+qty,unitPrice:fresh.price};localStorage.setItem('rpm-cart',JSON.stringify(existing?lines.map(l=>l.key===key?line:l):[...lines,line]));window.dispatchEvent(new Event(CART_EVENT));
   }else{await addFmicToCart(q.sku,qty,q.unitPrice,q.name)}
   setCartStatus(q.sku);
  }catch(error){
   if(error instanceof FmicCartQuoteChanged){
    setRefreshedQuotes(previous=>new Map(previous).set(q.sku,error.quote));
    setSelections(previous=>({...previous,[tier]:{...previous[tier],[slot.id]:key}}));
    const message=error.reason==='identity'
     ?tr('Dane części uległy zmianie. Sprawdź ponownie katalog i wybierz część.','Part details changed. Refresh the catalogue and select the component again.')
     :error.reason==='availability'
      ?tr('Część jest teraz niedostępna. Kosztorys został zaktualizowany.','The part is currently unavailable. The estimate has been updated.')
      :error.quote&&Number.isFinite(error.quote.unitPrice)&&error.quote.unitPrice>0
       ?tr('Cena za jednostkę zmieniła się z ','Unit price changed from ')+money(q.unitPrice)+tr(' na ',' to ')+money(error.quote.unitPrice)+tr('. Sprawdź sumę i dodaj ponownie.','. Review the subtotal and add it again.')
       :tr('Cena części wymaga potwierdzenia. Pozycja została wyłączona z sumy.','The price needs confirmation. The item was excluded from the subtotal.');
    setCartQuoteNotice({sku:q.sku,text:message});
   }else{setCartError(q.sku)}
  }finally{lock.current=false;setBusy('')}
 }
 async function addManifold(){
  if(lock.current||!manifoldReady||!manifoldProduct||!manifoldSpec||!configuredManifold?.line||conflicts.some(i=>i.slots.includes('manifold')))return;
  lock.current=true;setBusy(manifoldProduct.sku);setCartStatus('');setCartError('');
  try{
   const r=await fetch('/api/catalog',{cache:'no-store'});if(!r.ok)throw Error();
   const d=await r.json();if(!Array.isArray(d.products))throw Error();
   const fresh=(d.products as RpmOption[]).find(p=>p.id===manifoldProduct.id&&p.sku===manifoldProduct.sku&&p.name===manifoldProduct.name&&p.visible===true&&['available','order'].includes(p.stockStatus??''));
   const next=fresh?manifoldConfiguration(fresh,manifoldSpec,customChoices):null;
   if(!next?.line||next.line.key!==configuredManifold.line.key||next.line.unitPrice!==configuredManifold.line.unitPrice){setRpmProducts(d.products);throw Error()}
   const raw:unknown=JSON.parse(localStorage.getItem('rpm-cart')??'[]');if(!Array.isArray(raw))throw Error();
   const lines=(raw as CartLine[]).filter(l=>l&&(l.fmicSku||!isRetiredDemoProductId(l.productId)));
   const existing=lines.find(l=>l.key===next.line!.key);
   if((existing?.qty??0)>=50||(!existing&&lines.length>=30))throw Error();
   const line={...next.line,qty:(existing?.qty??0)+1};
   localStorage.setItem('rpm-cart',JSON.stringify(existing?lines.map(l=>l.key===line.key?line:l):[...lines,line]));
   window.dispatchEvent(new Event(CART_EVENT));setCartStatus(manifoldProduct.sku);
  }catch{setCartError(manifoldProduct.sku)}finally{lock.current=false;setBusy('')}
 }
 if(!slots.length)return null;
 const quoteForSlot=(slot:typeof slots[number])=>{const k=selectedPart(slot,selection);return k?quotesByCandidate.get(k):undefined};
 const grouped=systems.map(g=>({...g,parts:slots.filter(s=>(g.ids as readonly string[]).includes(s.id))}));
 const other=slots.filter(s=>!systems.some(g=>(g.ids as readonly string[]).includes(s.id)));
 const groups:{id:string;label:readonly string[];icon:typeof Package;ids:readonly string[];parts:typeof slots}[]=other.length?[...grouped,{id:'other',label:['Pozostałe','Other'],icon:Package,ids:[],parts:other}]:grouped;
 const current=groups.find(g=>g.id===activeSystem)??groups[0];
 const classifySlot=(s:typeof slots[number]):'matched'|'pending'|'owned'|'conflict'|'optional'|'advice'=>{
 if(selection[s.id]==='own')return 'owned';
 if(conflicts.some(i=>i.slots.includes(s.id)))return 'conflict';
 if(s.id==='manifold'&&manifoldSpec)return manifoldReady&&manifoldPrice>0?'matched':'pending';
 if(s.includedInKit)return 'advice';
 const k=selectedPart(s,selection),q=quoteForSlot(s);
 if(s.autoQuote)return 'pending';
 if(!k&&(s.id==='pistons'&&profile.internals==='auto'||s.id==='rods'&&profile.rods==='auto'||['camshafts','valve-train','intake-valves','exhaust-valves','thrust-bearings','main-fasteners','timing-kit'].includes(s.id)&&Object.hasOwn(engineDiscoveryPaths,s.id)||optionalPurchaseSlots.has(s.id)||s.id==='regulator'&&version.startsWith('m')&&(powerRangesFor(version)[range]?.max??Infinity)<=400))return 'optional';
 if(!k&&!partOptions(s).length&&s.planNote&&(workshopChecks.has(s.id)||s.id==='intake-manifold'||s.id==='pistons'&&profile.internals==='stock'||s.id==='rods'&&['stock','m50b25nv'].includes(profile.rods)))return 'advice';
 return k&&q?.available&&Number.isFinite(q.unitPrice)&&q.unitPrice>0&&qtyFor(s.id,k)>0?'matched':'pending';
 };
 const slotStatuses=new Map(slots.map(slot=>[slot.id,classifySlot(slot)]));
 const slotState=(slot:PartsSlot)=>slotStatuses.get(slot.id)??'pending';
 const hasSelection=(s:typeof slots[number])=>slotState(s)==='matched';
 const resolvedSlots=current.parts.filter(hasSelection);
 const workshopSlots=current.parts.filter(s=>slotState(s)==='advice');
 const optionalSlots=current.parts.filter(s=>slotState(s)==='optional');
 const excludedSlots=current.parts.filter(s=>slotState(s)==='owned');
 const visibleSlots=onlyAssigned?resolvedSlots:current.parts.filter(s=>!['advice','optional','owned'].includes(slotState(s)));
 const currentIndex=groups.indexOf(current);
 const pricedSubtotal=(parts:typeof slots)=>parts.reduce((sum,slot)=>{
  if(!hasSelection(slot))return sum;
  if(slot.id==='manifold'&&manifoldSpec)return sum+manifoldPrice;
  const key=selectedPart(slot,selection);
  const quote=quoteForSlot(slot);
  return sum+(key&&quote?quote.unitPrice*qtyFor(slot.id,key):0);
 },0);
 const systemTotal=pricedSubtotal(current.parts);
 const total=pricedSubtotal(slots);
 const remaining=budgetRemaining(profile.budgetPln,total);
 const ownCount=slots.filter(s=>selection[s.id]==='own').length;
 const matchedCount=slots.filter(hasSelection).length;
 const unassigned=slots.filter(s=>slotState(s)==='pending').length;
 const optionalCount=slots.filter(s=>slotState(s)==='optional').length;
 const conflictSlotCount=slots.filter(s=>slotState(s)==='conflict').length;
 const estimateStatuses=[
  {id:'matched',label:tr('Wycenione','Priced'),count:matchedCount,icon:CheckCircle2},
  {id:'pending',label:tr('Do doboru / wyceny','Select / quote'),count:unassigned,icon:Package},
  {id:'conflict',label:tr('Konflikty','Conflicts'),count:conflictSlotCount,icon:AlertTriangle},
 ] as const;
 const estimateItems=estimateFilter?groups.flatMap(group=>group.parts.filter(slot=>slotState(slot)===estimateFilter).map(slot=>({group,slot}))):[];
 const adviceCount=slots.filter(s=>slotState(s)==='advice').length;
 const purchaseCount=slots.length-adviceCount-optionalCount;
 const progress=matchedCount/Math.max(purchaseCount,1);
 const quantityPending=slots.filter(s=>{if(s.autoQuote)return false;const k=selectedPart(s,selection);return !!k&&!!quoteForSlot(s)&&!!(candidates[k]?.materialUnitMm||candidates[k]?.quantityRequired||s.id==='pistons'&&pistonNeedsQty(k)||engineNeedsQty(k,s.id))&&!qtyFor(s.id,k)}).length;
 const quoteRequested=(slot:typeof slots[number])=>(slot.autoQuote||slot.id==='ecu'&&ms43Selected||requestedSlots[slot.id]===true)&&['pending','optional'].includes(slotState(slot));
 const requestedCount=slots.filter(quoteRequested).length;
 const referenceCount=slots.filter(s=>s.fitmentReference&&selection[s.id]!=='own'&&!quoteForSlot(s)).length;

 function projectSnapshot(includeAll=false):OfferSnapshot{
  const blocked=(id:string)=>conflicts.some(i=>i.slots.includes(id));
  const rowFor=(slot:typeof slots[number]):OfferRow=>{
   const label=slot.label[en?1:0];
   if(slotState(slot)==='advice')return {kind:'advice',label,product:tr('Zalecenie warsztatowe','Workshop advice'),qty:null,unitPrice:null,status:tr('Do weryfikacji','Review required'),note:slot.planNote?.[en?1:0],priced:false};
   if(selection[slot.id]==='own')return {kind:'excluded',label,product:tr('Pominięta w zakupach','Excluded from purchases'),qty:null,unitPrice:null,status:tr('Poza wyceną','Excluded'),priced:false};
   if(slot.id==='manifold'&&manifoldSpec){
    const product=manifoldProduct?.name??tr('Kolektor RPM Custom','RPM Custom manifold');
    const configured=configuredManifold;const config=configured?configured.customGroups.flatMap(g=>{const option=g.options.find(o=>o.id===configured.chosenOptions[g.id]);return option?[g.name+': '+option.label]:[]}).join(' · '):'';
    return {kind:blocked(slot.id)?'conflict':manifoldPrice>0?'purchase':'pending',label,product,sku:manifoldSpec.sku,qty:1,unitPrice:manifoldPrice>0?manifoldPrice:null,status:blocked(slot.id)?tr('Konflikt','Conflict'):manifoldReady?tr('Skonfigurowano','Configured'):tr('Wstępna wycena','Provisional'),note:[manifoldSpec.flangeLabel,manifoldSpec.wg==='internal'?'IWG':'EWG',config,!manifoldReady?tr('Nadwozie / konfiguracja do potwierdzenia','Chassis / configuration to confirm'):''].filter(Boolean).join(' · '),priced:!blocked(slot.id)&&manifoldReady&&manifoldPrice>0};
   }
   if(slot.id==='ecu'&&ms43Selected)return {kind:'pending',quoteRequested:true,label,product:ms43Title,qty:null,unitPrice:null,status:tr('Dodano do wyceny','Requested for quote'),note:ms43Title+' · '+ms43Note+' '+ms43Safety+' '+tr('Ustal, czy klient ma już ECU i MAP. Nie dublować osobno wybranych elementów.','Confirm whether ECU and MAP are already owned. Do not duplicate separately selected components.'),priced:false};
   if(slot.autoQuote&&!blocked(slot.id)){
    const key=selectedPart(slot,selection),candidate=key?candidates[key]:undefined,q=quoteForSlot(slot);
    return {kind:'pending',quoteRequested:true,label,product:candidate?.expectedName??label,sku:candidate?.sku,qty:null,unitPrice:q?.unitPrice??null,status:tr('Wstępny dobór – do potwierdzenia','Preliminary selection – confirmation required'),note:[candidate?.expectedName,candidate?.sku?'SKU '+candidate.sku:'',q?.unitPrice?tr('Cena katalogowa za jednostkę: ','Catalogue unit price: ')+money(q.unitPrice):'',candidate?.note[en?1:0],slot.planNote?.[en?1:0]].filter(Boolean).join(' · '),priced:false};
   }
   if(quoteRequested(slot)){
    const refs=oemReferences(version,slot.id,profile.internals);
    return {kind:'pending',quoteRequested:true,label,product:tr('Do indywidualnej wyceny','Individual quotation required'),qty:null,unitPrice:null,status:tr('Dodano do wyceny','Requested for quote'),note:[slot.planNote?.[en?1:0],...refs.map(ref=>'OEM '+ref.number+' ('+localizedOemVariant(ref.variant,en)+')'),refs.length?tr('Numery referencyjne – potwierdzić VIN i pomiary.','Reference numbers – confirm VIN and measurements.'):''].filter(Boolean).join(' · '),priced:false};
   }
   const key=selectedPart(slot,selection),candidate=key?candidates[key]:undefined,q=quoteForSlot(slot),qty=key?qtyFor(slot.id,key):0;
   const priced=hasSelection(slot);
   const product=q?.name??candidate?.expectedName??slot.fitmentReference?.label??tr('Do indywidualnego doboru','Individual selection required');
   const note=[slot.id==='injectors'&&candidate?.injectorPackSize===1?qty+' '+tr('szt. pojedynczych wtryskiwaczy, cena jednostkowa za sztukę.','individual injectors, unit price per injector.'):'',slotState(slot)==='optional'?tr('Zakup opcjonalny: zależy od posiadanego osprzętu, zastosowania i wymagań technicznych. Może być konieczny do prawidłowej realizacji projektu.','Optional purchase: depends on existing hardware, intended use and technical requirements. May be necessary to complete the build correctly.'):'',candidate?.materialUnitMm&&qty?tr('Łączna długość: ','Total length: ')+(qty*candidate.materialUnitMm/1000)+' m':'',slot.planNote?.[en?1:0],!slot.planNote?candidate?.note[en?1:0]:'',includeAll&&!priced&&!q?oemReferences(version,slot.id,profile.internals).map(ref=>'OEM '+ref.number+' ('+ref.variant+')').join('; '):''].filter(Boolean).join(' · ');
   const status=blocked(slot.id)?tr('Konflikt','Conflict'):slotState(slot)==='optional'?tr('Opcjonalny zakup','Optional purchase'):priced?tr('Wycena wstępna','Provisional'):q&&!qty?tr('Ustal ilość','Set quantity'):q&&!q.available?tr('Niedostępny','Unavailable'):tr('Do doboru / wyceny','Select / quote');
   return {kind:blocked(slot.id)?'conflict':priced?'purchase':slotState(slot)==='optional'?'optional':'pending',label,product,sku:candidate?.sku,qty:qty||null,unitPrice:q?.unitPrice??null,status,note,priced};
  };
  let engine:string=version;for(const family of POWER_ENGINES)for(const v of family.versions)if(v.id===version)engine=v.name;
  const snapshot:OfferSnapshot={
   language:en?'en':'pl',engine,power:targetPower??null,usage:usage==='street'?tr('Ulica','Street'):usage==='track'?tr('Tor','Track'):'Drift',tier:tr('Projekt rekomendowany','Recommended project'),date:new Date().toLocaleDateString(en?'en-GB':'pl-PL',{timeZone:'Europe/Warsaw'}),
   parameters:[
    {label:tr('Paliwo','Fuel'),value:profile.fuel==='ethanol'?'E'+profile.ethanolPercent:profile.fuel==='flex'?'Flex Fuel':profile.fuel.toUpperCase()},
    {label:tr('Tłoki','Pistons'),value:({stock:tr('Seryjne','Stock'),forged:tr('Kute','Forged'),auto:tr('Do oceny','To assess')})[profile.internals]},
    {label:tr('Korbowody','Connecting rods'),value:({stock:tr('Seryjne','Stock'),m50b25nv:'M50B25 NV',forged:tr('Kute','Forged'),auto:tr('Do oceny','To assess')})[profile.rods]},
    {label:tr('Budżet','Budget'),value:profile.budgetPln===null?tr('Budżetu nie ustalono','Budget not set'):money(profile.budgetPln)}
   ],
   groups:groups.map(g=>({label:g.label[en?1:0],rows:g.parts.map(rowFor).filter(r=>includeAll||r.priced||r.quoteRequested)})).filter(g=>g.rows.length),
   issues:conflicts.map(issue=>issue.message[en?1:0]),
   incomplete:pricesPending||quoteError||initialDiscoveryPending||initialWarning||unassigned>0||conflictSlotCount>0
  };
  return snapshot;
 }
 function printOffer(){
  const snapshot=projectSnapshot();
  const popup=window.open('','_blank');if(!popup){setOfferError(tr('Zezwól na otwieranie nowego okna, aby wyświetlić ofertę.','Allow pop-ups to open the offer.'));return}
  popup.opener=null;popup.document.open();popup.document.write(renderBuildOffer(snapshot,window.location.origin));popup.document.close();
  const printButton=popup.document.getElementById('print-offer') as HTMLButtonElement|null;
  if(printButton)printButton.addEventListener('click',async()=>{printButton.disabled=true;const logo=popup.document.querySelector<HTMLImageElement>('img.logo');try{if(logo)await logo.decode()}catch{}finally{printButton.disabled=false;popup.focus();popup.print()}});setOfferError('');
 }

 const sourcingSubject=tr('RPM Custom – skompletowanie projektu ','RPM Custom – complete build sourcing ')+version.toUpperCase();
 function downloadSourcing(){
  const s=projectSnapshot(true);
  const text=[sourcingSubject,s.engine+' · '+(s.power??'—')+' '+tr('KM','PS')+' · '+s.usage,...s.parameters.map(p=>p.label+': '+p.value),...(s.issues.length?['',tr('Konflikty do rozwiązania','Conflicts to resolve'),...s.issues]:[]),'',...s.groups.flatMap(g=>['=== '+g.label+' ===',...g.rows.map(r=>[r.label,r.product,r.sku?'SKU '+r.sku:'',r.qty===null?tr('Ilość do ustalenia','Quantity to confirm'):String(r.qty),r.priced&&r.unitPrice!==null?money(r.unitPrice):tr('Do wyceny / weryfikacji','Quote / review required'),r.status,r.note??''].filter(Boolean).join(' | ')),'']),tr('Referencje OEM wymagają potwierdzenia po VIN, wersji silnika i pomiarach. Nie są ofertą ani potwierdzeniem dostępności.','OEM references require VIN, engine version and measurement checks. Not an offer or availability confirmation.')].join('\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='RPM-Custom-'+version+'-projekt.txt';document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const pistonDataFor=(key:string)=>candidates[key]?.piston??pistonCatalogueData(candidates[key]?.expectedName??'',version);
 const rationaleFor=(slot:typeof slots[number],key:string)=>{
  const c=candidates[key];
  if(!c)return '';
  const power=targetPower??powerRangesFor(version)[range]?.max;
  const goal=power?power+' '+tr('KM','PS'):tr('cel projektu','project target');
  const fuelName=profile.fuel==='ethanol'?'E'+profile.ethanolPercent:profile.fuel==='flex'?'Flex Fuel':profile.fuel.toUpperCase();
  const nominal=injectorNominalFlow(key,c);
  if(slot.id==='injectors'&&nominal!==null&&demand){
   return nominal>=demand.injectorCc?tr('Nominalna wydajność pokrywa szacowane zapotrzebowanie '+demand.injectorCc+' cc/min na cylinder dla '+goal+' na '+fuelName+'.','Nominal flow covers the estimated '+demand.injectorCc+' cc/min per cylinder for '+goal+' on '+fuelName+'.'):tr('Nominalna wydajność nie pokrywa zapotrzebowania projektu.','Nominal flow does not cover estimated build demand.');
  }
  if(slot.id==='turbo'){
   const priority=profile.priority==='response'||usage==='drift'&&profile.priority==='balanced'?tr('Priorytetem jest szybka reakcja i użyteczny moment.','Priority is response and usable torque.'):profile.priority==='power'?tr('Priorytetem jest przepływ przy wysokich obrotach.','Priority is high-rpm flow.'):tr('Szukamy kompromisu między reakcją, przepływem i obciążeniem cieplnym.','We seek a balance of response, flow and thermal load.');
   return tr('Wstępny dobór do celu '+goal+' i charakterystyki projektu. ','Preliminary selection for the '+goal+' target and intended use. ')+priority;
  }
  if(slot.id==='pump'&&demand){
   const flow=pumpNominalFlow(c);
   if(flow!==null)return tr('Szacowane zapotrzebowanie dla '+goal+' na '+fuelName+' to '+demand.pumpLph+' l/h z zapasem. '+(flow>=demand.pumpLph?'Nominalna wydajność pompy pokrywa ten cel.':'Nominalna wydajność jest za mała.'),'Estimated demand for '+goal+' on '+fuelName+' is '+demand.pumpLph+' l/h including reserve. '+(flow>=demand.pumpLph?'Nominal pump flow covers this target.':'Nominal flow is insufficient.'));
  }
  if(slot.id==='filter'){
   const diameter=airFilterDiameter(c.expectedName);
   if(diameter!==null&&inletMm!==null)return suggestedFilterDiameter(inletMm,[diameter])!==null?tr('Nominalna średnica przyłącza odpowiada wlotowi wybranej turbosprężarki.','Nominal connection diameter matches the selected turbo inlet.'):tr('Wariant wymaga odpowiedniej rury lub redukcji względem wlotu turbo.','This variant needs a suitable intake pipe or reducer.');
  }
  if(c.sku==='SEN-EBCMAC')return tr('Pozwala sterować ciśnieniem doładowania bezpośrednio z kompatybilnego ECU, bez osobnego kontrolera EBC.','Allows boost control directly from a compatible ECU, without a separate EBC controller.');
  const context:Record<string,[string,string]>={
   ecu:['Sterownik ma umożliwić strojenie i zabezpieczenia silnika turbo.','The ECU is intended to support turbo calibration and engine protection.'],
   rods:['Korbowody dobieramy do geometrii silnika i obciążenia momentem, nie tylko mocy.','Rods are selected for engine geometry and torque load, not power alone.'],
   pistons:['Dobór uwzględnia geometrię silnika, stopień sprężania i obciążenia cieplne.','Selection accounts for engine geometry, compression ratio and thermal loads.'],
   wastegate:['Kandydat do regulacji doładowania z uwzględnieniem wybranego układu kolektora.','Boost control candidate accounting for the selected manifold layout.'],
   bov:['Zawór ogranicza spiętrzenie ciśnienia po zamknięciu przepustnicy.','The valve helps relieve pressure when the throttle closes.'],
   'boost-control':['Element do regulacji doładowania w wybranym układzie turbo.','Boost regulation component for the selected turbo layout.'],
   intercooler:['Chłodzenie sprężonego powietrza pomaga ograniczyć temperaturę dolotu pod obciążeniem.','Charge cooling helps control intake temperature under load.'],
   clutch:['Sprzęgło dobieramy z uwzględnieniem przewidywanego momentu i skrzyni.','Clutch selection accounts for expected torque and gearbox.'],
   'oil-cooler':['Chłodzenie oleju pomaga utrzymać temperaturę przy długotrwałym obciążeniu.','Oil cooling helps control temperature under sustained load.'],
   wideband:['Pomiar lambda ułatwia strojenie i kontrolę mieszanki pod doładowaniem.','Lambda measurement supports calibration and mixture monitoring under boost.'],
   'map-sensor':['Czujnik pozwala ECU mierzyć ciśnienie w dolocie.','The sensor enables ECU intake pressure measurement.'],
   'egt-probe':['Pomiar temperatury spalin wspiera strojenie i ocenę obciążenia cieplnego.','Exhaust temperature measurement supports calibration and thermal-load assessment.']
  };
  return context[slot.id]?.[en?1:0]??(key===slot.candidate?tr('Wstępny wybór RPM dla tego układu przy '+goal+'.','Preliminary RPM selection for this system at '+goal+'.'):tr('Część do indywidualnego dopasowania w tym projekcie.','Part for individual fitment in this build.'));
 };
 const technicalFacts=(key:string,slot:typeof slots[number]):[string,string][]=>{
  const c=candidates[key];if(!c)return [];
  if(c.sku==='SEN-EBCMAC')return [[tr('Napięcie','Voltage'),'12 V'],[tr('Częstotliwość','Frequency'),'31 Hz'],[tr('Maks. ciśnienie','Max. pressure'),'8 bar'],[tr('W zestawie','Included'),tr('2 króćce + filtr','2 fittings + filter')]];
  const rows:[string,string][]=[];
  const add=(label:string,value:unknown,suffix='')=>{if(value!==null&&value!==undefined&&value!=='')rows.push([label,String(value)+suffix])};
  if(slot.id==='turbo'){const t=turboDataFor(key),spec=tuTurboSpec(key,candidates);add(tr('Klasa mocy','Power class'),t?.ratingLabel);add('A/R',t?.ar?.toFixed(2));add('Wastegate',spec?.wg==='internal'?'IWG':spec?.wg==='external'?'EWG':null);}
  else if(slot.id==='pistons'){const p=pistonDataFor(key);add(tr('Średnica','Bore'),p?.boreMm,' mm');add('CR',p?.compressionRatio,':1');add('CH',p?.compressionHeightMm,' mm');add(tr('Sworzeń','Pin'),p?.pinMm,' mm');add(tr('Objętość denka','Crown volume'),p?.crownVolumeCc,' cc');}
  else if(Object.hasOwn(engineDiscoveryPaths,slot.id)){const p=engineDataFor(key,slot.id);add('C-C',p?.lengthMm,' mm');add(tr('Sworzeń','Pin'),p?.pinMm,' mm');add(tr('Stopa','Big end'),p?.bigEndMm,' mm');add(tr('Profil','Beam'),p?.beam);add(tr('Rozmiar','Size'),p?.sizeLabel);add(tr('Średnica','Bore'),p?.boreMm,' mm');add(tr('Grubość','Thickness'),p?.thicknessMm,' mm');add(tr('Gwint','Thread'),p?.thread);add(tr('Rozrząd','Cam timing'),p?.camTiming);}
  else if(slot.id==='injectors')add(tr('Przepływ nominalny','Nominal flow'),injectorNominalFlow(key,c),' cc/min');
  else if(slot.id==='pump'){const flow=pumpNominalFlow(c);if(flow!==null)add(tr('Przepływ nominalny','Nominal flow'),flow,' l/h');}
  else if(slot.id==='filter')add(tr('Przyłącze','Connection'),airFilterDiameter(c.expectedName),' mm');
  else if(slot.id==='intercooler')add(tr('Wymiary','Dimensions'),intercoolerDimensions(c.expectedName)?.join(' × '),' mm');
  else if(c.variant){add(tr('Średnica','Diameter'),c.variant.diameterMm,' mm');add(tr('Długość','Length'),c.variant.lengthMm,' mm');add(tr('Kąt','Angle'),c.variant.angleDeg,'°');}
  else if(c.anSize)add(tr('Rozmiar','Size'),'AN'+c.anSize);
  // Preserve the supplier note as the original evidence; omit chips already stated there.
  const normalize=(v:string)=>v.toLowerCase().replace(/\s+/g,'').replace(/,/g,'.');
  const note=normalize(c.note[en?1:0]??'');
  return rows.filter(([,v])=>!note.includes(normalize(v)));
 };
 const renderSlot=(slot:typeof slots[number])=>{const options=partOptions(slot);const picked=selectedPart(slot,selection);const candidate=picked?candidates[picked]:null;const own=selection[slot.id]==='own';const isOpen=expanded.includes(slot.id);const liveOptions=options.filter(k=>quotesByCandidate.has(k));const brands=[...new Set(liveOptions.flatMap(k=>{const b=brandFor(k);return b?[b]:[]}))].sort();const brandFilter=brands.includes(brandFilters[slot.id])?brandFilters[slot.id]:'';const variantOptions=liveOptions.flatMap(k=>{const c=candidates[k],q=quotesByCandidate.get(k);return c.variant&&q?[{key:k,candidate:c,quote:q}]:[]});const useVariants=variantOptions.length>0&&variantOptions.length===liveOptions.length&&new Set(variantOptions.map(v=>v.candidate.variant!.family)).size===1;const optionQuery=(optionQueries[slot.id]??'').trim().toLocaleLowerCase();const matchingOptions=liveOptions.filter(k=>(!brandFilter||brandFor(k)===brandFilter)&&(!optionQuery||[candidates[k].expectedName,candidates[k].sku,brandFor(k)??''].join(' ').toLocaleLowerCase().includes(optionQuery)));const sizeOf=(k:string)=>intercoolerDimensions(candidates[k].expectedName)?.join('×')??'unknown';const sizes=slot.id==='intercooler'?intercoolerDimensionOptions(matchingOptions.map(k=>candidates[k].expectedName)):[];const hasUnknownSize=slot.id==='intercooler'&&matchingOptions.some(k=>sizeOf(k)==='unknown');const activeSize=slot.id==='intercooler'&&(sizes.includes(intercoolerSize)||intercoolerSize==='unknown'&&hasUnknownSize)?intercoolerSize:'';const filterSizes=slot.id==='filter'?[...new Set(matchingOptions.flatMap(k=>{const n=airFilterDiameter(candidates[k].expectedName);return n===null?[]:[n]}))].sort((a,b)=>a-b):[];const suggestedDiameter=suggestedFilterDiameter(inletMm,filterSizes);const activeDiameter=slot.id==='filter'?(filterDiameter==='auto'?(suggestedDiameter?.toString()??''):(filterDiameter==='unknown'||filterSizes.some(n=>String(n)===filterDiameter))?filterDiameter:''):'';const turboArOptions=slot.id==='turbo'?[...new Set(matchingOptions.flatMap(k=>{const ar=turboDataFor(k)?.ar;return ar==null?[]:[ar]}))].sort((a,b)=>a-b):[];const pistonBores=slot.id==='pistons'?[...new Set(matchingOptions.flatMap(k=>{const p=pistonDataFor(k);return p?.boreMm==null?[]:[p.boreMm]}))].sort((a,b)=>a-b):[];const pistonCrs=slot.id==='pistons'?[...new Set(matchingOptions.flatMap(k=>{const p=pistonDataFor(k);return p?.compressionRatio==null?[]:[p.compressionRatio]}))].sort((a,b)=>a-b):[];const engineFilterValue=(k:string)=>{const p=engineDataFor(k,slot.id);return p?.kind==='rod'?p.lengthMm!=null?String(p.lengthMm)+' mm':'unknown':p?.kind.endsWith('-bearing')?p.sizeLabel??'unknown':p?.kind==='head-gasket'?p.boreMm!=null?String(p.boreMm)+' mm':'unknown':p?.kind.endsWith('-fastener')?p.thread??'unknown':p?.kind==='camshaft'?p.camTiming??'unknown':'unknown'};const engineOptions=Object.hasOwn(engineDiscoveryPaths,slot.id)?[...new Set(matchingOptions.map(engineFilterValue))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})):[];const sorted=matchingOptions.filter(k=>(!Object.hasOwn(engineDiscoveryPaths,slot.id)||!engineFilters[slot.id]||engineFilterValue(k)===engineFilters[slot.id])&&(slot.id!=='pistons'||(!pistonBoreFilter||String(pistonDataFor(k)?.boreMm??'unknown')===pistonBoreFilter)&&(!pistonCrFilter||String(pistonDataFor(k)?.compressionRatio??'unknown')===pistonCrFilter))&&(slot.id!=='turbo'||(!turboArFilter||String(turboDataFor(k)?.ar??'unknown')===turboArFilter)&&(!turboFlangeFilter||String(turboDataFor(k)?.flange??'unknown')===turboFlangeFilter)&&(!turboWgFilter||String(turboDataFor(k)?.wg??'unknown')===turboWgFilter))&&(!activeSize||sizeOf(k)===activeSize)&&(!activeDiameter||(airFilterDiameter(candidates[k].expectedName)?.toString()??'unknown')===activeDiameter)).sort((a,b)=>{const x=quotesByCandidate.get(a),y=quotesByCandidate.get(b);const valid=(q:FmicQuote|undefined)=>!!q?.available&&Number.isFinite(q.unitPrice)&&q.unitPrice>0;return !valid(x)?!valid(y)?0:1:!valid(y)?-1:(slot.id==='turbo'?rankTurbo(a,b):slot.id==='pistons'?Number(pistonDataFor(b)?.application==='exact')-Number(pistonDataFor(a)?.application==='exact'):Object.hasOwn(engineDiscoveryPaths,slot.id)?Number(engineDataFor(b,slot.id)?.application==='exact')-Number(engineDataFor(a,slot.id)?.application==='exact'):0)||x!.unitPrice*(slot.id==='injectors'?qtyFor(slot.id,a):1)-y!.unitPrice*(slot.id==='injectors'?qtyFor(slot.id,b):1)});const q=picked?quotesByCandidate.get(picked):undefined;const materialUnit=candidate?.materialUnitMm;const singleInjector=slot.id==='injectors'&&candidate?.injectorPackSize===1;const completeKit=!!picked&&completeEngineUnit(picked,slot.id);const needsQty=!completeKit&&(!!materialUnit||!!candidate?.quantityRequired||singleInjector||slot.id==='pistons'&&!!picked&&pistonNeedsQty(picked)||!!picked&&engineNeedsQty(picked,slot.id));const qty=picked?qtyFor(slot.id,picked):0;const buyable=!!q&&q.available&&Number.isFinite(q.unitPrice)&&q.unitPrice>0;const blocked=conflicts.some(i=>i.slots.includes(slot.id));const cardState=slotState(slot);const engineLookup=Object.hasOwn(engineDiscoveryPaths,slot.id)&&!(slot.id==='rods'&&['stock','m50b25nv'].includes(profile.rods));const canLookup=slot.id==='turbo'||slot.id==='pistons'&&profile.internals!=='stock'||engineLookup||Object.hasOwn(extraDiscoveryPaths,slot.id)&&(slot.id!=='wastegate'||tuTurboSpec(selectedTurbo,candidates)?.wg==='external');const lookup=slot.id==='turbo'?turboSearch.status:slot.id==='pistons'?pistonSearch.status:engineLookup?engineSearch.status:extraLookup[slot.id];const noCatalogueMatch=!own&&!liveOptions.length&&!pricesPending&&!quoteError&&slot.id!=='manifold'&&(!canLookup||lookup==='ready');const refs=noCatalogueMatch?oemReferences(version,slot.id,profile.internals):[];const requested=quoteRequested(slot);const showMs43=slot.id==='ecu'&&ms43Available&&!own;const chosenMs43=showMs43&&ms43Selected;const genericNote=slot.planNote?.[0]==='Dobór po pomiarach.'||slot.planNote?.[0]==='Do indywidualnego doboru — brak potwierdzonego powiązania z katalogiem.';return <article key={slot.id} data-build-slot={slot.id} className={"rpm-build-task rpm-build-parts-group is-status-"+cardState+(cardState==='pending'?" is-unassigned":"")+(cardState==='conflict'?" has-conflict":"")+(requested?" is-quote-requested":"")}><div className="rpm-parts-slot-head" tabIndex={-1}><h3>{slot.label[en?1:0]}</h3><span className={'rpm-slot-status '+cardState}>{cardState==='matched'?<CheckCircle2 size={16}/>:cardState==='conflict'?<AlertTriangle size={16}/>:cardState==='pending'?<Package size={15}/>:cardState==='optional'?<Wrench size={15}/>:null}{cardState==='conflict'?tr('Konflikt','Conflict'):cardState==='owned'?tr('Pominięta','Excluded'):cardState==='matched'?tr('Wybrano','Selected'):requested?tr('Dodano do wyceny','Requested for quote'):cardState==='optional'?tr('Opcjonalne','Optional'):candidate&&!q&&pricesPending?tr('Sprawdzamy cenę','Checking price'):slot.id==='manifold'&&manifoldSpec?tr('Skonfiguruj','Configure'):buyable&&needsQty&&!qty?tr('Ustal ilość','Set quantity'):q&&!buyable?tr('Niedostępna','Unavailable'):slot.fitmentReference?tr('Dopasowano · do wyceny','Matched · quote required'):noCatalogueMatch?tr('Do wyceny','Quote required'):tr('Do doboru','Needs selection')}</span>{!own&&(!noCatalogueMatch&&(liveOptions.length>0||canLookup)||showMs43)&&<button type="button" className="outline rpm-parts-edit" disabled={!!busy} aria-expanded={isOpen} onClick={()=>{setExpanded(isOpen?[]:[slot.id]);if(!isOpen&&canLookup){if(slot.id==='turbo'){if(turboSearch.status==='error')setTurboRetry(n=>n+1)}else if(slot.id==='pistons'){if(pistonSearch.status==='error')setPistonRetry(n=>n+1)}else if(engineLookup){if(engineSearch.status==='error')setEngineRetry(n=>n+1)}else void lookUpParts(slot.id)}}}>{isOpen?tr('Zamknij','Close'):liveOptions.length||showMs43?(picked||chosenMs43?tr('Zmień produkt','Change product'):showMs43?tr('Wybierz rozwiązanie','Select solution'):tr('Wybierz część','Select part')):tr('Szukaj w katalogu','Find in catalogue')}{!isOpen&&liveOptions.length>1?' ('+liveOptions.length+')':''}</button>}{!own&&!chosenMs43&&!slot.autoQuote&&(noCatalogueMatch||requested)&&['pending','optional'].includes(cardState)&&<button type="button" className={'outline rpm-build-quote-request'+(requested?' is-requested':'')} aria-pressed={requested} disabled={!!busy} onClick={()=>toggleQuoteRequest(slot.id)}>{requested?<><CheckCircle2 size={15}/>{tr('Usuń z wyceny','Remove from quote')}</>:tr('Dodaj do wyceny','Add to quote')}</button>}{!own&&<button type="button" className="outline rpm-build-exclude" disabled={!!busy} onClick={()=>choose(slot.id,'own')}>{tr('Pomiń','Skip')}</button>}{own&&<button type="button" className="outline rpm-build-exclude" disabled={!!busy} onClick={()=>choose(slot.id,'default')}>{tr('Przywróć','Restore')}</button>}</div>{slot.id==='manifold'&&manifoldSpec&&!own?<div className="rpm-tu-manifold rpm-lab-manifold"><div className="rpm-lab-manifold-hero"><div className="rpm-manifold-photo"><ProductImage src={manifoldProduct?.images?.[0]} alt={manifoldProduct?.name??tr("Kolektor turbo","Turbo manifold")}/></div><div><span className="rpm-lab-kicker">RPM CUSTOM / FABRICATION</span><h4>{tr('Kolektor turbo','Turbo manifold')}</h4><strong>{manifoldSpec.flangeLabel} · {manifoldSpec.wg==='internal'?'IWG / 0× WG':'EWG / 1× WG45'}</strong></div></div>{configuredManifold&&manifoldProduct?<><b>{money(manifoldPrice)} · {manifoldReady?tr('Skonfigurowany kolektor','Configured manifold'):tr('Wstępna wycena','Provisional estimate')}</b><p className="rpm-product-rationale"><b>{tr('Dlaczego ten kolektor?','Why this manifold?')}</b>{tr('Konfigurujemy kolektor pod wybrany silnik i turbo z flanszą '+manifoldSpec.flangeLabel+'. '+(manifoldSpec.wg==='internal'?'IWG nie wymaga zewnętrznego wastegate.':'Układ EWG wymaga dobrania zewnętrznego wastegate.')+' Potwierdź nadwozie, mocowania i opcje.','We configure the manifold for the chosen engine and turbo with '+manifoldSpec.flangeLabel+' flange. '+(manifoldSpec.wg==='internal'?'IWG does not require an external wastegate.':'EWG requires a suitably sized external wastegate.')+' Confirm chassis, mounts and options.')}</p>{manifoldReady&&<div className="rpm-manifold-config-summary">{configuredManifold.customGroups.filter(g=>configuredManifold.chosenOptions[g.id]).map(g=><span key={g.id}>{g.name}: {g.options.find(o=>o.id===configuredManifold.chosenOptions[g.id])?.label}</span>)}</div>}{manifoldRecheck[tier]&&<p className="rpm-manifold-recheck-note" role="status"><AlertTriangle size={15}/>{tr('Zmieniono turbo – wymagana ponowna konfiguracja kolektora.','Turbo changed – manifold must be configured again.')}</p>}<div className="rpm-manifold-actions"><button type="button" className="outline" aria-expanded={manifoldEditing} disabled={!!busy} onClick={()=>setManifoldEditing(v=>!v)}>{manifoldEditing?tr('Zamknij konfigurator','Close configurator'):manifoldReady?tr('Edytuj kolektor','Edit manifold'):tr('Skonfiguruj kolektor','Configure manifold')}</button>{manifoldReady&&<button type="button" className="primary rpm-build-add" disabled={!!busy||blocked} onClick={()=>void addManifold()}><ShoppingCart size={16}/>{busy===manifoldProduct.sku?tr('Sprawdzanie…','Checking…'):tr('Do koszyka','Add to cart')}</button>}</div>{manifoldEditing&&<div className="rpm-manifold-inline"><div className="rpm-manifold-fields"><section className="rpm-manifold-auto-summary"><div className="rpm-manifold-auto-heading"><LockKeyhole size={15} aria-hidden="true"/><strong>{tr('Parametry wynikające z projektu','Project-derived specifications')}</strong></div><p>{tr('Ustalane na podstawie silnika i wybranej turbosprężarki. Nie są edytowalne tutaj.','Derived from the engine and selected turbocharger. Not editable here.')}</p><dl>{configuredManifold.customGroups.filter(g=>['rpm-engine','rpm-flange','rpm-wg-diameter'].includes(g.id)).map(g=>{const option=g.options.find(o=>o.id===configuredManifold.chosenOptions[g.id]);return <div key={g.id}><dt>{g.name}</dt><dd>{option?.label??tr('Do potwierdzenia','To confirm')}{option?.price?<small> +{money(option.price)}</small>:null}</dd></div>})}</dl></section><h4 className="rpm-manifold-editable-heading">{tr('Wybierz wyposażenie','Choose your configuration')}</h4><small>{tr('Każda opcja jest obowiązkowa, również wybór bez wyposażenia dodatkowego.','Every option requires a choice, including no additional equipment.')}</small>{configuredManifold.customGroups.filter(g=>!['rpm-engine','rpm-flange','rpm-wg-diameter'].includes(g.id)).map(g=><fieldset key={g.id} className="rpm-lab-manifold-field"><legend>{g.name}{g.required?' *':''}</legend><div className="rpm-lab-manifold-options">{g.options.map(o=><button type="button" key={o.id} className={configuredManifold.chosenOptions[g.id]===o.id?'selected':''} aria-pressed={configuredManifold.chosenOptions[g.id]===o.id} disabled={!!busy} onClick={()=>setManifoldChoice(g.id,o.id)}><span>{o.label}</span>{o.price?<b>+{money(o.price)}</b>:null}</button>)}</div></fieldset>)}</div><p>{tr('Cena jest aktualizowana w kosztorysie projektu. Zmiany nie modyfikują produktów już w koszyku.','Price updates in the project estimate. Changes do not modify items already in the cart.')}</p>{!manifoldOptionsComplete&&<p role="status">{tr('Uzupełnij wszystkie wymagane opcje, aby zapisać kolektor.','Complete all required options to save the manifold.')}</p>}<button type="button" className="primary" disabled={!manifoldOptionsComplete||!!busy} onClick={()=>{setManifoldRecheck(old=>({...old,[tier]:false}));setManifoldEditing(false)}}><CheckCircle2 size={16}/>{tr('Zapisz w projekcie','Save to project')}</button></div>}{cartStatus===manifoldProduct.sku&&<p role="status">{tr('Dodano do koszyka. Możesz kontynuować konfigurację.','Added to cart. You can continue configuring.')}</p>}{cartError===manifoldProduct.sku&&<p role="alert">{tr('Nie dodano. Sprawdź aktualną cenę i konfigurację.','Not added. Check current price and configuration.')}</p>}</>:<p>{tr('Cena kolektora do potwierdzenia','Manifold price to confirm')}</p>}</div>:candidate&&q?<div className="rpm-build-candidate rpm-build-clean-card"><div className="rpm-build-photo">{slot.id==="manifold"||slot.id==="intake-manifold"?<ProductImage src={q.image} alt={q.name}/>:q.image?<img src={q.image} alt={q.name} loading="lazy"/>:<Package size={30} aria-hidden="true"/>}</div><div className="rpm-build-product-info"><small>{picked&&brandFor(picked)} · SKU: {q.sku}</small><a className="rpm-build-product-name rpm-build-product-link" href={productPath(q.name,q.sku)}>{q.name}</a><span className="rpm-build-evidence">{picked===slot.candidate?tr('Rekomendacja RPM Custom','RPM Custom recommendation'):picked&&ownByKey.has(picked)?tr('Rekomendacja RPM Custom','RPM Custom recommendation'):candidate.verification?tr('Dane producenta','Manufacturer data'):tr('Dobór do potwierdzenia','Fitment to confirm')}</span>{picked&&(picked===slot.candidate||ownByKey.has(picked))&&<p className="rpm-product-rationale"><b>{tr('Dlaczego ten produkt?','Why this product?')}</b>{rationaleFor(slot,picked)}</p>}{slot.autoQuote&&<p className="rpm-manifold-recheck-note">{tr('Wstępny dobór RPM – poza sumą do potwierdzenia wymiarów i ilości.','Preliminary RPM selection – excluded from total until dimensions and quantity are confirmed.')}</p>}<details className="rpm-build-product-details"><summary>{tr('Parametry i zgodność','Specifications & fitment')}</summary>{picked&&technicalFacts(picked,slot).length>0&&<dl className="rpm-build-tech-facts">{technicalFacts(picked,slot).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}{candidate.sku==='SEN-EBCMAC'?<><p className="rpm-build-tech-source">{tr('Źródło parametrów: katalog FMIC.','Specifications source: FMIC catalogue.')}</p><p>{tr('Do sprawdzenia: obciążalność wyjścia ECU, schemat IWG/EWG i kalibracja.','Verify ECU output rating, IWG/EWG routing and calibration.')}</p></>:<p>{candidate.note[en?1:0]}</p>}<p>{slot.conditional?tr('Zależnie od konfiguracji','Depends on build'):tr('Podstawowy element','Core component')} · {slot.qty===null?tr('Ilość do ustalenia','Quantity to confirm'):slot.qty+' '+tr('szt. / kpl.','pc / set')}</p>{picked&&ownByKey.has(picked)&&<p>{tr('Maksymalny cel projektowy RPM','RPM maximum project target')}: {ownByKey.get(picked)?.motolab?.maxPowerPs} {tr('KM','PS')} · {tr('Nie jest gwarancją trwałości.','Not a durability guarantee.')}</p>}{candidate.verification&&<div className="rpm-build-verification"><a href={candidate.verification.url} target="_blank" rel="noopener noreferrer"><CheckCircle2 size={15}/> {tr('Zweryfikowano wskazane dane producenta','Specified manufacturer data verified')}</a><small>{candidate.verification.scope[en?1:0]} · {candidate.verification.checkedOn}</small></div>}<div className="rpm-build-candidate-links"><a href={productPath(q.name,q.sku)}>{tr('Zobacz produkt','View product')} <ArrowRight size={15}/></a>{candidate.source&&<a href={candidate.source} target="_blank" rel="noopener noreferrer">{tr('Dane producenta','Manufacturer data')} <ExternalLink size={14}/></a>}</div></details></div><div className="rpm-build-product-action"><strong className="rpm-build-product-price">{buyable?money(q.unitPrice):tr('Do wyceny','To confirm')}</strong><small>{completeKit?tr('1 komplet · cena za komplet','1 set · price per set'):slot.id==='injectors'?(candidate.injectorPackSize===1?tr('Cena za sztukę','Unit price'):tr('Cena za komplet','Set price')):materialUnit?tr('Cena za odcinek ','Price per section ')+(materialUnit/10)+' cm':tr('Cena za szt. / kpl.','Price per item / set')}</small>{needsQty&&picked&&<label className="rpm-build-material-qty">{materialUnit?tr('Liczba odcinków','Number of sections'):(slot.id==='pistons'||engineLookup)?tr('Liczba jednostek sprzedaży po potwierdzeniu zawartości opakowania','Sales units after confirming pack contents'):tr('Liczba sztuk','Quantity')}<input type="number" min={singleInjector?6:1} max={50} step={1} disabled={!!busy} value={materialQty[materialKey(slot.id,picked)]??(singleInjector?'6':'')} onChange={e=>{const value=e.target.value;setMaterialQty(old=>({...old,[materialKey(slot.id,picked)]:value}));setCartStatus('');setCartError('')}}/>{qty>0?<small>{materialUnit?qty*materialUnit/1000+' m · ':qty+' '+tr('szt.','pcs')+' · '}{money(q.unitPrice*qty)}</small>:<small>{(slot.id==='pistons'||engineLookup)?tr('Potwierdź zawartość opakowania przed ustaleniem ilości.','Confirm pack contents before setting quantity.'):tr('Podaj ilość po pomiarze','Enter quantity after measurement')}</small>}</label>}<button type="button" className="primary rpm-build-add" disabled={slot.autoQuote||!buyable||!qty||blocked||!!busy} onClick={()=>void add(slot,q,qty)}><ShoppingCart size={16}/>{slot.autoQuote?tr('Do potwierdzenia','Confirmation required'):blocked?tr('Rozwiąż konflikt','Resolve conflict'):busy===q.sku?tr('Sprawdzanie…','Checking…'):tr('Do koszyka','Add to cart')}</button>{cartStatus===q.sku&&<p role="status">{tr('Dodano.','Added.')} <a href="/koszyk">{tr('Koszyk','Cart')}</a></p>}{cartQuoteNotice?.sku===q.sku&&<p role="status">{cartQuoteNotice.text}</p>}{cartError===q.sku&&<p role="alert">{tr('Nie dodano. Sprawdź cenę i dostępność.','Not added. Check price and availability.')}</p>}</div></div>:chosenMs43?<div className="rpm-build-missing-match rpm-ms43-option"><strong>{ms43Title}</strong><p>{ms43Note}</p><details className="rpm-build-product-details"><summary>{tr('Parametry i zgodność','Specifications & fitment')}</summary><p>{ms43Safety}</p><a href="https://www.ms4x.net/index.php?title=MS43X_Custom_Firmware" target="_blank" rel="noopener noreferrer">MS4X Wiki <ExternalLink size={12}/></a></details><small className="rpm-quote-price-note">{tr('Do indywidualnej wyceny – bez ceny w kosztorysie.','Individual quotation required – excluded from priced subtotal.')}</small></div>:noCatalogueMatch&&(!slot.planNote||genericNote)?null:<p className="rpm-parts-unassigned">{own?tr('Pominięta w zakupach — nadal uwzględnij wymagania techniczne projektu.','Excluded from purchase subtotal — technical requirements for the build still apply.'):candidate&&pricesPending?candidate.expectedName:slot.planNote?slot.planNote[en?1:0]:tr('Do indywidualnego doboru — brak potwierdzonego powiązania z katalogiem.','Individual selection required — no confirmed catalogue match.')}</p>}{!own&&slot.id==='turbo'&&tier==='premium'&&(powerRangesFor(version)[range]?.max??0)<=400&&(powerRangesFor(version)[range]?.max??0)>=300&&<section className="rpm-premium-turbo-references" aria-label={tr('Alternatywy Premium do wyceny','Premium alternatives for quotation')}><div><h4>{tr('Alternatywy Premium · na zapytanie','Premium alternatives · on request')}</h4><small>{tr('Poza aktualnym katalogiem RPM. Nie zmieniają wybranej turbiny ani kosztorysu. Dobór mapy, flanszy i osprzętu wymaga potwierdzenia.','Outside the current RPM catalogue. These do not change the selected turbo or estimate. Confirm compressor map, flange and accessories.')}</small></div>{[{name:'Garrett G25-550',pn:'877895-5003S',spec:'A/R 0.72 · V-Band / V-Band · IWG',power:'300–550 HP',url:'https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/g-series-g25-550/'},{name:'Garrett G25-550 EWG',pn:'858161-5002S + 740902-0069',spec:'A/R 0.72 · V-Band / V-Band · EWG',power:'300–550 HP',url:'https://www.garrettmotion.com/racing-and-performance/performance-catalog/turbo/g-series-g25-550/'},{name:'BorgWarner EFR 6758-F(v)',pn:'11589880035',spec:'A/R 0.85 · V-Band · IWG',power:'250–500 HP',url:'https://www.borgwarner.com/docs/default-source/iam/boosting-technologies/efr-6758-f.pdf'}].map(t=><div className="rpm-premium-turbo-ref" key={t.pn}><div><strong>{t.name}</strong><small>PN: {t.pn}</small><small>{t.spec} · {t.power}</small></div><a href={t.url} target="_blank" rel="noopener noreferrer">{tr('Specyfikacja','Specifications')} <ExternalLink size={13}/></a></div>)}</section>}{!own&&slot.id==='charge-clamps'&&(()=>{const coupler=slots.find(s=>s.id==='charge-couplers');const key=coupler?selectedPart(coupler,selection):undefined;const hint=chargeClampSuggestion(key);if(!hint||!key)return null;const n=qtyFor('charge-couplers',key)*2;const quote=quotesByCandidate.get(hint.key);return <div className="rpm-picker-unresolved"><Wrench size={17}/><div><strong>{tr('Podpowiedź do wybranego silikonu','Suggested for selected coupler')}: SGB {hint.range} mm</strong><p>{tr('Silikon','Coupler')} Ø{hint.inner} mm · {n>0?n+' '+tr('szt. (2 na łącznik)','pcs (2 per coupler)'):tr('Ustal ilość silikonów','Set coupler quantity first')}. {tr('Potwierdź średnicę po montażu.','Confirm installed diameter.')}</p>{n>50&&<p>{tr('Ponad 50 szt. – indywidualna wycena.','Over 50 pcs – individual quote.')}</p>}<button type="button" className="outline" disabled={!!busy||!quote?.available||!Number.isFinite(quote?.unitPrice??NaN)||(quote?.unitPrice??0)<=0||n<1||n>50} onClick={()=>{choose(slot.id,hint.key);setMaterialQty(old=>({...old,[materialKey(slot.id,hint.key)]:String(n)}))}}>{tr('Zastosuj podpowiedź','Apply suggestion')}{n>0?' · '+n+' '+tr('szt.','pcs'):''}</button></div></div>})()}{!own&&slot.id==='injectors'&&demand&&<p className="rpm-filter-inlet-hint">{tr('Minimalny nominalny przepływ na wtryskiwacz: ','Minimum nominal flow per injector: ')}<strong>{demand.injectorCc} cm³/min</strong> · {tr('wg celu mocy, paliwa i 80% duty cycle.','Based on target power, fuel and 80% duty cycle.')}</p>}{!own&&canLookup&&(isOpen||slot.id==='turbo'||slot.id==='pistons'||engineLookup)&&lookup==='loading'&&<p role="status">{tr('Szukamy dostępnych produktów w katalogu…','Searching available catalogue products…')}</p>}{!own&&canLookup&&(isOpen||slot.id==='turbo'||slot.id==='pistons'||engineLookup)&&lookup==='error'&&<button type="button" className="outline" onClick={()=>{if(slot.id==='turbo')setTurboRetry(n=>n+1);else if(slot.id==='pistons')setPistonRetry(n=>n+1);else if(engineLookup)setEngineRetry(n=>n+1);else void lookUpParts(slot.id)}}>{tr('Nie udało się pobrać produktów. Spróbuj ponownie','Could not load products. Retry')}</button>}{!own&&!noCatalogueMatch&&engineLookup&&engineSearch.version===version&&engineSearch.status==='ready'&&<small>{tr('Katalog: '+engineSearch.items.filter(p=>p.slot===slot.id).length+' kandydatów · dopasowanie do pomiarów.','Catalogue: '+engineSearch.items.filter(p=>p.slot===slot.id).length+' candidates · measurements required.')}</small>}{!own&&slot.id==='pistons'&&profile.internals!=='stock'&&pistonSearch.version===version&&pistonSearch.status==='ready'&&<small>{tr('Przeszukano '+pistonSearch.scanned+' dostępnych SKU · '+pistonSearch.items.length+' kandydatów dla silnika.','Scanned '+pistonSearch.scanned+' available SKUs · '+pistonSearch.items.length+' engine candidates.')}</small>}{!own&&slot.id==='turbo'&&turboSearch.status==='ready'&&<small>{tr('Przeszukano '+turboSearch.scanned+' dostępnych SKU · '+turboSearch.items.length+' wariantów w klasie mocy.','Scanned '+turboSearch.scanned+' available SKUs · '+turboSearch.items.length+' variants in the power class.')}</small>}{noCatalogueMatch&&!chosenMs43&&<div className="rpm-build-missing-match"><div className="rpm-build-missing-head"><Wrench size={17} aria-hidden="true"/><div><strong>{slot.id==='turbo-support'?tr('Element wykonywany indywidualnie','Custom fabrication'):tr('Brak dopasowania w naszym katalogu','No match in our catalogue')}</strong><small>{tr('Możemy dobrać i wycenić tę część indywidualnie.','We can source and quote this component individually.')}</small></div></div>{refs.length>0&&<details className="rpm-build-oem-reference"><summary>{tr('Numery OEM','OEM part numbers')} <span>({refs.length})</span></summary><p>{tr('Części seryjne – potwierdź zgodność po VIN i pomiarach.','Stock parts – confirm fitment by VIN and measurements.')}</p><div className="rpm-oem-table"><div className="rpm-oem-table-head"><span>{tr('Numer OEM','OEM number')}</span><span>{tr('Wariant','Variant')}</span><span>{tr('Źródło','Source')}</span></div>{refs.map(ref=><div className="rpm-oem-table-row" key={ref.number}><code>{ref.number}</code><span>{localizedOemVariant(ref.variant,en)}</span><a href={ref.source} target="_blank" rel="noopener noreferrer" aria-label={'RealOEM '+ref.number}>RealOEM <ExternalLink size={12}/></a></div>)}</div></details>}</div>}{slot.fitmentReference&&!own&&<div className="rpm-build-verification"><a href={slot.fitmentReference.url} target="_blank" rel="noopener noreferrer"><CheckCircle2 size={15}/>{tr('Dopasowanie obudowy według producenta','Manufacturer-listed housing fitment')} <ExternalLink size={14}/></a><small>{tr('SKU turbo','Turbo SKU')}: {slot.fitmentReference.turboSku} · {slot.fitmentReference.checkedOn} · {tr('Koc do indywidualnej wyceny','Blanket requires individual quote')}</small></div>}{showMs43&&isOpen&&<div className="rpm-ms43-option rpm-build-missing-match"><div><strong>{ms43Title}</strong><small>{tr('Alternatywa dla standalone · indywidualna wycena','Standalone alternative · individual quote')}</small></div><p>{ms43Note}</p><a href="https://www.ms4x.net/index.php?title=MS43X_Custom_Firmware" target="_blank" rel="noopener noreferrer">MS4X Wiki <ExternalLink size={12}/></a><button type="button" className={chosenMs43?'primary':'outline'} disabled={!!busy||chosenMs43} onClick={()=>choose(slot.id,'ms43-map')}>{chosenMs43?tr('Wybrano do wyceny','Selected for quote'):tr('Wybierz MS43 + MAP','Select MS43 + MAP')}</button></div>}{!own&&isOpen&&liveOptions.length>0&&<div className="rpm-parts-options rpm-parts-picker"><div className="rpm-picker-heading"><div><span className="rpm-picker-kicker">RPM CUSTOM / PARTS LAB</span><h4>{tr('Wybierz swoją część','Choose your part')}</h4></div><small>{liveOptions.length} {tr('produktów','products')} · {brands.length} {tr('marek','brands')}</small></div>{slot.id==='turbo'&&turboSearch.status==='ready'&&<p className="rpm-picker-guidance">{tr('Sprawdzono '+turboSearch.scanned+' dostępnych SKU. '+turboSearch.items.length+' wariantów spełnia wstępne kryterium nominalnej klasy mocy. Brak danych nie oznacza potwierdzenia zgodności.','Scanned '+turboSearch.scanned+' available SKUs. '+turboSearch.items.length+' variants meet preliminary nominal power-class screening. Missing data does not establish fitment.')}</p>}<p className="rpm-picker-guidance">{tr('Nasza rekomendacja to punkt wyjścia. Możesz wybrać dowolną dostępną alternatywę z tej listy.','Our recommendation is a starting point. Choose any available alternative on this list.')}</p>{!useVariants&&<label className="rpm-picker-search">{tr('Szukaj w propozycjach','Search candidates')}<input type="search" value={optionQueries[slot.id]??''} onChange={e=>{setOptionQueries(old=>({...old,[slot.id]:e.target.value}))}} placeholder={tr('Nazwa, producent lub SKU','Name, brand or SKU')}/></label>}<div className="rpm-picker-filters">{!useVariants&&brands.length>1&&<label>{tr('Producent','Brand')}<select value={brandFilter} onChange={e=>{setBrandFilters(old=>({...old,[slot.id]:e.target.value}))}}><option value="">{tr('Wszystkie marki','All brands')}</option>{brands.map(b=><option key={b} value={b}>{b}</option>)}</select></label>}{engineOptions.some(v=>v!=='unknown')&&<label>{slot.id==='rods'?tr('Długość C-C','C-C length'):slot.id==='gasket'?tr('Średnica otworu','Gasket bore'):tr('Parametr katalogowy','Catalogue parameter')}<select value={engineFilters[slot.id]??''} onChange={e=>setEngineFilters(old=>({...old,[slot.id]:e.target.value}))}><option value="">{tr('Wszystkie','All')}</option>{engineOptions.map(v=><option key={v} value={v}>{v==='unknown'?tr('Do potwierdzenia','To confirm'):v}</option>)}</select></label>}{slot.id==='pistons'&&<><label>{tr('Średnica cylindra','Bore')}<select value={pistonBoreFilter} onChange={e=>setPistonBoreFilter(e.target.value)}><option value="">{tr('Wszystkie','All')}</option>{pistonBores.map(v=><option key={v} value={String(v)}>{v} mm</option>)}<option value="unknown">{tr('Do potwierdzenia','To confirm')}</option></select></label><label>CR<select value={pistonCrFilter} onChange={e=>setPistonCrFilter(e.target.value)}><option value="">{tr('Wszystkie','All')}</option>{pistonCrs.map(v=><option key={v} value={String(v)}>{v}:1</option>)}<option value="unknown">{tr('Do potwierdzenia','To confirm')}</option></select></label></>}{slot.id==='turbo'&&<><label>A/R<select value={turboArFilter} onChange={e=>setTurboArFilter(e.target.value)}><option value="">{tr('Wszystkie','All')}</option>{turboArOptions.map(ar=><option key={ar} value={String(ar)}>{ar.toFixed(2)}</option>)}<option value="unknown">{tr('Do potwierdzenia','To confirm')}</option></select></label><label>{tr('Flansza','Flange')}<select value={turboFlangeFilter} onChange={e=>setTurboFlangeFilter(e.target.value)}><option value="">{tr('Wszystkie','All')}</option><option value="vband-single">V-Band</option><option value="t3-single">T3</option><option value="t25-single">T25</option><option value="t3-twin">T3 Twin Scroll</option><option value="t4-single">T4 Single Scroll</option><option value="t4-twin">T4 Twin Scroll</option><option value="unknown">{tr('Do potwierdzenia','To confirm')}</option></select></label><label>Wastegate<select value={turboWgFilter} onChange={e=>setTurboWgFilter(e.target.value)}><option value="">{tr('Wszystkie','All')}</option><option value="internal">IWG</option><option value="external">EWG</option><option value="unknown">{tr('Do potwierdzenia','To confirm')}</option></select></label></>}{slot.id==='filter'&&inletMm!==null&&<p className="rpm-filter-inlet-hint">{tr('Wlot sprężarki: ','Compressor inlet: ')}{inletMm} mm. {tr('Sugerowany rozmiar nominalny dla montażu bezpośredniego. Potwierdź średnicę zewnętrzną króćca i przepływ; przy rurze dolotowej dobierz filtr do rury.','Suggested nominal direct-fit size. Verify spigot OD and airflow; with an intake pipe match the filter to the pipe.')}</p>}{slot.id==='filter'&&!useVariants&&(filterSizes.length>0||matchingOptions.length>0)&&<label>{tr('Średnica montażowa','Mounting diameter')}<select value={filterDiameter==='auto'?'auto':activeDiameter} onChange={e=>setFilterDiameter(e.target.value)}><option value="auto">{suggestedDiameter!==null?tr('Sugerowane: ','Suggested: ')+suggestedDiameter+' mm':tr('Automatycznie (wszystkie średnice)','Automatic (all diameters)')}</option><option value="">{tr('Wszystkie średnice','All diameters')}</option>{filterSizes.map(n=><option key={n} value={String(n)}>{n} mm</option>)}{matchingOptions.some(k=>airFilterDiameter(candidates[k].expectedName)===null)&&<option value="unknown">{tr('Do potwierdzenia','To confirm')}</option>}</select></label>}{slot.id==='intercooler'&&!useVariants&&(sizes.length>0||hasUnknownSize)&&<label>{tr('Rozmiar katalogowy (mm)','Catalogue size (mm)')}<select value={activeSize} onChange={e=>{setIntercoolerSize(e.target.value)}}><option value="">{tr('Wszystkie rozmiary','All sizes')}</option>{sizes.map(size=><option key={size} value={size}>{size.replaceAll('×',' × ')} mm</option>)}{hasUnknownSize&&<option value="unknown">{tr('Wymiary do potwierdzenia','Dimensions to confirm')}</option>}</select></label>}</div>{!useVariants&&!sorted.length&&<p role="status">{tr('Brak wyników dla tych filtrów.','No results for these filters.')}</p>}{useVariants?<MaterialVariants key={tier+':'+slot.id+':'+(picked??'')} options={variantOptions} picked={picked} busy={!!busy} en={en} onChoose={key=>choose(slot.id,key)}/>:<PartsCarousel key={JSON.stringify([tier,slot.id,brandFilter,optionQuery,activeSize,activeDiameter,...(slot.id==='turbo'?[turboArFilter,turboFlangeFilter,turboWgFilter]:slot.id==='pistons'?[pistonBoreFilter,pistonCrFilter]:engineLookup?[engineFilters[slot.id]??'']:[])])} count={sorted.length} en={en}>{sorted.map(k=>{const c=candidates[k],p=quotesByCandidate.get(k);return <div className={'rpm-parts-option rpm-picker-product rpm-magazine-product'+(picked===k?' is-picked':'')+(k===slot.candidate?' is-recommended':'')} key={k}><div className="rpm-magazine-photo">{slot.id==="manifold"||slot.id==="intake-manifold"?<ProductImage src={p?.image} alt={p?.name??tr("Kolektor","Manifold")}/>:p?.image?<img src={p.image} alt={p.name} loading="lazy"/>:<div className="rpm-picker-placeholder"><Package size={36}/></div>}{k===slot.candidate&&<span className="rpm-magazine-recommendation">RPM / {tr('REKOMENDACJA','RECOMMENDED')}</span>}{picked===k&&<span className="rpm-magazine-selected"><CheckCircle2 size={16}/> {tr('Wybrano','Selected')}</span>}</div><div className="rpm-picker-info"><small>{brandFor(k)} · SKU: {c.sku}{k.startsWith('discover:')?' · '+tr('Z katalogu · do weryfikacji','Catalogue · review required'):''}</small>{p?<a className="rpm-build-product-link" href={productPath(p.name,p.sku)}>{p.name}</a>:<strong>{c.expectedName}</strong>}{engineLookup&&engineDataFor(k,slot.id)&&<small>{engineDataFor(k,slot.id)?.application==='exact'?tr('Kod silnika zgodny','Engine code matches'):tr('Geometria do weryfikacji','Geometry to verify')}{slot.id==='rods'?' · C-C '+(engineDataFor(k,slot.id)?.lengthMm??'—')+' mm · '+tr('sworzeń','pin')+' '+(engineDataFor(k,slot.id)?.pinMm??'—')+' mm':''}</small>}{slot.id==='pistons'&&pistonDataFor(k)&&<small>{pistonDataFor(k)?.application==='exact'?tr('Kod silnika zgodny','Engine code matches'):tr('Geometria do weryfikacji','Geometry to verify')} · Ø {pistonDataFor(k)?.boreMm??'—'} mm · CR {pistonDataFor(k)?.compressionRatio??'—'}{pistonDataFor(k)?.compressionRatio!=null?':1':''} · {tr('Opakowanie','Pack')}: {pistonDataFor(k)?.packSize??tr('do potwierdzenia','to confirm')}</small>}{slot.id==='turbo'&&turboDataFor(k)&&<small>{turboDataFor(k)?.ratingLabel} · A/R {turboDataFor(k)?.ar?.toFixed(2)??'—'} · {turboDataFor(k)?.wg==='internal'?'IWG':turboDataFor(k)?.wg==='external'?'EWG':tr('WG do potwierdzenia','WG to confirm')}</small>}{ownByKey.has(k)&&<small>{tr('Rekomendacja warsztatowa RPM Custom','RPM Custom workshop recommendation')}</small>}{(slot.id==='injectors'&&injectorNominalFlow(k,c)||slot.id==='pump'&&c.pumpFlowLph)&&<small>{slot.id==='injectors'?injectorNominalFlow(k,c)+' cm³/min':c.pumpFlowLph+' l/h'} {(slot.id==='injectors'?c.injectorFlowCc&&demand&&c.injectorFlowCc<demand.injectorCc:c.pumpFlowLph&&demand&&c.pumpFlowLph<demand.pumpLph)?tr('· Za mała nominalna wydajność','· Insufficient nominal flow'):''}</small>}{slot.id==='filter'&&inletMm!==null&&suggestedFilterDiameter(inletMm,[airFilterDiameter(c.expectedName)??0])!==null&&<small className="rpm-option-verified">{tr('Sugerowana średnica nominalna','Suggested nominal diameter')}</small>}{slot.id==='filter'&&<small>{airFilterDiameter(c.expectedName)!==null?'Ø '+airFilterDiameter(c.expectedName)+' mm':tr('Średnica do potwierdzenia','Diameter to confirm')}</small>}{slot.id==='intercooler'&&<small className="rpm-intercooler-size">{sizeOf(k)==='unknown'?tr('Wymiary do potwierdzenia','Dimensions to confirm'):sizeOf(k).replaceAll('×',' × ')+' mm'}</small>}{p&&c.verification&&<small className="rpm-option-verified">{tr('Dane producenta zweryfikowane','Manufacturer data verified')}</small>}<details className="rpm-build-product-details"><summary>{tr('Parametry i uwagi','Specifications & notes')}</summary><p>{c.note[en?1:0]}</p>{c.source&&<a href={c.source} target="_blank" rel="noopener noreferrer">{tr('Źródło techniczne','Technical source')}</a>}</details></div><div className="rpm-picker-action"><strong>{p&&p.available&&Number.isFinite(p.unitPrice)&&p.unitPrice>0?money(p.unitPrice*(slot.id==='injectors'?qtyFor(slot.id,k):1)):tr('Do wyceny','To quote')}</strong>{slot.id==='injectors'&&p&&c.injectorPackSize===1&&<small>{qtyFor(slot.id,k)} × {money(p.unitPrice)} · {tr('za sztukę','per item')}</small>}{slot.id==='injectors'&&c.injectorPackSize!==1&&<small>{tr('Komplet','Set')}</small>}<button type="button" className={picked===k?'primary':'outline'} disabled={!!busy||!p?.available||!Number.isFinite(p?.unitPrice??NaN)||(p?.unitPrice??0)<=0||picked===k} onClick={()=>choose(slot.id,k)}>{picked===k?tr('Wybrano','Selected'):tr('Wybierz do projektu','Select for build')}</button></div></div>})}</PartsCarousel>}<small>{tr('Wyświetlamy wyłącznie produkty z potwierdzonym SKU i nazwą w naszym katalogu. Alternatywy wymagają indywidualnego potwierdzenia zgodności. Zmiana wyboru nie modyfikuje części już dodanych do koszyka.','Only products with matching SKU and name in our catalogue are shown. Alternatives require individual fitment confirmation. Changing selection does not modify items already in your cart.')}</small></div>}</article>};
 if(!initialShown&&initialDiscoveryPending)return <section className="rpm-build-initial-loader" role="status" aria-live="polite" aria-busy="true"><div className="rpm-builder-loading-inner"><span className="rpm-lab-kicker">{version.toUpperCase()}{targetPower!==null&&' · '+targetPower+' '+tr('KM','PS')}</span><span className="rpm-builder-loading-spinner" aria-hidden="true"/><h2>{tr('Przygotowujemy Twój projekt','Preparing your build')}</h2><p>{tr('Dobieramy części do Twojego silnika i celu mocy.','Matching parts to your engine and power target.')}</p></div></section>;
 return <section className="rpm-build-plan rpm-build-workspace">{manifoldTurboWarning&&<ManifoldTurboChangeDialog en={en} canConfigure={!!configuredManifold&&!!manifoldProduct&&selection.manifold!=='own'} onClose={()=>setManifoldTurboWarning(false)} onConfigure={()=>{setManifoldTurboWarning(false);setActiveSystem('turbo');setExpanded([]);setOnlyAssigned(false);setManifoldEditing(true);requestBuildScroll('manifold')}}/>}{initialWarning&&<div className="rpm-builder-load-warning" role="status"><AlertTriangle size={17}/><span>{tr('Nie udało się pobrać wszystkich danych. Kosztorys może być niepełny.','Some catalogue data could not be loaded. The estimate may be incomplete.')}</span><button type="button" className="outline" onClick={retryInitialSources}>{tr('Ponów sprawdzanie','Retry catalogue check')}</button></div>}<header className="rpm-build-workspace-heading rpm-lab-hero rpm-lab-unified-hero"><div className="rpm-lab-project-identity"><span className="rpm-lab-kicker">RPM CUSTOM / POWER BUILDER</span><h1 className="rpm-lab-engine-title">{POWER_ENGINES.flatMap(e=>[...e.versions] as readonly {id:string;name:string}[]).find(v=>v.id===version)?.name??version.toUpperCase()} <em>{targetPower??powerRangesFor(version)[range]?.max??'—'} {tr('KM','PS')}</em></h1><div className="rpm-lab-project-meta"><span>{usage==='street'?tr('Ulica','Street'):usage==='track'?tr('Tor','Track'):'Drift'}</span><span>{profile.fuel==='ethanol'?'E'+profile.ethanolPercent:profile.fuel==='flex'?'Flex Fuel':profile.fuel.toUpperCase()}</span><span>Turbo</span><span>{powerRangesFor(version)[range]?.min}–{powerRangesFor(version)[range]?.max} {tr('KM','PS')}</span></div></div><div className="rpm-lab-project-meta rpm-lab-project-technical"><span className="rpm-project-tech-tag"><small>{tr('Tłoki','Pistons')}</small><b>{({stock:tr('Seryjne','Stock'),forged:tr('Kute','Forged'),auto:tr('Do oceny','To assess')})[profile.internals]}</b></span><span className="rpm-project-tech-tag"><small>{tr('Korbowody','Connecting rods')}</small><b>{({stock:tr('Seryjne','Stock'),m50b25nv:'M50B25 NV (Non-VANOS)',forged:tr('Kute','Forged'),auto:tr('Do oceny','To assess')})[profile.rods]}</b></span></div></header>
 <section className="rpm-build-estimate" aria-labelledby="rpm-build-estimate-title">
  <div className="rpm-build-estimate-overview">
   <div className="rpm-summary-total">
    <h2 id="rpm-build-estimate-title">{tr('Kosztorys części','Parts estimate')}</h2>
    <div role="status" className="rpm-build-estimate-price">
     {matchedCount>0?<strong>{money(total)}</strong>:<strong className="rpm-build-estimate-empty">{pricesPending?tr('Sprawdzamy ceny','Checking prices'):tr('Brak wycenionych części','No priced parts')}</strong>}
     <small>{matchedCount>0?tr('Brutto · suma potwierdzonych pozycji','Gross · confirmed items subtotal'):tr('Ceny pojawią się po dopasowaniu części','Prices appear as parts are matched')}</small>
     {pricesPending&&matchedCount>0&&<small>{tr('Sprawdzamy pozostałe ceny…','Checking remaining prices…')}</small>}
    </div>
    {quoteError&&<div className="rpm-build-estimate-error">
     <small>{tr('Część cen jest chwilowo niedostępna.','Some prices are temporarily unavailable.')}</small>
     <button type="button" className="outline" onClick={()=>setQuoteRetry(n=>n+1)}>{tr('Sprawdź ceny ponownie','Retry prices')}</button>
    </div>}
   </div>
   <div className="rpm-build-estimate-statuses">
    {estimateStatuses.map(({id,label,count,icon:Icon})=><button type="button" className={'rpm-build-estimate-status '+id} key={id} aria-expanded={estimateFilter===id} aria-controls="rpm-build-estimate-items" onClick={()=>setEstimateFilter(estimateFilter===id?null:id)}>
     <Icon size={16} aria-hidden="true"/><strong>{count}</strong><span>{label}</span>
    </button>)}
   </div>
  </div>
  {cartQuoteNotice&&<div className="rpm-build-estimate-error">
   <small role="status">{cartQuoteNotice.text}</small>
   <button type="button" className="outline" onClick={retryInitialSources}>{tr('Odśwież katalog','Refresh catalogue')}</button>
  </div>}
  <div id="rpm-build-estimate-items" className="rpm-build-estimate-items" hidden={!estimateFilter}>
   {estimateItems.length>0?<ul>{estimateItems.map(({group,slot})=><li key={slot.id}><button type="button" onClick={()=>navigateSystem(group.id,slot.id)}>
    <span><strong>{slot.label[en?1:0]}</strong><small>{group.label[en?1:0]}</small></span><ArrowRight size={16} aria-hidden="true"/>
   </button></li>)}</ul>:<p>{tr('Brak pozycji w tej grupie.','There are no items in this group.')}</p>}
  </div>
 </section>
 <p className="rpm-build-risk-inline"><AlertTriangle size={15}/>{tr('Tuning zwiększa ryzyko awarii. Dobór części nie gwarantuje osiągnięcia mocy ani trwałości silnika.','Tuning increases failure risk. Component selection does not guarantee power or durability.')}</p>
 <div className="rpm-build-workspace-grid">
 <nav className="rpm-build-systems" aria-label={tr('Układy projektu','Build systems')}><h3>{tr('Układy projektu','Build systems')}</h3>{groups.map((g,i)=>{const count=g.parts.filter(hasSelection).length;const needed=g.parts.filter(s=>['pending','conflict'].includes(slotState(s))).length;const hasConflict=g.parts.some(s=>slotState(s)==='conflict');const complete=count>0&&needed===0&&!hasConflict;return <button type="button" key={g.id} aria-current={current.id===g.id?'step':undefined} aria-pressed={current.id===g.id} className={current.id===g.id?'active':''} onClick={()=>navigateSystem(g.id)}><span className="rpm-lab-system-icon"><g.icon size={19}/></span><span className="rpm-lab-system-info"><strong title={complete?tr('Wszystkie wymagane części dobrane','All required parts selected'):undefined} style={complete?{color:'#4ade80',textShadow:'0 0 8px rgba(74,222,128,.32)'}:undefined}>{g.label[en?1:0]}</strong><small className="rpm-system-status-line">{count}/{count+needed} {tr('dobranych','selected')}{hasConflict&&<b className="rpm-system-conflict"> · {tr('Konflikt','Conflict')}</b>}</small></span>{hasConflict?<AlertTriangle className="rpm-system-conflict" size={15}/>:<small>{String(i+1).padStart(2,'0')}</small>}</button>})}</nav>
 <div className="rpm-build-main"><div ref={systemHeadingRef} className="rpm-build-system-head rpm-lab-system-head"><div><span className="rpm-lab-kicker">{tr('UKŁAD','SYSTEM')} {groups.indexOf(current)+1}/{groups.length}</span><h3>{current.label[en?1:0]}</h3><p>{tr('Wartość wybranych części','Selected parts subtotal')}: <b>{systemTotal>0?money(systemTotal):'—'}</b></p></div><button type="button" className="outline rpm-build-pending-toggle" aria-pressed={!onlyAssigned} onClick={()=>setOnlyAssigned(v=>!v)}>{onlyAssigned?tr('Pokaż wszystkie pozycje','Show all items'):tr('Pokaż tylko dobrane','Show selected only')} ({onlyAssigned?current.parts.length:resolvedSlots.length})</button></div>{visibleSlots.length===0&&<p className="rpm-builder-empty">{onlyAssigned?tr('Nie ma jeszcze wybranych pozycji. Pokaż wszystkie pozycje, aby kontynuować dobór.','No selected items yet. Show all items to continue.'):tr('Brak wymaganych pozycji do doboru w tym układzie.','No required items to select in this system.')}</p>}
 {rpmError&&<p role="status">{tr('Produkty własne RPM chwilowo niedostępne.','RPM own products temporarily unavailable.')}</p>}<div className="rpm-build-task-list">{visibleSlots.map(renderSlot)}</div>

 {!onlyAssigned&&excludedSlots.length>0&&<details key={current.id+':excluded'} className="rpm-build-fold"><summary><Package size={17}/><span>{tr('Pominięte pozycje','Skipped items')}</span><small>{excludedSlots.length}</small><ChevronDown size={16}/></summary><div className="rpm-build-task-list">{excludedSlots.map(renderSlot)}</div></details>}
 {!onlyAssigned&&optionalSlots.length>0&&<details key={current.id+':optional'} className="rpm-build-fold"><summary><Wrench size={17}/><span>{tr('Opcjonalne zakupy','Optional purchases')}</span><small>{optionalSlots.length}</small><ChevronDown size={16}/></summary><p>{tr('Wybierz tylko elementy, których potrzebujesz do swojego projektu.','Select only the items you need for your build.')}</p><div className="rpm-build-task-list">{optionalSlots.map(renderSlot)}</div></details>}
 {!onlyAssigned&&workshopSlots.length>0&&<details key={current.id+':workshop'} className="rpm-build-fold"><summary><Wrench size={17}/><span>{tr('Zalecenia warsztatowe','Workshop advice')}</span><small>{workshopSlots.length}</small><ChevronDown size={16}/></summary><section className="rpm-build-workshop-advice">{workshopSlots.map(s=><div key={s.id}><strong>{s.label[en?1:0]}</strong><p>{s.planNote?.[en?1:0]}</p></div>)}</section></details>}
 <div className="rpm-build-step-actions"><button type="button" className="outline" disabled={currentIndex===0} onClick={()=>navigateSystem(groups[currentIndex-1].id)}>{tr('Poprzedni układ','Previous system')}</button>{currentIndex<groups.length-1?<button type="button" className="primary" onClick={()=>navigateSystem(groups[currentIndex+1].id)}>{tr('Dalej: ','Next: ')}{groups[currentIndex+1].label[en?1:0]} <ArrowRight size={16}/></button>:<button type="button" className="primary" disabled={!!busy||matchedCount+requestedCount+conflictSlotCount===0} onClick={printOffer}><FileDown size={16}/>{tr('Generuj ofertę PDF','Generate PDF offer')}</button>}</div>
</div>
 <aside className="rpm-build-side"><div className="rpm-build-side-inner"><div className="rpm-build-side-price rpm-build-summary-v2">
 <div className="rpm-summary-top"><span className="eyebrow">{tr('PODSUMOWANIE PROJEKTU','BUILD SUMMARY')}</span></div>
 <div className="rpm-summary-completion rpm-summary-progress-compact"><div className="rpm-summary-progress-head"><span className="rpm-lab-kicker">{tr('KOMPLETACJA','BUILD PROGRESS')}</span><strong>{Math.round(progress*100)}<small>%</small></strong></div><div className="rpm-summary-track" role="progressbar" aria-label={tr('Wybrane pozycje','Selected items')} aria-valuenow={matchedCount} aria-valuemax={Math.max(purchaseCount,1)}>{[['matched',matchedCount],['owned',ownCount],['pending',unassigned+conflictSlotCount]].map(([key,n])=><span key={key} className={'rpm-summary-segment '+key} style={{width:(Number(n)/Math.max(purchaseCount,1)*100)+'%'}}/>)}</div><small>{matchedCount}/{purchaseCount} {tr('pozycji zakupowych','purchase items')}</small>{onEditProject&&<button type="button" className="outline rpm-lab-edit-project" aria-expanded={editing} aria-controls="rpm-builder-editor" onClick={onEditProject}><Settings size={16}/>{editing?tr('Zamknij ustawienia','Close settings'):tr('Edytuj projekt','Edit project')}</button>}</div>
 <div className="rpm-summary-states">
 {requestedCount>0&&<div className="rpm-summary-quote-request"><FileDown size={17}/><span>{tr('Dodano do wyceny (bez ceny)','Requested quote (unpriced)')}</span><b>{requestedCount}</b></div>}
 {optionalCount>0&&<div className="optional"><Wrench size={17}/><span>{tr('Opcjonalne zakupy','Optional purchases')}</span><b>{optionalCount}</b></div>}
 {adviceCount>0&&<div className="advice"><Wrench size={17}/><span>{tr('Zalecenia warsztatowe','Workshop advice')}</span><b>{adviceCount}</b></div>}
 {ownCount>0&&<div className="owned"><Package size={17}/><span>{tr('Pominięto','Excluded')}</span><b>{ownCount}</b></div>}
 </div>
 {(quantityPending>0||referenceCount>0)&&<div className="rpm-summary-extra">{quantityPending>0&&<span>{tr('Ilość do ustalenia','Quantity to confirm')}: <b>{quantityPending}</b></span>}{referenceCount>0&&<span>{tr('Dopasowane bez ceny','Matched, awaiting price')}: <b>{referenceCount}</b></span>}</div>}
 <div className="rpm-summary-actions"><button type="button" className="primary rpm-build-cart-link" disabled={!!busy||matchedCount+requestedCount+conflictSlotCount===0} onClick={printOffer}><FileDown size={18}/>{tr('Generuj ofertę PDF','Generate PDF offer')}</button>{offerError&&<p role="alert">{offerError}</p>}<a className="outline rpm-build-cart-link" href="/koszyk"><ShoppingCart size={16}/>{tr('Przejdź do koszyka','View cart')}</a></div>
 <details id="rpm-build-sourcing" className="rpm-build-sourcing"><summary>{tr('Skompletuj cały projekt z RPM Custom','Source the full build with RPM Custom')}</summary><p>{tr('Dobierzemy i wycenimy również części spoza naszego katalogu. Pobierz pełną specyfikację i dołącz ją do wiadomości na Messengerze.','We can also source and quote parts outside our catalogue. Download the full specification and attach it to your Messenger message.')}</p><button type="button" className="outline rpm-build-cart-link" onClick={downloadSourcing}><FileDown size={16}/>{tr('Pobierz specyfikację','Download specification')}</button><MessengerLink className="primary rpm-build-cart-link">{tr('Zapytaj na Messengerze','Ask on Messenger')} <ArrowRight size={16} aria-hidden="true"/></MessengerLink></details>
 <details className="rpm-summary-notes"><summary>{tr('Co obejmuje kosztorys?','What does the estimate include?')}</summary><small>{tr('Suma obejmuje dostępne części z potwierdzoną ceną i ustaloną ilością. Do sumy trafia skonfigurowany kolektor. Konflikty, robocizna i dostawa są poza sumą.','The subtotal includes available parts with a confirmed price and quantity. It includes a configured manifold. Conflicts, labour and delivery are excluded.')}</small></details>
 </div>
<details className="rpm-build-plan-fuel rpm-build-profile-summary rpm-build-side-detail">
 <summary>{tr('Uwagi techniczne i budżet','Technical notes & budget')}</summary>

 {profile.budgetPln!==null&&<div className="rpm-build-budget">
  <small>{tr('Budżet na części','Parts budget')}: {money(profile.budgetPln)}</small>
  <strong>{matchedCount===0||remaining===null?tr('Brak wycenionych części do porównania','No priced parts to compare'):remaining<0?tr('Wycenione części przekraczają budżet o','Priced parts exceed the budget by')+' '+money(-remaining):tr('Po odjęciu wycenionych części','After subtracting priced parts')+': '+money(remaining)}</strong>
  {(unassigned>0||conflictSlotCount>0)&&<small>{tr('Pozycje do doboru, wyceny lub korekty','Items to select, quote or review')}: {unassigned+conflictSlotCount}</small>}
 </div>}
 {(profile.internals==='stock'||profile.rods==='stock')&&<p role="status">{tr('Seryjne tłoki lub korbowody to preferencja, nie potwierdzony limit wytrzymałości. Nie usuwamy automatycznie zaleceń dotyczących wzmocnienia.','Stock pistons or rods are a preference, not a confirmed strength limit. Reinforcement recommendations are not automatically removed.')}</p>}
 {profile.rods==='m50b25nv'&&<p role="status">{tr('M50B25 NV: wymagana indywidualna weryfikacja geometrii korbowodu, tłoka i wału. Brak automatycznego potwierdzenia dopasowania.','M50B25 NV: individual verification of rod, piston and crank geometry required. Fitment is not automatically confirmed.')}</p>}
 {profile.fuel==='flex'&&<p>{tr('Dla Flex Fuel przyjmujemy orientacyjny model E85; rzeczywisty skład paliwa i ciśnienie wymagają sprawdzenia.','Flex Fuel uses an illustrative E85 model; verify actual blend and pressure.')}</p>}
 <p>{pilot?tr('Wstępny dobór katalogowy według przedziału mocy, paliwa, wariantu i zgodności silnika. Dopasowanie fizyczne i trwałość wymagają potwierdzenia.','Preliminary catalogue selection based on power band, fuel, tier and engine application. Physical fitment and durability require confirmation.'):tr('Wybór tłoków i korbowodów zapisane. Automatyczny dobór pod te wymagania jest w przygotowaniu.','Piston and rod preferences recorded. Automatic selection based on these requirements is planned.')}</p>
 </details>
 {demand&&<details className="rpm-build-plan-summary rpm-build-side-detail"><summary>{tr('Zapotrzebowanie paliwowe dla celu','Fuel demand at target')} · {demand.powerPs} {tr('KM na silniku','PS at crank')}</summary><span>{tr('Wtryskiwacz (6 szt.)','Injector (6 cylinders)')}: ≥ {demand.injectorCc} cm³/min</span><span>{tr('Pompa przy ciśnieniu roboczym','Pump at operating pressure')}: ≥ {demand.pumpLph} l/h</span><details className="rpm-build-product-details"><summary>{tr('Założenia obliczeń','Calculation assumptions')}</summary><small>{tr('Dobór katalogowy zachowuje rezerwę dla górnej granicy przedziału. Założenia: BSFC','Catalogue selection retains headroom for the upper band limit. Assumptions: BSFC')} {demand.bsfc.toFixed(3)} lb/(hp·h), {tr('gęstość','density')} {demand.density.toFixed(3)} kg/l, duty 80%, {tr('zapas pompy','pump reserve')} 20%. {profile.fuel==='flex'&&tr('Flex Fuel: założono E85 (nie maksymalny możliwy udział etanolu). ','Flex Fuel: E85 assumed (not the maximum possible ethanol content). ')}{tr('Model orientacyjny: interpolacja założeń benzyna/E85 (powyżej E85 ekstrapolacja), nie pomiar BSFC. Wymaga potwierdzenia składu, ciśnienia i wydajności.','Indicative interpolation of petrol/E85 assumptions (extrapolation above E85), not measured BSFC. Confirm blend, pressure and flow.')}</small></details></details>}
 {issues.length>0&&<details className="rpm-build-assessment" open={conflicts.length>0}><summary><AlertTriangle size={16}/>{tr("Kontrola techniczna","Technical checks")} · {issues.length}</summary><div aria-live="polite"><small>{tr('Wstępna analiza reguł, nie pełna certyfikacja zestawu.','Preliminary rule-based analysis, not full build certification.')}</small>{issues.map(i=><div key={i.id} className={'rpm-build-issue '+i.level}><AlertTriangle size={17}/><div><strong>{i.level==='conflict'?tr('Konflikt','Conflict'):tr('Do potwierdzenia','Needs confirmation')}</strong><p>{i.message[en?1:0]}</p></div></div>)}</div></details>}
</div></aside></div>
 <details className="rpm-build-more"><summary><AlertTriangle size={17}/>{tr('Ryzyko tuningu — ważne informacje','Tuning risk — important information')}<ChevronDown size={16}/></summary> <aside className="rpm-build-risk" aria-labelledby="rpm-build-risk-title"><AlertTriangle size={23} aria-hidden="true"/><div><strong id="rpm-build-risk-title">{tr('Tuning silnika — ryzyko techniczne','Engine tuning — technical risk')}</strong><p>{tr('Podnoszenie mocy i momentu zwiększa obciążenia mechaniczne i cieplne. Nawet prawidłowo dobrane, wzmocnione części i profesjonalne strojenie nie gwarantują osiągnięcia celu, określonej żywotności ani bezawaryjnej pracy. Możliwe są przyspieszone zużycie, awarie lub całkowite uszkodzenie silnika i napędu.','Increasing power and torque raises mechanical and thermal loads. Even correctly selected, strengthened parts and professional calibration do not guarantee target output, service life or trouble-free operation. Accelerated wear, failures or complete engine and drivetrain damage are possible.')}</p><p>{tr('Przed realizacją zleć pomiary, indywidualną weryfikację konfiguracji i strojenie specjaliście. Sprawdź również legalność zmian, warunki gwarancji i ubezpieczenia. MotoLab to pomoc projektowa, nie certyfikat kompatybilności lub trwałości.','Before proceeding, have a specialist perform measurements, validate the individual build and calibrate it. Check road legality, warranty and insurance conditions. MotoLab is a planning aid, not certification of compatibility or durability.')}</p></div></aside>
</details>
 <MotoLabDynoBuilds key={version} version={version}/>
 <p className="rpm-build-plan-note"><CheckCircle2 size={17}/>{tr('Oznaczenie producenta potwierdza wskazane parametry, nie zgodność całej konfiguracji. Ceny i dostępność wymagają potwierdzenia.','Manufacturer verification applies to stated specifications, not complete build compatibility. Prices and availability require confirmation.')}</p>
 <aside className="rpm-build-workshop"><Wrench size={26}/><div><span className="eyebrow">RPM CUSTOM / WORKSHOP</span><h3>{tr('Chcesz zrealizować ten projekt w RPM Custom?','Want RPM Custom to build your project?')}</h3><p>{tr('Skontaktuj się z nami w sprawie indywidualnego doboru części i wyceny usług warsztatowych. Koszt robocizny ustalimy osobno, po poznaniu Twojego auta.','Contact us for individual component selection and a workshop quote. Labour is priced separately once we know your vehicle.')}</p><MessengerLink className="primary">{tr('Napisz do warsztatu na Messengerze','Message the workshop on Messenger')} <ArrowRight size={16} aria-hidden="true"/></MessengerLink></div></aside></section>
}
