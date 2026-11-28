// Retail offer snapshots, not engineering approval. Currency PLN gross, shipping excluded.
export const AFTERMARKET_DATE='2026-11-28';
export type AftermarketQuote={brand:string;sku:string;priceGross:number;pack:number;url:string;evidence:string;note:string;status:'crossref'|'conflict'};
export const aftermarketQuotes:Record<string,AftermarketQuote>={
  "11121740065": {
    "brand": "ELRING",
    "sku": "802.820",
    "priceGross": 73.9,
    "pack": 1,
    "url": "https://motostacja.com/p/ELRING-802820/",
    "evidence": "https://motostacja.com/oe/11121740065/",
    "note": "Komplet 14 śrub M10×1,5×110, E12; zawartość podkładek sprawdzić.",
    "status": "crossref"
  },
  "07119963200": {
    "brand": "FA1",
    "sku": "047.810.100",
    "priceGross": 28.99,
    "pack": 100,
    "url": "https://www.autodoc.pl/czesci-zapasowe/oem/07119963200",
    "evidence": "https://motoplatforma.com/p13009,podkladka-pierscien-uszczelniajacy-14x18x1-5-aluminiowy-fischer-047-810.html",
    "note": "Aluminium 14×18×1,5, opakowanie 100 szt.",
    "status": "crossref"
  },
  "07119963151": {
    "brand": "FA1",
    "sku": "397.980-U-50",
    "priceGross": 37.99,
    "pack": 50,
    "url": "https://www.autodoc.pl/czesci-zapasowe/oem/07119963151",
    "evidence": "https://allegro.pl/produkt/podkladka-12x17x1-5-miedziana-50szt-3e5fc807-7e07-4ea6-88dd-f3074b72c390",
    "note": "Miedź 12×17×1,5, opakowanie 50 szt.; sprawdzić czy nie jest już w komplecie korka.",
    "status": "crossref"
  },
  "32411093596": {
    "brand": "ELRING",
    "sku": "804.980",
    "priceGross": 3.59,
    "pack": 1,
    "url": "https://www.autodoc.pl/czesci-zapasowe/oem/32411093596",
    "evidence": "https://www.autodoc.pl/czesci-zapasowe/oem/32411093596",
    "note": "Miedź ocynkowana 14×20×1,5; 4 szt. na przewód.",
    "status": "crossref"
  },
  "11137535106": {
    "brand": "FA1",
    "sku": "866.370.011",
    "priceGross": 4.15,
    "pack": 1,
    "url": "https://sklep.autopartner.pl/oem/11137535106",
    "evidence": "https://www.autoczescionline24.pl/oenumber/11137535106.html",
    "note": "Korek M12×1,5×16 z uszczelką; dodatkowa podkładka w katalogu może być nadmiarowa.",
    "status": "crossref"
  },
  "11341461405": {
    "brand": "FEBI",
    "sku": "01017",
    "priceGross": 399.5,
    "pack": 50,
    "url": "https://www.autodoc.pl/febi-bilstein/1865791",
    "evidence": "https://www.autodoc.pl/febi-bilstein/1865791",
    "note": "6 mm, trzy rowki; 7,99 zł/szt., oferta 50 szt. Potwierdzić geometrię na zaworze M54.",
    "status": "crossref"
  },
  "11211720633": {
    "brand": "FEBI",
    "sku": "33619",
    "priceGross": 51.17,
    "pack": 1,
    "url": "https://deler.pl/p/sruba-centrujaca-kolo-pasowe-wal-korbowy-febi-bilstein-33619",
    "evidence": "https://www.autodoc.parts/car-parts/oem/11211720633",
    "note": "Rozbieżność zastosowania: Inter Cars opisuje Opel/Saab. Nie doliczać bez potwierdzenia przez producenta.",
    "status": "conflict"
  }
};
