// Suggestions only. Changes to the supplier title invalidate the corresponding draft.
export const suggestions=[
 {
  "name": "Pad do mycia auta z mikrofibry XL FMIC.Pro 24x24 cm",
  "sku": "FMICPRO-SPONGE-001",
  "pl": "Pad XL ma powierzchnię 24 × 24 cm. Przy myciu dachu lub maski prowadź go prostymi ruchami i płucz po każdym fragmencie panelu. Dolne partie progów zostaw na koniec.",
  "en": "The 24 × 24 cm XL pad covers broad panels such as the roof and bonnet. Rinse it between sections and leave the sills until last."
 },
 {
  "name": "Gąbka do mycia auta z mikrofibry FMIC.Pro 22x12 cm",
  "sku": "FMICPRO-SPONGE-002",
  "pl": "Prostokątna gąbka 22 × 12 cm ułatwia prowadzenie wzdłuż przetłoczeń drzwi. Zanim dotkniesz lakieru mikrofibrą, spłucz luźny piasek. Po myciu dokładnie wypłucz obie strony.",
  "en": "Use the 22 × 12 cm rectangular sponge along door contours. Rinse loose grit off the paint first and clean both faces after washing."
 },
 {
  "name": "Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 60x90 cm 840GSM",
  "sku": "FMICPRO-TOWEL-001",
  "pl": "Format 60 × 90 cm i gramatura 840 g/m² sprawdzą się przy osuszaniu większych paneli. Rozłóż ręcznik na umytym lakierze, zbierz wodę bez mocnego dociskania i odwieś do wyschnięcia.",
  "en": "Spread the 60 × 90 cm, 840 gsm towel over a freshly washed panel. Pick up water with light pressure and hang the towel to dry."
 },
 {
  "name": "Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 70x90 cm 620GSM",
  "sku": "FMICPRO-TOWEL-002",
  "pl": "Ręcznik 70 × 90 cm o gramaturze 620 g/m² można rozłożyć na szerokiej masce. Przy osuszaniu pionowych powierzchni złóż go tak, aby dolna krawędź nie dotykała podłoża.",
  "en": "The 70 × 90 cm, 620 gsm towel opens wide over a bonnet. Fold it for vertical panels to keep the lower edge away from the ground."
 },
 {
  "name": "Ręcznik z mikrofibry do osuszania lakieru FMIC.Pro 60x90 cm 900GSM",
  "sku": "FMICPRO-TOWEL-003",
  "pl": "Mikrofibra 900 g/m² w formacie 60 × 90 cm służy do zbierania wody po płukaniu nadwozia. Przy pracy na drzwiach kontroluj krawędzie ręcznika i zmień stronę, kiedy materiał nasiąknie.",
  "en": "Use this 60 × 90 cm, 900 gsm microfibre towel after rinsing the bodywork. Keep the edges clean and turn it over when saturated."
 },
 {
  "name": "Super miękka rękawica do mycia auta z siateczką FMIC.Pro 27x20 cm",
  "sku": "FMICPRO-WM-001",
  "pl": "Rękawica 27 × 20 cm łączy miękką powierzchnię z siateczką. Przed myciem delikatnego wykończenia sprawdź, która strona styka się z lakierem. Regularnie wypłukuj zabrudzenia z włókien.",
  "en": "The 27 × 20 cm mitt combines a soft surface and mesh. Check which face touches delicate paint and rinse trapped dirt from the fibres frequently."
 },
 {
  "name": "Mini rękawica z mikrofibry FMIC.Pro 15x15 cm",
  "sku": "FMICPRO-WM-002",
  "pl": "Mini rękawica 15 × 15 cm ułatwia mycie niewielkich powierzchni przy klamkach i lusterkach. Oddziel ją od akcesoriów do felg, aby nie przenieść pyłu hamulcowego na lakier.",
  "en": "The 15 × 15 cm mini mitt reaches small areas around door handles and mirrors. Keep it separate from wheel tools to avoid transferring brake dust."
 },
 {
  "name": "Rękawica do mycia auta z mikrofibry FMIC.Pro długie włosie 28×18 cm",
  "sku": "FMICPRO-WM-003",
  "pl": "Długie włosie rękawicy 28 × 18 cm dociera do zagłębień wokół listew. W trakcie mycia rozchylaj włókna pod strumieniem wody, aby usunąć drobiny zatrzymane przy ich nasadzie.",
  "en": "Long fibres on the 28 × 18 cm mitt reach recesses along trim. Separate the fibres under running water to release particles trapped at the base."
 },
 {
  "name": "Rękawica do mycia auta z mikrofibry FMIC.Pro krótkie włosie 28×18 cm",
  "sku": "FMICPRO-WM-004",
  "pl": "Wersja z krótkim włosiem ma wymiary 28 × 18 cm. Po myciu wstępnym rozprowadź szampon na panelu i prowadź rękawicę bez dociskania. Sprawdź czystość włókien przed kolejnym elementem.",
  "en": "This short-pile mitt measures 28 × 18 cm. After prewashing, glide it across the shampooed panel and check the fibres before moving on."
 },
 {
  "name": "Rękawica do mycia auta FMIC.Pro miękkie włosie",
  "sku": "FMICPRO-WM-005",
  "pl": "Miękką rękawicę do mycia nadwozia warto przeznaczyć wyłącznie do lakieru. Zacznij od górnych paneli, często płucz włosie, a do mocno zabrudzonych nadkoli użyj osobnego akcesorium.",
  "en": "Reserve the soft wash mitt for paintwork. Start at the top, rinse the pile regularly and use a separate tool for dirty wheel arches."
 }
];
export function suggestion(sku:string,name:string){
 const row=suggestions.find(r=>r.sku===sku&&r.name===name);
 return row?{pl:row.pl,en:row.en}:undefined;
}
