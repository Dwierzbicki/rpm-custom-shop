// Conservative original descriptions; no supplier requests, no AI, no guessed fitment.
export const profiles=[
 {id:'silicone',label:'Łączniki silikonowe',categories:['Łączniki silikonowe'],title:/^(?:kolank[oa]|redukcja|łącznik|rur[ay]|przewód|trójnik|silicone\s+(?:elbow|coupler|reducer|hose))\s/i,body:'Łączniki silikonowe umożliwiają łączenie odcinków orurowania, również tam, gdzie sztywne elementy nie mogą być połączone bezpośrednio.'},
 {id:'metal',label:'Rury i kolanka metalowe',categories:['Kolanka i rury aluminiowe','Kolanka i rury nierdzewne'],title:/^(?:kolank[oa]|rur[ay]|redukcja|trójnik)\s/i,body:'Element do wykonania orurowania. Przed zakupem sprawdź wymiary, materiał oraz sposób połączenia z pozostałymi elementami.'},
 {id:'clamp',label:'Obejmy',categories:['Obejmy T-Clamp','Obejmy mini SGB','Obejmy SGB','Obejmy ślimakowe','Obejmy Constant Tension'],title:/^(?:obejma|opaska)\s/i,body:'Obejma do mocowania połączenia. Dobierz zakres zacisku do zewnętrznego wymiaru montowanego przewodu.'},
 {id:'turbo',label:'Turbosprężarki tuningowe',categories:['Turbosprężarki tuningowe'],title:/^(?:turbosprężarka|turbo(?:sprężarka)?|turbocharger)\s/i,body:'Turbosprężarka do konfiguracji układu doładowania. Przy doborze sprawdź charakterystykę przepływu, mocowanie, przyłącza i wymagania smarowania.'},
 {id:'intercooler',label:'Intercoolery',categories:['Uniwersalne intercoolery','Intercoolery dedykowane','Uniwersalne'],title:/^intercooler\s/i,body:'Chłodnica powietrza doładowującego. Przy doborze sprawdź miejsce montażu, przyłącza oraz wymiary całego elementu.'},
 {id:'rod',label:'Kute korbowody',categories:['Kute korbowody'],title:/^(?:korbow[óo]d|korbowody|rod set|connecting rods?)\s/i,body:'Korbowody do budowy silnika. Przed montażem sprawdź długość między osiami, średnice sworznia i czopa oraz zgodność z pozostałymi elementami układu korbowego.'},
 {id:'piston',label:'Kute tłoki',categories:['Kute tłoki'],title:/^(?:tłok(?:i)?|piston(?:s| set)?|forged pistons?)\s/i,body:'Tłoki do konfiguracji silnika. Dobór wymaga potwierdzenia średnicy cylindra, geometrii tłoka i rzeczywistego stopnia sprężania.'},
 {id:'wastegate',label:'Wastegate',categories:['Zawory Wastegate'],title:/^(?:zawór\s+)?wastegate\s/i,body:'Zawór wastegate do regulacji przepływu spalin w układzie doładowania. Sprawdź sposób mocowania i wymagania sterowania.'},
 {id:'injector',label:'Wtryskiwacze',categories:['Wtryskiwacze dedykowane','Wtryskiwacze uniwersalne'],title:/^(?:wtryskiwacz(?:e)?|injector(?:s)?)\s/i,body:'Wtryskiwacz paliwa. Dobór wymaga sprawdzenia wydajności przy wymaganym ciśnieniu, złącza, wymiarów i zgodności ze sterowaniem.'},
 {id:'pump',label:'Pompy paliwa',categories:['Dedykowane pompy paliwa','Uniwersalne pompy paliwa'],title:/^(?:pompa paliwa|fuel pump)\s/i,body:'Pompa paliwa do układu zasilania. Przed zakupem potwierdź wydajność przy ciśnieniu roboczym, sposób montażu i zgodność z paliwem.'},
 {id:'oilcooler',label:'Chłodnice oleju',categories:['Chłodnice oleju'],title:/^(?:chłodnica oleju|oil cooler)\s/i,body:'Chłodnica do układu olejowego. Dobierz powierzchnię wymiany ciepła, przyłącza i dostępną przestrzeń montażową.'},
 {id:'filter',label:'Filtry stożkowe',categories:['Filtry stożkowe'],title:/^filtr\s/i,body:'Filtr powietrza do układu dolotowego. Przy doborze sprawdź wymiar przyłącza oraz dostępne miejsce montażu.'}
] as const;
export type ProfileId=typeof profiles[number]['id'];
export type CatalogInput={sku:string;name:string;target_category:string[];mapping_status:string;brand?:string|null};
export type Generated={profile:ProfileId;description:string;facts:{label:string;value:string}[];brand:string};
// Remove only a known or explicitly supplied brand at the beginning, not arbitrary
// words: "adapter do ..." must never become the complete product.
const knownBrands=['FMIC.Pro','FMIC.EU','FMIC','JRspec','Pulsar','Garrett','TurboSystems','BorgWarner','Mishimoto','Turbosmart','Wiseco','JE Pistons','ZRP','Manley','ARP','Ramair','PRORAM','AEM','Bosch','DeatschWerks','Wagner Tuning'];
function productTitle(row:CatalogInput){
 if(typeof row.name!=='string'||row.name.length>500||/[\u0000-\u001f<>]/.test(row.name))return '';
 let n=row.name.normalize('NFKC').trim().replace(/\s+/g,' ');
 const brands=[...(typeof row.brand==='string'?[row.brand.trim()]:[]),...knownBrands].filter(Boolean).sort((a,b)=>b.length-a.length);
 for(const brand of brands){
  if(n.slice(0,brand.length).toLowerCase()===brand.toLowerCase()&&/^[\s:–—-]/.test(n.slice(brand.length))){
   n=n.slice(brand.length).replace(/^[\s:–—-]+/,'');break;
  }
 }
 return n;
}
const isAccessory=(n:string)=>/\b(?:adapter|akcesoria|sprężyna|uszczelka|mocowanie|repair kit|rebuild kit|zestaw naprawczy)\b/iu.test(n);
export function descriptionSkipReason(row:CatalogInput,id:ProfileId){
 const p=profiles.find(x=>x.id===id);
 if(!p||!Array.isArray(row.target_category)||!['exact','normalized','manual'].includes(row.mapping_status)||!p.categories.some(c=>row.target_category.includes(c)))return 'category';
 const n=productTitle(row);
 if(!n)return 'invalid-title';
 if(isAccessory(n))return 'accessory';
 if(!p.title.test(n))return 'unrecognized-type';
 if(id==='intercooler'&&!row.target_category.some(c=>c==='Intercooler'||c==='Intercoolery'||c==='Uniwersalne intercoolery'||c==='Intercoolery dedykowane'))return 'category';
 return 'missing-facts';
}

