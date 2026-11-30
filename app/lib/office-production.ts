export const productionTemplates=[
 {id:'turbo',label:'Kolektor turbo',fields:['Silnik / nadwozie','Flansza turbo','Materiał / średnica / ścianka','Wastegate (ilość / typ)','EGT','Położenie turbo / ograniczenia'],checks:['Potwierdzenie specyfikacji','Przygotowanie materiałów','Spasowanie','Spawanie','Kontrola wymiarów i szczelności']},
 {id:'na',label:'Kolektor NA',fields:['Silnik / nadwozie','Układ (np. 4-2-1)','Średnice / długości','Flansze / materiał','EGT / sonda'],checks:['Potwierdzenie specyfikacji','Przygotowanie materiałów','Spasowanie','Spawanie','Kontrola wymiarów i szczelności']},
 {id:'engine',label:'Budowa silnika',fields:['Silnik','Docelowa konfiguracja / moc','Tłoki / korbowody','Wał / panewki','Głowica / osprzęt','Paliwo'],checks:['Potwierdzenie zakresu','Kompletacja części','Pomiary i weryfikacja','Montaż','Kontrola końcowa']},
 {id:'machining',label:'Obróbka bloku',fields:['Silnik / blok','Zakres obróbki','Wymiary docelowe','Gwinty / szpilki','Wymagania klienta'],checks:['Oględziny','Potwierdzenie wymiarów','Obróbka','Kontrola pomiarowa','Czyszczenie']},
 {id:'print',label:'Druk 3D',fields:['Element / model','Materiał','Wymiary','Ilość','Wymagania użytkowe'],checks:['Weryfikacja modelu','Przygotowanie wydruku','Wydruk','Kontrola wymiarów']},
 {id:'exhaust',label:'Układ wydechowy',fields:['Auto / silnik','Średnica / materiał','Przebieg / mocowania','Tłumiki / złącza','Wymagania klienta'],checks:['Potwierdzenie zakresu','Przygotowanie materiałów','Spasowanie','Spawanie','Kontrola szczelności']}
] as const;
export type ProductionTemplate=typeof productionTemplates[number];
export function getTemplate(id:unknown){return productionTemplates.find(t=>t.id===id)}
export function cleanProduction(data:Record<string,unknown>){
 const t=getTemplate(data.template);
 if(!t){if(data.template)throw Error('Nieznany szablon produkcyjny');return {template:'',specification:'',checklist:''}}
 let spec:unknown={},checks:unknown=[];
 try{spec=JSON.parse(typeof data.specification==='string'?data.specification:'{}');checks=JSON.parse(typeof data.checklist==='string'?data.checklist:'[]')}catch{throw Error('Nieprawidłowa specyfikacja')}
 if(!spec||typeof spec!=='object'||Array.isArray(spec)||!Array.isArray(checks))throw Error('Nieprawidłowa specyfikacja');
 const values=spec as Record<string,unknown>;
 const clean:Record<string,string>={};
 for(const field of t.fields){const value=values[field];if(value!==undefined){if(typeof value!=='string'||value.length>500)throw Error('Za długa wartość specyfikacji');if(value.trim())clean[field]=value.trim()}}
 return {template:t.id,specification:JSON.stringify(clean),checklist:JSON.stringify(t.checks.filter(c=>(checks as unknown[]).includes(c)))}
}
export function readSpec(raw:string|undefined):Record<string,string>{try{const v=JSON.parse(raw||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x==='string')) as Record<string,string>:{} }catch{return {}}}
export function readChecks(raw:string|undefined):string[]{try{const v=JSON.parse(raw||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}}
