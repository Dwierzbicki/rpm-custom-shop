import type {TechnicalField} from './fmic-technical';
type Group={key:string;title:string;fields:TechnicalField[]};
/** Shipping weight stays in the API and logistics data, not in the product identity block. */
export function productIdentifiers(product:{sku:string;mpn?:string;ean?:string}):[string,string][]{
 const entries:[string,string][]=[['Numer katalogowy (MPN)',product.mpn===product.sku?'':product.mpn??''],['EAN',product.ean??'']];
 return entries.filter(([,value])=>value.trim().length>0);
}
type Definition={key:string;title:string;keys:string[]};
type Profile={id:string;match:RegExp;highlights:string[];groups:Definition[]};
const group=(key:string,title:string,keys:string):Definition=>({key,title,keys:keys.split(' ')});
const profiles:Profile[]=[
 {id:'turbo',match:/^Turbosprężarki tuningowe$/i,highlights:['power','ar','turbine_inlet','bearing'],groups:[
 group('general','Parametry ogólne','model power bearing ar wastegate wastegate_mm kit_contents'),
 group('compressor','Układ sprężarki','compressor_wheel compressor_inlet compressor_outlet'),
 group('turbine','Układ turbiny','turbine_wheel turbine_inlet turbine_outlet'),
 group('lubrication','Smarowanie i chłodzenie','oil_feed oil_drain water_thread')]},
 {id:'rods',match:/^Kute korbowody$/i,highlights:['rod_length','pin_diameter','rod_type','material'],groups:[
 group('dimensions','Geometria korbowodu','rod_length pin_diameter big_end_bore rod_type'),
 group('construction','Materiał i wykonanie','material rod_bolts pack_quantity'),
 group('fitment','Zastosowanie i montaż','engine_application application kit_contents machining_required')]},
 {id:'pistons',match:/^Kute tłoki$/i,highlights:['piston_bore','compression','compression_height','pin_diameter'],groups:[
 group('dimensions','Geometria tłoka','piston_bore compression compression_height pin_diameter dish_cc bore_diameter'),
 group('construction','Materiał i wyposażenie','material pack_quantity kit_contents'),
 group('fitment','Zastosowanie i montaż','engine_application application machining_required')]},
 {id:'fuel',match:/^(Pompy paliwa|Wtryskiwacze|Listwy paliwowe|Regulatory ciśnienia paliwa)$/i,highlights:['pump_flow','flow','flow_test_pressure','fuel_compatibility','pressure_psi','an_size'],groups:[
 group('performance','Wydajność i warunki pracy','pump_flow flow flow_test_pressure pressure_psi fuel_compatibility fuel_e85 current_draw'),
 group('installation','Przyłącza i montaż','an_size body_diameter injector_length connector thread_size'),
 group('fitment','Zastosowanie i wyposażenie','engine_application application pack_quantity kit_contents')]},
 {id:'intake',match:/^(Kolektory ssące|Przepustnice|Intercooler)$/i,highlights:['engine_application','core_dimensions','throttle_diameter','injector_port_diameter','pipe_size'],groups:[
 group('dimensions','Wymiary i przyłącza','core_dimensions throttle_diameter injector_port_diameter pipe_size compressor_inlet compressor_outlet'),
 group('fitment','Zastosowanie i wyposażenie','engine_application application kit_contents rail_included throttle_included material')]},
 {id:'control',match:/^(Wastegate|Blow off|Aktuatory|MBC i akcesoria)$/i,highlights:['wastegate_mm','bov_diameter','spring_pressure','pressure_psi','connection','diameter'],groups:[
 group('operation','Parametry pracy','wastegate_mm bov_diameter diameter spring_pressure pressure_psi'),
 group('installation','Montaż i wyposażenie','connection thread_size material kit_contents application')]},
 {id:'engine',match:/^(Panewki|Śruby i szpilki ARP|Uszczelki głowicy i silnika|Wałki rozrządu|Zawory|Pierścienie tłokowe)$/i,highlights:['engine_application','thread_size','gasket_type','bore_diameter','size'],groups:[
 group('dimensions','Wymiary i wykonanie','thread_size gasket_type bore_diameter size material nut_tool_size'),
 group('fitment','Zastosowanie i montaż','engine_application application kit_contents machining_required pack_quantity')]},
 {id:'electronics',match:/^(Elektronika|Ecumaster|Czujniki i akcesoria)$/i,highlights:['pressure_range','output_voltage','temperature_range','thread_size','application'],groups:[
 group('signal','Sygnał i zakres pracy','pressure_range output_voltage temperature_range calibration inputs outputs'),
 group('installation','Podłączenie i wyposażenie','thread_size connector application engine_application kit_contents')]},
 {id:'cooling',match:/^(Układ chłodzenia|Chłodnice oleju|Chłodnice wody|Wentylatory)$/i,highlights:['oil_rows','core_dimensions','pipe_size','an_size','flow'],groups:[
 group('performance','Wymiary i wydajność','oil_rows core_dimensions flow pipe_size an_size'),
 group('installation','Montaż i wyposażenie','material application kit_contents')]},
 {id:'drivetrain',match:/^(Sprzęgło|Zestawy sprzęgła|Koła zamachowe|Dystanse kół)$/i,highlights:['torque_nm','clutch_diameter','spline_count','spacer_thickness','pcd','center_bore'],groups:[
 group('dimensions','Parametry mechaniczne','torque_nm clutch_diameter spline_count spacer_thickness pcd center_bore'),
 group('fitment','Zastosowanie i wyposażenie','gearbox application engine_application kit_contents')]},
 {id:'detailing',match:/^(Detailing|Pady polerskie|Pasty polerskie|Mikrofibry|Ręczniki i mikrofibry)$/i,highlights:['size','fabric_weight','fiber_material','volume','volume_ml','cut_rating','gloss_rating','pad_diameter'],groups:[]},
 {id:'bushings',match:/^Elementy poliuretanowe$/i,highlights:['mount_position','hardness','material','package_quantity'],groups:[]},
 {id:'simple',match:/^(Łączniki silikonowe|Kolanka i rury aluminiowe|Przewody silikonowe|Kolanka i rury nierdzewne|Oleje i płyny|Oleje silnikowe|Detailing)$/i,highlights:['pipe_size','bend','pipe_length','material','viscosity','volume_ml','color','explicit_diameter'],groups:[]}
];
function profileFor(category:string[]){
 // Most specific category wins over broad parent.
 for(const part of [...category].reverse()){const found=profiles.find(p=>p.match.test(part));if(found)return found}
}
const usable=(fields:TechnicalField[])=>fields.filter(f=>f.value.trim()&&f.label.trim());
type OrderedField={key?:string;label:string;value:string};
const aliases:Record<string,string>={
 'rozmiar':'size','wymiary':'size','gramatura':'fabric_weight','materiał włókna':'fiber_material','materiał':'material','twardość':'hardness','liczba sztuk w opakowaniu':'package_quantity','liczba sztuk':'package_quantity','liczba sztuk na samochód':'vehicle_quantity','producent':'manufacturer','numer producenta':'mpn','numer katalogowy (mpn)':'mpn','mpn':'mpn','ean':'ean','kod ean':'ean','sku':'sku','kod produktu':'sku','numer produktu':'sku','model':'model','grubość dystansu':'spacer_thickness','rozstaw śrub':'pcd','otwór centrujący':'center_bore','gwint':'thread','typ mocowania':'mounting_type','kolor':'color','pozycja montażowa':'mount_position','średnica':'diameter','długość':'length','kąt':'bend','grubość ścianki':'wall_thickness','pojemność':'volume','lepkość':'viscosity','napięcie':'voltage','złącze':'connector','liczba pinów':'pin_count','liczba przewodów':'wire_count','długość przewodu':'cable_length','typ sygnału':'signal_type','typ czujnika':'sensor_type','pozycja czujnika':'sensor_position','a/r':'ar','flansza wlotowa turbiny':'turbine_inlet','wirnik kompresora':'compressor_wheel','wirnik turbiny':'turbine_wheel','łożyskowanie':'bearing','deklarowana moc':'power','długość korbowodu':'rod_length','profil korbowodu':'rod_type','średnica sworznia':'pin_diameter','średnica stopy':'big_end','śruby korbowodowe':'bolt_type','średnica tłoka':'piston_bore','wysokość kompresyjna':'compression_height','stopień sprężania':'compression','wymiary rdzenia':'core_dimensions','wymiary całkowite':'overall_dimensions','wymiary przyłączy':'pipe_size','wydajność wtryskiwacza':'flow','wydajność pompy':'pump_flow','ciśnienie referencyjne':'reference_pressure','impedancja':'impedance','rodzaj paliwa':'fuel','średnica pada':'pad_diameter','grubość pada':'pad_thickness','mocowanie pada':'pad_attachment','siła cięcia (skala producenta)':'cut_rating','poziom połysku (skala producenta)':'gloss_rating','etap polerowania':'polishing_stage','zalecany pad':'recommended_pad','metoda aplikacji':'application_method','schemat montażowy':'diagram'
};
const keyAliases:Record<string,string>={manufacturer_part_number:'mpn',pack_quantity:'package_quantity',big_end_bore:'big_end',rod_bolts:'bolt_type',explicit_diameter:'diameter',thread_size:'thread',volume_ml:'volume',flow_test_pressure:'reference_pressure',fuel_compatibility:'fuel'};
const identityKeys=['manufacturer','model','mpn','sku','ean'];
function fieldKey(f:OrderedField){
 const label=f.label.trim().toLocaleLowerCase('pl-PL');
 const key=Object.hasOwn(aliases,label)?aliases[label]:f.key??label;
 return Object.hasOwn(keyAliases,key)?keyAliases[key]:key;
}
const defaultOrder='size diameter length pipe_size pipe_length bend wall_thickness spacer_thickness pcd center_bore core_dimensions overall_dimensions rod_length piston_bore compression_height pin_diameter big_end compression ar turbine_inlet turbine_outlet compressor_wheel turbine_wheel bearing power flow pump_flow reference_pressure voltage connector pin_count wire_count cable_length signal_type sensor_type sensor_position impedance fuel material fiber_material fabric_weight hardness viscosity volume color mount_position mounting_type thread bolt_type package_quantity vehicle_quantity diagram'.split(' ');
const categoryOrder:Record<string,string[]>={
 detailing:'size fabric_weight fiber_material material pad_diameter pad_thickness pad_attachment volume cut_rating gloss_rating polishing_stage recommended_pad application_method package_quantity color'.split(' '),
 bushings:'mount_position hardness material size diameter length color package_quantity vehicle_quantity diagram'.split(' '),
 drivetrain:'spacer_thickness pcd center_bore thread mounting_type material package_quantity torque_nm clutch_diameter spline_count'.split(' '),
 electronics:'sensor_type sensor_position signal_type voltage connector pin_count wire_count cable_length impedance thread'.split(' '),
 turbo:'ar turbine_inlet turbine_outlet bearing compressor_wheel turbine_wheel power compressor_inlet compressor_outlet oil_feed oil_drain'.split(' '),
 rods:'rod_length pin_diameter big_end rod_type material bolt_type package_quantity'.split(' '),
 pistons:'piston_bore compression_height pin_diameter compression material package_quantity'.split(' '),
 fuel:'flow pump_flow reference_pressure fuel impedance voltage connector thread package_quantity'.split(' '),
 simple:'diameter pipe_size bend length pipe_length wall_thickness material viscosity volume color package_quantity'.split(' ')
};
/** Stable presentation order. Unrecognized fields are retained before identifiers. */
export function orderProductFields<T extends OrderedField>(fields:readonly T[],category:string[]=[]):T[]{
 const profile=profileFor(category);
 const priority=[...new Set([...(categoryOrder[profile?.id??'']??[]),...(profile?.highlights??[]).map(k=>keyAliases[k]??k),...defaultOrder])].filter(key=>!identityKeys.includes(key));
 const rank=(field:T)=>{const key=fieldKey(field),id=identityKeys.indexOf(key),index=priority.indexOf(key);return id>=0?priority.length+1+id:index<0?priority.length:index};
 return fields.map((field,index)=>({field,index})).sort((a,b)=>rank(a.field)-rank(b.field)||a.index-b.index).map(row=>row.field);
}
export function isProductIdentityField(field:OrderedField){return identityKeys.includes(fieldKey(field));}