export function generateDescription(row:CatalogInput,id:ProfileId):Generated|null{
 const p=profiles.find(x=>x.id===id);
 if(!p||!['exact','normalized','manual'].includes(row.mapping_status)||!p.categories.some(c=>row.target_category.includes(c)))return null;
 const n=productTitle(row);
 if(!n||!p.title.test(n)||isAccessory(n))return null;
 if(id==='intercooler'&&!row.target_category.some(c=>c==='Intercooler'||c==='Intercoolery'||c==='Uniwersalne intercoolery'||c==='Intercoolery dedykowane'))return null;
 const facts:Generated['facts']=[];
 const add=(label:string,value:string|undefined)=>{if(value)facts.push({label,value:value.trim()})};
 const one=(re:RegExp)=>{const a=[...n.matchAll(re)];return a.length===1?a[0][1]:undefined};
 if(id==='silicone'||id==='metal'){
  add('Kąt podany w nazwie',one(/(?:^|\s)(23|45|67|90|135|180)\s*(?:°|['′]|deg)(?=\s|$)/gi)?.concat('°'));
  add('Wymiar podany w nazwie',one(/(?:^|\s)(\d+(?:[.,]\d+)?(?:\s*[/x×-]\s*\d+(?:[.,]\d+)?){0,2}\s*mm)(?=\s|$)/gi));
 }
 if(id==='clamp')add('Zakres podany w nazwie',one(/(?:^|\s)(\d+\s*[-–]\s*\d+\s*mm)(?=\s|$)/gi));
 if(id==='turbo'){
  add('Model',one(/\b(PSR[ -]?\d{3,5}[A-Z0-9]*|GTX?\d{4}[A-Z0-9]*|G\d{2}-\d{3,4})\b/gi));
  add('A/R',one(/\bA\/R\s*[:=]?\s*(\d?[.,]\d{2,3})(?=\s|$)/gi));
 }
 if(id==='intercooler')add('Wymiary podane w nazwie',one(/(?:^|\s)(\d{2,4}\s*[x×]\s*\d{2,4}\s*[x×]\s*\d{1,4}\s*mm)(?=\s|$)/gi));
 if(id==='rod')add('Profil',one(/\b([HIX][- ]?Beam)\b/gi));
 if(id==='rod')add('Wymiar podany w nazwie',one(/(?:^|\s)(\d{3}(?:[.,]\d+)?\s*mm)(?=\s|$)/gi));
 if(id==='piston')add('Średnica podana w nazwie',one(/(?:średnica|bore)\s*[:=]?\s*(\d+(?:[.,]\d+)?\s*mm)(?=\s|$)/gi));
 if(id==='wastegate'||id==='filter')add('Wymiar podany w nazwie',one(/(?:^|\s)(\d+(?:[.,]\d+)?\s*mm)(?=\s|$)/gi));
 if(id==='injector')add('Wydajność podana w nazwie',one(/(?:^|\s)(\d{2,5}\s*(?:cc\/min|cm3\/min|ccm|cc))(?=\s|$)/gi));
 if(id==='pump')add('Wydajność podana w nazwie',one(/(?:^|\s)(\d{2,5}\s*(?:l\/h|lph))(?=\s|$)/gi));
 if(id==='oilcooler')add('Liczba rzędów',one(/(?:^|\s)(\d{1,2})[- ]*(?:rzędowa|rzędów|row)(?=\s|$)/gi));
 if(id==='silicone')add('Kolor',one(/\b(czerwony|czarny|niebieski|biały|zielony|żółty|różowy|black|red|blue)\b/giu));
 if(!facts.length)return null;
 const brand=typeof row.brand==='string'?row.brand.trim().slice(0,200):'';
 const fact=(label:string)=>facts.find(f=>f.label===label)?.value;
 let intro:string=p.body;
 if(id==='silicone'){
  const angle=fact('Kąt podany w nazwie'),size=fact('Wymiar podany w nazwie')?.replace(/\s*mm$/i,' mm');
  const bend=/^kolank[oa]\s|^silicone\s+elbow\s/i.test(n),reducer=/redukcyj|^redukcja\s|^silicone\s+reducer\s/i.test(n);
  const title=bend?(reducer?'Silikonowe kolanko redukcyjne':'Kolanko silikonowe'):reducer?'Redukcja silikonowa':/^trójnik\s/i.test(n)?'Trójnik silikonowy':/^(?:łącznik|silicone\s+coupler)\s/i.test(n)?'Łącznik silikonowy':/^rur[ay]\s/i.test(n)?'Rura silikonowa':'Przewód silikonowy';
  const variant=[angle&&bend?angle:'',size??''].filter(Boolean).join(' – ');
  if(bend){
   intro=title+(variant?' '+variant:'')+' pozwala zmienić kierunek przebiegu orurowania bez wykonywania dodatkowego zakrętu ze sztywnej rury. '+(reducer?'Kształt redukcyjny służy do połączenia odcinków o różnych średnicach. ':'')+(angle==='45°'?'Kąt 45° jest przydatny przy omijaniu elementów w komorze silnika, gdy kolano 90° byłoby zbyt dużą zmianą kierunku.':angle==='90°'?'Kąt 90° sprawdza się przy zmianie kierunku o ćwierć obrotu, na przykład przy prowadzeniu orurowania wokół elementów komory silnika.':'Przy planowaniu przebiegu przewodów uwzględnij miejsce na oba końce kolanka i obejmy.');
  }else if(reducer)intro=title+(variant?' '+variant:'')+' umożliwia przejście pomiędzy odcinkami orurowania o różnych średnicach. Przy doborze porównaj wymiary obu końców z króćcami, które chcesz połączyć.';
  else if(/^trójnik\s/i.test(n))intro=title+(variant?' '+variant:'')+' umożliwia wykonanie odgałęzienia od głównego przewodu. Przed zakupem sprawdź wymiar głównego przelotu oraz bocznego przyłącza.';
  else intro=title+(variant?' '+variant:'')+' służy do połączenia odcinków przewodów. Przy projektowaniu orurowania uwzględnij długość nasunięcia na króćce i miejsce na obejmy.';
  intro+=' Przed użyciem w układzie dolotowym lub doładowania potwierdź dopuszczalne ciśnienie i temperaturę dla tego wariantu.';
 }
 const description=intro+'\n\nDane techniczne:\n'+facts.map(f=>'- '+f.label+': '+f.value).join('\n')+(id==='silicone'?'':'\n\nPozostałe parametry i zgodność z konkretnym zastosowaniem wymagają potwierdzenia przed zakupem.');
 return {profile:id,description,facts,brand};
}
