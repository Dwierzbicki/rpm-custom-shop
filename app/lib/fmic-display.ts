// Apply only to storefront views. Source identity, variant snapshots and imports stay intact.
export function storefrontName(sku:string,name:string){
 if(/^REN-4-0(?:68|69|70)-(?:B|CTR|FTR|G|N|NTR|P|PI|R|RTR|TR|W|Y)$/.test(sku)
    &&name.startsWith('Renault 19 1.9D 1989-1985 ')&&name.endsWith(' przewody hamulcowe HEL teflonowe w stalowym oplocie'))
  return name.replace(' 1989-1985 ',' ');
 if(/^COM-C457[0-3]-027$/.test(sku)
    &&/^USZCZELKA GŁOWICY COMETIC (?:96|100)MM \.027 inch MLS, NISSAN SKYLINE R34 GT-R VR38DETT V6 (?:LHS|RHS)$/.test(name))
  return name.replace('SKYLINE R34 GT-R ','');
 return name;
}

type Row={sku:string;name:string;manual_id?:number|null};
export function displayRow<T extends Row>(row:T):T{
 if(row.manual_id!=null)return row;
 const name=storefrontName(row.sku,row.name);
 return name===row.name?row:{...row,name};
}
export function displayListing<T extends Row & {variants?:Row[]|null}>(row:T){
 const item=displayRow(row);
 return item.variants?.length?{...item,variants:item.variants.map(displayRow)}:item;
}

// A supplier colour chart, never a photo of the specific kit or its connectors.
export const helChart='https://fmic.pl/media/catalog/product/cache/e44e87d7c1b08201547084833cdc1e53/H/E/HEL_Brakeline-1.jpg';
export function shouldShowHelChart(title:string,src?:string|null){
 return !src && title.endsWith(' przewody hamulcowe HEL teflonowe w stalowym oplocie');
}


// The suffix is not a measurement: KW90048 is 48.3 mm while KWR1M048 is 48 mm.
type Part={sku:string;name:string;target_category?:string[]};
const pipeSizes:Record<string,string>={'034':'34','038':'38','042':'42,4','044':'44,5','051':'51','054':'54','057':'57','060':'60','063':'63','070':'70','076':'76','089':'89','102':'102'};
const detailing=[
 ['CP-DSTB',/dressing(?:u)? do opon|tyre dressing/i,/CAR PRO DarkSide Tyre Brush/i],
 ['FRE-0000000003',/\bAPC\b|all purpose cleaner/i,/FRESSO Zestaw 3 pędzelków/i],
 ['FR-ADT',/szampon (?:samochodowy|do mycia)/i,/FRESSO Ashton Drying Towel/i],
 ['FMICPRO-TOWEL-001',/szampon (?:samochodowy|do mycia)/i,/Ręcznik z mikrofibry do osuszania lakieru FMIC\.Pro 60x90 cm 840GSM/i],
 ['FRE-5903282159914',/quick detailer|wosk/i,/FRESSO Aurora Ultra Soft .*mikrofibry.*wosk/i],
 ['FRE-5903282159945',/płyn do (?:mycia|czyszczenia) szyb|glass cleaner/i,/FRESSO Winston Waffle Towel .*szyb/i],
 ['CP-HWMF',/szampon (?:samochodowy|do mycia)/i,/CAR PRO Hand Wash Microfiber .*mycia/i],
 ['CP-DD',/szampon (?:samochodowy|do mycia)/i,/CAR PRO DabDab .*mycia/i]
] as const;
export function accessoryRules(p:Part){
 const rules=new Map<string,(row:Part)=>boolean>();
 const category=p.target_category??[];
 const match=/^(KWR1M|KW90)(\d{3})$/.exec(p.sku);
 if(category[1]==='Kolanka i rury nierdzewne'&&match&&pipeSizes[match[2]]){
  const mm=pipeSizes[match[2]];
  const pipe='Rura nierdzewna '+mm+'mm',bend='Kolanko nierdzewne '+mm+'mm 90 stopni';
  const fromPipe=match[1]==='KWR1M';
  if(p.name===(fromPipe?pipe:bend))rules.set((fromPipe?'KW90':'KWR1M')+match[2],r=>
   r.name===(fromPipe?bend:pipe)&&r.target_category?.[1]===category[1]);
 }
 if(category[0]==='Detailing'&&category[1]==='Akcesoria'&&/^FMICPRO-(SPONGE|WM)-00[1-5]$/.test(p.sku)&&/do mycia auta/i.test(p.name)){
  rules.set('FMICPRO-TOWEL-002',r=>r.target_category?.[0]==='Detailing'&&r.target_category[1]==='Akcesoria'&&r.name==='Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 70x90 cm 620GSM');
 }
 if(category[0]==='Detailing'&&category[1]==='Akcesoria'&&p.sku==='FMICPRO-TOWEL-002'&&p.name==='Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 70x90 cm 620GSM'){
  rules.set('FMICPRO-WM-001',r=>r.target_category?.[0]==='Detailing'&&r.target_category[1]==='Akcesoria'&&r.name==='Super miękka rękawica do mycia auta z siateczką FMIC.Pro 27x20 cm');
  rules.set('FMICPRO-SPONGE-001',r=>r.target_category?.[0]==='Detailing'&&r.target_category[1]==='Akcesoria'&&r.name==='Pad do mycia auta z mikrofibry XL FMIC.Pro 24x24 cm');
 }
 if(category[0]==='Detailing'&&category[1]!=='Akcesoria'){
  for(const [sku,trigger,label] of detailing)if(trigger.test(p.name)&&sku!==p.sku)
   rules.set(sku,r=>r.target_category?.[0]==='Detailing'&&r.target_category[1]==='Akcesoria'&&label.test(r.name));
 }
 return rules;
}

export function reviewedCopy(sku:string,name:string,body:string){
 const corrections:Record<string,[string,string,string]>={
  '0049306':['Szyna fotela Sparco KR','Szyna fotela Sparco KR - 0049306 - Ta prowadnica kubełkowego fotela Sparco KR ma długość 271 mm.',
    'Prowadnica Sparco KR do fotela kubełkowego ma długość 271 mm. Przed zakupem sprawdź rozstaw punktów mocowania i porównaj go z podstawą swojego fotela.'],
  '01090R3.B':['Poduszki pasów Sparco GT 2" Niebieskie','Poduszki pasów Sparco GT 2" Niebieskie - 01090R3.B - Ochraniacze szelek 2" Producent: Sparco',
    'Niebieskie ochraniacze Sparco GT na szelki o szerokości 2 cali (50,8 mm). Przed wyborem sprawdź szerokość taśmy w miejscu założenia poduszki.'],
  '01090R3.R':['Poduszki pasów Sparco GT 2" Czarne','Poduszki pasów Sparco GT 2" Czarne - 01090R3.R - Poduszki na pasy 2" Producent: Sparco',
    'Czarne poduszki Sparco GT na pasy o szerokości 2 cali (50,8 mm). Wybierając wariant, porównaj szerokość taśmy i kolor z pozostałymi elementami wnętrza.']
 };
 const fix=Object.hasOwn(corrections,sku)?corrections[sku]:null;
 return fix&&name===fix[0]&&body.trim()===fix[1]?fix[2]+'\n\nKod produktu: '+sku:body;
}