export function productPresentation(fields:TechnicalField[],category:string[]){
 const valid=orderProductFields(usable(fields),category),profile=profileFor(category);
 const density=valid.length<=3?'compact':valid.length<=7?'standard':'detailed';
 const ordered=(profile?.highlights??['explicit_diameter','pipe_size','material','color']).flatMap(key=>valid.filter(f=>f.key===key));
 const limit=density==='compact'?3:4;
 const highlights=[...ordered,...valid.filter(f=>!ordered.includes(f)&&!isProductIdentityField(f)&&!['kit_contents','manufacturer_part_number','machining_required'].includes(f.key))].filter(f=>!isProductIdentityField(f)&&f.value.length<=85).slice(0,limit);
 return {profile:profile?.id??'general',density,highlights};
}
/** Presentation only: keep every supplied nonempty field, without invented groups. */
export function groupProductSpecifications(fields:TechnicalField[],category:string[]):Group[]{
 const valid=orderProductFields(usable(fields),category);
 if(!valid.length)return [];
 const profile=profileFor(category);
 if(valid.length<=3||!profile?.groups.length)return [{key:'general',title:'Parametry produktu',fields:valid}];
 const assigned=new Set(profile.groups.flatMap(g=>g.keys));
 const groups:Group[]=profile.groups.map(g=>({key:g.key,title:g.title,fields:valid.filter(f=>g.keys.includes(f.key))})).filter(g=>g.fields.length);
 const other=valid.filter(f=>!assigned.has(f.key));
 if(other.length)groups.push({key:'other',title:'Pozostałe parametry',fields:other});
 return groups;
}

/** Keep the complete technical data in the API and comparison, but avoid
 * rendering the same label/value twice in the initial product view. */
export function additionalProductSpecifications(groups:Group[],highlights:TechnicalField[]){
 return groups.map(g=>({...g,fields:g.fields.filter(f=>!highlights.some(h=>h.key===f.key&&h.value.trim()===f.value.trim()))})).filter(g=>g.fields.length);
}
