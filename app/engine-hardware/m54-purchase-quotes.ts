// Research snapshot, never an approved replacement/BOM. Retail displayed PLN treated as gross; verify VAT on invoice.
export const QUOTE_DATE='2026-11-28';
export type OeQuote={priceGross:number|null;pack:number|null;url:string;status:'listed'|'unavailable'};
export type IndustrialQuote={spec:string;priceGross:number;pack:number;url:string;match:'size'|'benchmark'};
export const oeQuotes:Record<string,OeQuote>={
  "11111740345": {
    "priceGross": 30.98,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "11111703878": {
    "priceGross": 12.84,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "07119904539": {
    "priceGross": 14.79,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "07119963200": {
    "priceGross": 5.73,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "11121726238": {
    "priceGross": 3.94,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "11117524470": {
    "priceGross": 6.42,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "11121726243": {
    "priceGross": 10.43,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "07129908132": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "unavailable"
  },
  "07129903135": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "unavailable"
  },
  "11111703836": {
    "priceGross": 17.58,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "07119905739": {
    "priceGross": 4.35,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2166-blok-silnika/vPD80320",
    "status": "listed"
  },
  "07119913975": {
    "priceGross": 37.91,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2167-skrzynia-korbowa-cylindelementy-dod/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11141744147": {
    "priceGross": 9.48,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2167-skrzynia-korbowa-cylindelementy-dod/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "13627545338": {
    "priceGross": 4.03,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2167-skrzynia-korbowa-cylindelementy-dod/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11111714541": {
    "priceGross": 14.04,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2167-skrzynia-korbowa-cylindelementy-dod/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119904517": {
    "priceGross": 4.03,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2167-skrzynia-korbowa-cylindelementy-dod/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07129904544": {
    "priceGross": 15.36,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2168-obudowa-skrzyni-lancuchowej/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119942283": {
    "priceGross": 5.11,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2168-obudowa-skrzyni-lancuchowej/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119900486": {
    "priceGross": 3.87,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2168-obudowa-skrzyni-lancuchowej/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119900487": {
    "priceGross": 5.11,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2168-obudowa-skrzyni-lancuchowej/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11137535106": {
    "priceGross": 14.79,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2187-miska-olejowaurz-do-pomoleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119963151": {
    "priceGross": 2.88,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2187-miska-olejowaurz-do-pomoleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11131740000": {
    "priceGross": 4.24,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2187-miska-olejowaurz-do-pomoleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11131435807": {
    "priceGross": 16.34,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2187-miska-olejowaurz-do-pomoleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11131435806": {
    "priceGross": 10.41,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2187-miska-olejowaurz-do-pomoleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121740065": {
    "priceGross": 214.66,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2169-elementy-dodatkowe-glowicy-cylindrow/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11127550856": {
    "priceGross": 5.73,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2169-elementy-dodatkowe-glowicy-cylindrow/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121726397": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2169-elementy-dodatkowe-glowicy-cylindrow/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11121720729": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2169-elementy-dodatkowe-glowicy-cylindrow/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11121720731": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2169-elementy-dodatkowe-glowicy-cylindrow/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "07129904553": {
    "priceGross": 3.47,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361748745": {
    "priceGross": 23.02,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361433513": {
    "priceGross": 31.18,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361438338": {
    "priceGross": 34.29,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361436272": {
    "priceGross": 11.67,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361436313": {
    "priceGross": 7.53,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "32416852469": {
    "priceGross": 36.54,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "32411093596": {
    "priceGross": 5.35,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2170-glowica-cylindrow-vanos/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121713264": {
    "priceGross": 40.39,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11617545279": {
    "priceGross": 3.47,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07129901481": {
    "priceGross": 10.34,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121718856": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "07119937293": {
    "priceGross": 2.24,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119919031": {
    "priceGross": 6.86,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11127568039": {
    "priceGross": 38.41,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121703712": {
    "priceGross": 15.78,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121733403": {
    "priceGross": 18.83,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121432349": {
    "priceGross": 18.83,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119904393": {
    "priceGross": 3.78,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121427243": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2213-glowica-cylindrowa/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11121738607": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2172-pokrywa-glowicy/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11127838077": {
    "priceGross": 10.29,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2172-pokrywa-glowicy/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11121738608": {
    "priceGross": 73.56,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2172-pokrywa-glowicy/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11241280833": {
    "priceGross": 10.29,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2178-korbowod-zespolu-korbowego/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11247589671": {
    "priceGross": 14.79,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2178-korbowod-zespolu-korbowego/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119934460": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2925-tlok-zespolu-korbowego/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "07119951480": {
    "priceGross": 8.63,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_1339-mechanizm-ster-lancuch-sterujacy-dolny/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11311748817": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_1339-mechanizm-ster-lancuch-sterujacy-dolny/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11311703718": {
    "priceGross": 100.75,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_1339-mechanizm-ster-lancuch-sterujacy-dolny/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119963418": {
    "priceGross": 3.68,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_1339-mechanizm-ster-lancuch-sterujacy-dolny/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119904525": {
    "priceGross": 5.44,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119904524": {
    "priceGross": 4.03,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11311736326": {
    "priceGross": 32.37,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361436675": {
    "priceGross": 10.72,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119900910": {
    "priceGross": 3.48,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119904526": {
    "priceGross": 5.38,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2171-mechanizm-ster-lancuch-sterwlot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11361432373": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2182-mechanizm-ster-lancuch-sterwylot/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11361432752": {
    "priceGross": 16.34,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2182-mechanizm-ster-lancuch-sterwylot/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119905391": {
    "priceGross": 13.06,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2868-doplyw-olejupompa-olejowa-z-napedem/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119905857": {
    "priceGross": 3.48,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2868-doplyw-olejupompa-olejowa-z-napedem/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11411703950": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2868-doplyw-olejupompa-olejowa-z-napedem/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "07119934625": {
    "priceGross": 3.81,
    "pack": 10,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2868-doplyw-olejupompa-olejowa-z-napedem/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11411722839": {
    "priceGross": 12.47,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2868-doplyw-olejupompa-olejowa-z-napedem/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119906675": {
    "priceGross": 12.65,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2201-doplyw-oleju-filtr-oleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "07119905696": {
    "priceGross": 17.42,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2201-doplyw-oleju-filtr-oleju/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11211720633": {
    "priceGross": null,
    "pack": null,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2877-naped-pasowy-amortyzator-drgan/i47644/sN/r2003/m09",
    "status": "unavailable"
  },
  "11231288660": {
    "priceGross": 45.07,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/diagram/11_2877-naped-pasowy-amortyzator-drgan/i47644/sN/r2003/m09",
    "status": "listed"
  },
  "11341461405": {
    "priceGross": 8.96,
    "pack": 1,
    "url": "https://www.bmwstore.pl/pl/katalog/produkt/1461405-grzybek-zaworu/i50101/sN",
    "status": "listed"
  }
};
export const industrialCandidates=new Set<string>(["07119905391","07119906675","07119905696","07119900486","07119900487","07119905739","07119904524","11121726397","11121720729","11121720731","11131740000","11131435807","11131435806","07119913975","11141744147","07119904525","11311736326","07119904526","07119904517"]);
export const industrialQuotes:Record<string,IndustrialQuote>={
  "07119904517": {
    "spec": "M6×12 DIN 6921",
    "priceGross": 119,
    "pack": 500,
    "url": "https://werdo.pl/pl/p/Sruba-kolnierz-DIN-6921-M6x12-10.9-OC-PL-500szt/15959",
    "match": "size"
  },
  "07119904524": {
    "spec": "M6×16 DIN 6921",
    "priceGross": 125.5,
    "pack": 500,
    "url": "https://werdo.pl/pl/p/Sruba-kolnierz-DIN-6921-M6x16-10.9-OC-PL-500szt/15960",
    "match": "size"
  },
  "07119904525": {
    "spec": "M6×40 DIN 6921",
    "priceGross": 77.4,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "size"
  },
  "07119905739": {
    "spec": "M8×20 DIN 6921",
    "priceGross": 93.6,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3043",
    "match": "benchmark"
  },
  "07119900486": {
    "spec": "M6×30 DIN 933",
    "priceGross": 86.1,
    "pack": 500,
    "url": "https://werdo.pl/pl/p/Sruba-szesciokatna-DIN-933-M6x30-10.9-OC-PL-500szt/22813",
    "match": "benchmark"
  },
  "11121726397": {
    "spec": "M6×50 DIN 6921",
    "priceGross": 89.8,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "07119905391": {
    "spec": "M8×60 DIN 6921",
    "priceGross": 176,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "11141744147": {
    "spec": "M8×35 DIN 6921",
    "priceGross": 115.4,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "07119906675": {
    "spec": "M8×70 DIN 931",
    "priceGross": 131,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/2960",
    "match": "size"
  },
  "07119905696": {
    "spec": "M8×100 DIN 931",
    "priceGross": 88.9,
    "pack": 100,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/2960",
    "match": "size"
  },
  "11131740000": {
    "spec": "M6×25 DIN 6921",
    "priceGross": 145.7,
    "pack": 500,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "07119900487": {
    "spec": "M6×60 DIN 6921",
    "priceGross": 101.9,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "11131435807": {
    "spec": "M6×60 DIN 6921",
    "priceGross": 101.9,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "07119913975": {
    "spec": "M6×30 DIN 6921",
    "priceGross": 165.9,
    "pack": 500,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  },
  "11311736326": {
    "spec": "M6×20 DIN 6921",
    "priceGross": 136.3,
    "pack": 500,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3043",
    "match": "benchmark"
  },
  "07119904526": {
    "spec": "M6×60 DIN 6921",
    "priceGross": 101.9,
    "pack": 200,
    "url": "https://werdo.pl/pl/c/10.9-ocynk-platkowy/3045",
    "match": "benchmark"
  }
};
