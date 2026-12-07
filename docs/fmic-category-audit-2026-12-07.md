# FMIC — audyt wszystkich rekordów, 2026-12-07

Read-only production snapshot: 133742 SKU; 388 occupied primary paths; 434 paths in navigation, all primary paths valid. 21 leaf paths without primary products (some populated through existing stainless shared membership). 123096 exact / 10646 normalized / 0 unresolved. 3362 blank source category; 138 explicit "Produkty bez kategorii". 5322 rows without feed images. 0 invalid prices. This validates structure, not every product's semantic placement or completeness against today's supplier website.

## Confirmed multi-category issue
The import retains the first Google product_type; previously additional tags were discarded. A single primary source path cannot reconstruct all FMIC storefront memberships. The parser now preserves category_paths and reports repeated tags; further evidence is needed before publishing any additional raw paths. Existing data are not mutated.
Reviewed oil->fuel paths for ordinary PTFE hose, PTFE Flex and PTFE fittings. No reverse mapping of fuel-specific kits and no overrides of manually assigned categories. All SKU, prices, stock and order identities remain unique. Oil-only generic adapters, rubber hoses, mounting parts, intercoolers etc. require membership review before global rule.
- Fuel PTFE hose: 6 direct + 26 oil records = 32 potential SKU before variant grouping. FMIC cached listing: 34. 
- Fuel PTFE Flex: 6 + 5 = 11 vs FMIC cached 52.
- Fuel PTFE fittings: 12 + 98 = 110 vs FMIC cached 118.
- Straight nipples: 5 fuel + 546 oil = 551 vs FMIC cached 737; no automatic broad transfer. 
- 45-degree nipples: 0 fuel + 78 oil vs FMIC cached 82; verify each SKU.
Counts from snapshots at different times are not equal to confirmed missing SKU counts. Fresh import and category-by-category SKU comparison against an authoritative multi-category export are required. 
Sources:
https://fmic.pl/uklad-paliwowy/przewody-paliwowe/przewody-teflonowe-ptfe
https://fmic.pl/uklad-paliwowy/przewody-paliwowe/przewody-ptfe-flex
https://fmic.pl/uklad-paliwowy/koncowki-paliwowe/ptfe
https://fmic.pl/uklad-paliwowy/nyple/nyple-proste
https://fmic.pl/uklad-paliwowy/nyple/nyple-45

## All occupied primary paths
Counts are raw SKU, not grouped cards. Inferred column flags empty or generic source, not a proven error.

| Primary path | SKU | Empty/generic source | No feed images |
|---|---:|---:|---:|
| Detailing → Akcesoria | 26 | 2 | 0 |
| Detailing → Akcesoria → Aplikatory | 13 | 2 | 0 |
| Detailing → Akcesoria → Opryskiwacze i pianownice | 7 | 0 | 0 |
| Detailing → Akcesoria → Pędzelki i szczotki | 23 | 0 | 0 |
| Detailing → Akcesoria → Płyny do prania mikrofibr | 8 | 0 | 0 |
| Detailing → Akcesoria → Ręczniki do osuszania | 12 | 3 | 0 |
| Detailing → Akcesoria → Rękawice i gąbki | 26 | 3 | 0 |
| Detailing → Akcesoria → Wiadra i separatory | 1 | 0 | 0 |
| Detailing → Chemia domowa | 12 | 0 | 0 |
| Detailing → Czyszczenie i pielęgnacja wnętrza | 8 | 1 | 0 |
| Detailing → Czyszczenie i pielęgnacja wnętrza → Perfumy i neutralizatory | 35 | 0 | 0 |
| Detailing → Czyszczenie i pielęgnacja wnętrza → Tapicerka skórzana | 104 | 0 | 0 |
| Detailing → Czyszczenie i pielęgnacja wnętrza → Tworzywa i gumy | 11 | 0 | 0 |
| Detailing → Felgi i opony → Czyszczenie opon | 3 | 0 | 0 |
| Detailing → Felgi i opony → Dressingi do opon | 7 | 2 | 0 |
| Detailing → Felgi i opony → Mycie felg | 9 | 1 | 0 |
| Detailing → Felgi i opony → Woski i powłoki do felg | 1 | 0 | 0 |
| Detailing → Metal i chrom | 5 | 1 | 0 |
| Detailing → Mycie samochodu → Mycie wstępne | 25 | 0 | 0 |
| Detailing → Mycie samochodu → Piany aktywne | 7 | 0 | 0 |
| Detailing → Mycie samochodu → Szampony | 12 | 2 | 0 |
| Detailing → Pielęgnacja szyb | 1 | 1 | 0 |
| Detailing → Pielęgnacja szyb → Mycie szyb | 7 | 1 | 0 |
| Detailing → Plastiki zewnętrzne i elementy gumowe → Pielęgnacja | 4 | 2 | 0 |
| Detailing → Plastiki zewnętrzne i elementy gumowe → Renowacja | 3 | 0 | 0 |
| Detailing → Polerowanie lakieru | 5 | 0 | 0 |
| Detailing → Polerowanie lakieru → Akcesoria polerskie | 9 | 7 | 0 |
| Detailing → Polerowanie lakieru → Futra polerskie | 6 | 3 | 0 |
| Detailing → Polerowanie lakieru → Pady polerskie | 28 | 7 | 0 |
| Detailing → Polerowanie lakieru → Pasty polerskie | 51 | 0 | 0 |
| Detailing → Pozostałe | 6 | 0 | 0 |
| Detailing → Przygotowanie lakieru | 3 | 3 | 0 |
| Detailing → Przygotowanie lakieru → Dekontaminacja lakieru | 16 | 0 | 0 |
| Detailing → Przygotowanie lakieru → Glinki i lubrykanty | 6 | 0 | 0 |
| Detailing → Zabezpieczenie lakieru → Powłoki ceramiczne i kwarcowe | 2 | 2 | 0 |
| Detailing → Zabezpieczenie lakieru → Quick detailery | 14 | 1 | 0 |
| Detailing → Zabezpieczenie lakieru → Woski i sealanty | 19 | 6 | 0 |
| Detailing → Zestawy kosmetyków → Zestawy do czyszczenia i pielęgnacji wnętrza | 2 | 0 | 0 |
| Detailing → Zestawy kosmetyków → Zestawy do polerowania lakieru | 9 | 0 | 0 |
| Detailing → Zestawy kosmetyków → Zestawy startowe | 2 | 0 | 0 |
| Elektronika | 5 | 0 | 0 |
| Elektronika → Akumulatory | 11 | 0 | 0 |
| Elektronika → Alternatory | 17 | 0 | 0 |
| Elektronika → CANchecked → Akcesoria | 51 | 0 | 0 |
| Elektronika → CANchecked → Czujniki | 1 | 0 | 0 |
| Elektronika → CANchecked → Urządzenia pomiarowe | 178 | 0 | 0 |
| Elektronika → Ecumaster | 2 | 0 | 0 |
| Elektronika → Ecumaster → Czujniki i akcesoria | 107 | 0 | 6 |
| Elektronika → Ecumaster → Ecumaster EMU, DET3 i PMU | 42 | 0 | 0 |
| Elektronika → Ecumaster → Klawisze | 155 | 0 | 0 |
| Elektronika → Ecumaster → Przejściówki P&P ECUMASTER | 20 | 0 | 0 |
| Elektronika → Ecumaster → Urządzenia dodatkowe | 13 | 0 | 0 |
| Elektronika → Oświetlenie | 10 | 0 | 0 |
| Elektronika → SimRacing → Akcesoria | 58 | 0 | 0 |
| Elektronika → SimRacing → Bazy kierownic | 7 | 0 | 0 |
| Elektronika → SimRacing → Hamulce ręczne | 4 | 0 | 0 |
| Elektronika → SimRacing → Kierownice i huby | 42 | 0 | 0 |
| Elektronika → SimRacing → Pedały | 23 | 0 | 0 |
| Elektronika → SimRacing → Shiftery | 4 | 0 | 0 |
| Elektronika → SimRacing → Systemy wibracji | 3 | 0 | 0 |
| Elektronika → SimRacing → Uchwyty i mocowania | 13 | 0 | 0 |
| Elektronika → Urządzenia pomiarowe | 9 | 0 | 0 |
| Elektronika → Wskaźniki | 148 | 1 | 0 |
| Elektronika → Wskaźniki → Akcesoria | 25 | 0 | 0 |
| Elektronika → Wskaźniki → Czujniki | 78 | 1 | 1 |
| Elektronika → Wtyczki | 18 | 0 | 0 |
| Elektronika → Zawory EBC i N75 | 6 | 6 | 0 |
| Elektronika → Zawory EBC i N75 → Akcesoria | 17 | 0 | 0 |
| Elektronika → Zawory EBC i N75 → Zawory | 11 | 0 | 0 |
| Elektronika → Zestawy AFR | 23 | 0 | 0 |
| Hamulce i koła | 10 | 0 | 0 |
| Hamulce i koła → Big Brake Kits | 4 | 0 | 0 |
| Hamulce i koła → Dystanse kół | 8796 | 0 | 0 |
| Hamulce i koła → Felgi | 1 | 0 | 0 |
| Hamulce i koła → Hydrauliczny ręczny | 66 | 0 | 0 |
| Hamulce i koła → Klocki hamulcowe | 378 | 0 | 0 |
| Hamulce i koła → Korektory siły hamowania | 5 | 0 | 0 |
| Hamulce i koła → Nakrętki i śruby koła | 156 | 0 | 0 |
| Hamulce i koła → Opony | 8 | 0 | 0 |
| Hamulce i koła → Pedalbox | 49 | 0 | 0 |
| Hamulce i koła → Pompy hamulcowe | 31 | 0 | 0 |
| Hamulce i koła → Pozostałe | 31 | 5 | 0 |
| Hamulce i koła → Przewody hamulcowe HEL | 77266 | 0 | 4723 |
| Hamulce i koła → Tarcze hamulcowe | 137 | 0 | 0 |
| Hamulce i koła → Zaciski hamulcowe | 663 | 0 | 0 |
| Napęd i zawieszenie | 349 | 0 | 3 |
| Napęd i zawieszenie → Adaptery skrzyni biegów | 11 | 0 | 0 |
| Napęd i zawieszenie → Amortyzatory i sprężyny | 451 | 329 | 2 |
| Napęd i zawieszenie → Części skrzyni biegów | 1 | 1 | 0 |
| Napęd i zawieszenie → Dyferencjały Winters | 114 | 5 | 0 |
| Napęd i zawieszenie → Elementy poliuretanowe | 2315 | 0 | 0 |
| Napęd i zawieszenie → Elementy układu kierowniczego | 4 | 4 | 0 |
| Napęd i zawieszenie → Mechanizmy różnicowe | 70 | 0 | 0 |
| Napęd i zawieszenie → Mocowania amortyzatorów | 6 | 6 | 0 |
| Napęd i zawieszenie → Półosie i przeguby | 8 | 8 | 0 |
| Napęd i zawieszenie → Rozpórki i usztywnienia | 140 | 0 | 0 |
| Napęd i zawieszenie → Short shifter | 2177 | 0 | 0 |
| Napęd i zawieszenie → Sprzęgło | 164 | 159 | 2 |
| Napęd i zawieszenie → Sprzęgło → Clutch bearings | 11 | 1 | 0 |
| Napęd i zawieszenie → Sprzęgło → Clutch installation kits | 33 | 0 | 0 |
| Napęd i zawieszenie → Sprzęgło → Dociski sprzęgła | 2 | 0 | 0 |
| Napęd i zawieszenie → Sprzęgło → Koła zamachowe | 236 | 214 | 11 |
| Napęd i zawieszenie → Sprzęgło → Przewody sprzęgła | 2094 | 25 | 0 |
| Napęd i zawieszenie → Sprzęgło → Tarcze sprzęgła | 6 | 0 | 2 |
| Napęd i zawieszenie → Sprzęgło → Zestawy sprzęgła | 5245 | 2326 | 65 |
| Napęd i zawieszenie → Śruby i akcesoria | 3 | 3 | 0 |
| Napęd i zawieszenie → Śruby i akcesoria → Camber Bolt | 5 | 0 | 0 |
| Napęd i zawieszenie → Stabilizatory | 324 | 0 | 0 |
| Napęd i zawieszenie → Wahacze regulowane i drążki | 52 | 34 | 0 |
| Napęd i zawieszenie → Wahacze regulowane i drążki → Drążki | 48 | 0 | 0 |
| Napęd i zawieszenie → Wahacze regulowane i drążki → Hicas lock kit | 4 | 0 | 0 |
| Napęd i zawieszenie → Wahacze regulowane i drążki → Końcówki kierownicze | 10 | 0 | 0 |
| Napęd i zawieszenie → Wahacze regulowane i drążki → Wahacze | 167 | 0 | 0 |
| Napęd i zawieszenie → Zawieszenie gwintowane | 715 | 8 | 5 |
| Napęd i zawieszenie → Zestawy skrętu | 44 | 1 | 0 |
| Napęd i zawieszenie → Zestawy skrętu → Akcesoria | 11 | 0 | 0 |
| Napęd i zawieszenie → Zwrotnice | 5 | 5 | 0 |
| Pozostałe | 5 | 3 | 2 |
| Pozostałe → Air Jacks | 17 | 0 | 0 |
| Pozostałe → Akcesoria warsztatowe | 24 | 10 | 0 |
| Pozostałe → Bash bar | 16 | 0 | 0 |
| Pozostałe → Części nadwozia | 202 | 0 | 0 |
| Pozostałe → Części OEM | 6 | 0 | 0 |
| Pozostałe → Części OEM → Czujniki i elektronika | 2 | 0 | 1 |
| Pozostałe → Części OEM → Elementy silnika | 9 | 0 | 1 |
| Pozostałe → Części OEM → Śruby i podkładki | 16 | 0 | 0 |
| Pozostałe → Części OEM → Układ chłodzenia | 12 | 0 | 0 |
| Pozostałe → Części OEM → Układ napędowy | 5 | 0 | 1 |
| Pozostałe → Części OEM → Układ rozrządu | 11 | 0 | 0 |
| Pozostałe → Części OEM → Układ smarowania | 5 | 0 | 0 |
| Pozostałe → Części OEM → Uszczelki i uszczelniacze | 55 | 0 | 0 |
| Pozostałe → Oleje i płyny | 1 | 0 | 0 |
| Pozostałe → Oleje i płyny → Dodatki | 99 | 0 | 0 |
| Pozostałe → Oleje i płyny → Oleje do silników 2T | 3 | 0 | 0 |
| Pozostałe → Oleje i płyny → Oleje do zawieszenia | 3 | 0 | 0 |
| Pozostałe → Oleje i płyny → Oleje przekładniowe | 47 | 0 | 0 |
| Pozostałe → Oleje i płyny → Oleje silnikowe | 88 | 0 | 0 |
| Pozostałe → Oleje i płyny → Płyny chłodnicze | 2 | 0 | 0 |
| Pozostałe → Oleje i płyny → Płyny hamulcowe | 5 | 0 | 0 |
| Pozostałe → Oleje i płyny → Płyny wspomagania | 1 | 0 | 0 |
| Pozostałe → Oleje i płyny → Smary i oleje montażowe | 16 | 0 | 0 |
| Pozostałe → Podłoga modułowa | 19 | 0 | 0 |
| Pozostałe → Rękawiczki ochronne | 3 | 3 | 0 |
| Pozostałe → Upominki i gadżety | 145 | 0 | 2 |
| Pozostałe → Wycieraczki samochodowe → Uniwersalne | 23 | 0 | 0 |
| Pozostałe → Zapinki i podkładki | 35 | 0 | 0 |
| Pozostałe → Złączki i uszczelnienia | 7 | 7 | 0 |
| Silnik i turbo | 3 | 0 | 0 |
| Silnik i turbo → Elementy głowicy | 2 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Popychacze zaworowe | 8 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Prowadnice zaworów | 42 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Talerzyki i sprężynki | 238 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Uszczelniacze zaworowe | 13 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Zamki zaworowe | 14 | 0 | 0 |
| Silnik i turbo → Elementy głowicy → Zawory | 195 | 0 | 0 |
| Silnik i turbo → Flansze EGR | 72 | 1 | 0 |
| Silnik i turbo → Koła pasowe | 49 | 0 | 0 |
| Silnik i turbo → Kółka kompresora | 12 | 0 | 0 |
| Silnik i turbo → Kute korbowody | 574 | 0 | 0 |
| Silnik i turbo → Kute tłoki | 1434 | 26 | 189 |
| Silnik i turbo → Kute wały i podpory wału | 21 | 0 | 0 |
| Silnik i turbo → Panewki | 1224 | 1 | 187 |
| Silnik i turbo → Pokrywy zaworów | 23 | 0 | 0 |
| Silnik i turbo → Rozrząd → Kółka rozrządu | 12 | 0 | 0 |
| Silnik i turbo → Rozrząd → Paski rozrządu | 9 | 4 | 0 |
| Silnik i turbo → Rozrząd → Wałki rozrządu | 358 | 0 | 0 |
| Silnik i turbo → Silniki | 2 | 0 | 0 |
| Silnik i turbo → Śruby i szpilki ARP | 429 | 3 | 0 |
| Silnik i turbo → Tuleje i pierścienie tłokowe → Pierścienie tłokowe | 23 | 0 | 0 |
| Silnik i turbo → Tuleje i pierścienie tłokowe → Tuleje tłokowe | 55 | 0 | 0 |
| Silnik i turbo → Turbosprężarki | 6 | 0 | 0 |
| Silnik i turbo → Turbosprężarki → Aktuatory | 147 | 11 | 8 |
| Silnik i turbo → Turbosprężarki → CHRA | 27 | 0 | 0 |
| Silnik i turbo → Turbosprężarki → Dodatki | 118 | 16 | 14 |
| Silnik i turbo → Turbosprężarki → Flansze i uszczelki | 131 | 27 | 25 |
| Silnik i turbo → Turbosprężarki → Muszle wydechowe | 160 | 11 | 2 |
| Silnik i turbo → Turbosprężarki → SuperCore | 148 | 0 | 0 |
| Silnik i turbo → Turbosprężarki → Turbosprężarki dedykowane | 51 | 0 | 0 |
| Silnik i turbo → Turbosprężarki → Turbosprężarki tuningowe | 841 | 1 | 0 |
| Silnik i turbo → Układ zapłonowy | 48 | 0 | 0 |
| Silnik i turbo → Układ zapłonowy → Kable i wiązki | 1 | 0 | 0 |
| Silnik i turbo → Układ zapłonowy → Świece zapłonowe | 62 | 0 | 7 |
| Silnik i turbo → Uszczelki głowicy i silnika | 1802 | 0 | 1 |
| Układ chłodzenia | 3 | 0 | 0 |
| Układ chłodzenia → Adaptery pod czujniki | 37 | 0 | 0 |
| Układ chłodzenia → Adaptery układu smarowania | 1 | 0 | 0 |
| Układ chłodzenia → Bagnety oleju | 3 | 0 | 0 |
| Układ chłodzenia → Chłodnice oleju | 3 | 3 | 0 |
| Układ chłodzenia → Chłodnice oleju → Dedykowane | 125 | 0 | 0 |
| Układ chłodzenia → Chłodnice oleju → Mocowania | 3 | 0 | 0 |
| Układ chłodzenia → Chłodnice oleju → Nyple do chłodnic | 7 | 0 | 0 |
| Układ chłodzenia → Chłodnice oleju → Przekładniowe | 13 | 4 | 0 |
| Układ chłodzenia → Chłodnice oleju → Uniwersalne | 154 | 0 | 0 |
| Układ chłodzenia → Chłodnice wody | 266 | 2 | 0 |
| Układ chłodzenia → Filtry oleju | 8 | 8 | 1 |
| Układ chłodzenia → Intercoolery → Orurowania dedykowane | 1 | 0 | 0 |
| Układ chłodzenia → Intercoolery → Uniwersalne intercoolery | 5 | 0 | 0 |
| Układ chłodzenia → Końcówki olejowe → Klucze nastawne | 15 | 0 | 0 |
| Układ chłodzenia → Końcówki olejowe → PTFE | 98 | 0 | 0 |
| Układ chłodzenia → Końcówki olejowe → Push On | 35 | 0 | 0 |
| Układ chłodzenia → Końcówki olejowe → Swivel | 133 | 0 | 0 |
| Układ chłodzenia → Korki i termostaty wody | 70 | 0 | 0 |
| Układ chłodzenia → Magnetyczne korki spływu oleju | 46 | 0 | 0 |
| Układ chłodzenia → Miski i pompy olejowe | 16 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe | 3 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Banjo | 69 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Korki, zatyczki i nakrętki | 87 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Nyple 45° | 78 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Nyple 90° | 96 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Nyple do spawania | 25 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Nyple proste | 546 | 0 | 0 |
| Układ chłodzenia → Nyple olejowe → Nyple trójniki | 68 | 0 | 0 |
| Układ chłodzenia → Obudowy filtra oleju | 19 | 0 | 0 |
| Układ chłodzenia → Podstawki, korki i termostaty oleju | 104 | 0 | 1 |
| Układ chłodzenia → Pompy elektryczne | 23 | 0 | 0 |
| Układ chłodzenia → Przewody olejowe → Mocowania przewodów | 26 | 0 | 0 |
| Układ chłodzenia → Przewody olejowe → Przewody gumowe | 29 | 0 | 0 |
| Układ chłodzenia → Przewody olejowe → Przewody PTFE | 26 | 0 | 0 |
| Układ chłodzenia → Przewody olejowe → Przewody PTFE Flex | 5 | 0 | 0 |
| Układ chłodzenia → Przewody silikonowe | 338 | 16 | 1 |
| Układ chłodzenia → Regulator ciśnienia oleju | 13 | 2 | 0 |
| Układ chłodzenia → Wentylatory | 1 | 0 | 0 |
| Układ chłodzenia → Wentylatory → Akcesoria | 16 | 0 | 0 |
| Układ chłodzenia → Wentylatory → Dedykowane | 33 | 0 | 0 |
| Układ chłodzenia → Wentylatory → Ssące | 66 | 0 | 0 |
| Układ chłodzenia → Wentylatory → Tłoczące | 39 | 0 | 0 |
| Układ chłodzenia → Zbiorniczki płynu | 65 | 0 | 0 |
| Układ dolotowy | 11 | 0 | 0 |
| Układ dolotowy → Blow off | 25 | 7 | 1 |
| Układ dolotowy → Blow off → Adaptery Blow off | 30 | 3 | 1 |
| Układ dolotowy → Blow off → Akcesoria | 158 | 16 | 5 |
| Układ dolotowy → Blow off → Blow offy dedykowane | 158 | 0 | 2 |
| Układ dolotowy → Blow off → Blow offy uniwersalne | 101 | 0 | 2 |
| Układ dolotowy → Filtry powietrza | 3 | 3 | 0 |
| Układ dolotowy → Filtry powietrza → Akcesoria | 22 | 0 | 0 |
| Układ dolotowy → Filtry powietrza → Dedykowane zestawy dolotowe | 627 | 2 | 0 |
| Układ dolotowy → Filtry powietrza → Filterki odmy | 16 | 0 | 0 |
| Układ dolotowy → Filtry powietrza → Filtry motocyklowe | 23 | 0 | 0 |
| Układ dolotowy → Filtry powietrza → Filtry stożkowe | 321 | 0 | 1 |
| Układ dolotowy → Filtry powietrza → Sportowe wkładki powietrza | 2653 | 0 | 0 |
| Układ dolotowy → Intercooler | 1 | 0 | 0 |
| Układ dolotowy → Intercooler → Intercoolery dedykowane | 384 | 0 | 12 |
| Układ dolotowy → Intercooler → Orurowania dedykowane | 120 | 0 | 2 |
| Układ dolotowy → Intercooler → Rdzenie intercoolera | 26 | 0 | 0 |
| Układ dolotowy → Intercooler → Uniwersalne | 114 | 0 | 0 |
| Układ dolotowy → Intercooler → Zestawy montażowe | 694 | 0 | 0 |
| Układ dolotowy → Kolanka i rury aluminiowe → Kolanka aluminiowe | 560 | 0 | 0 |
| Układ dolotowy → Kolanka i rury aluminiowe → Łączniki silikonów | 121 | 0 | 0 |
| Układ dolotowy → Kolanka i rury aluminiowe → Redukcje aluminiowe | 30 | 0 | 0 |
| Układ dolotowy → Kolanka i rury aluminiowe → Rury aluminiowe | 92 | 0 | 0 |
| Układ dolotowy → Kolanka i rury aluminiowe → Trójniki aluminiowe T-piece | 48 | 0 | 0 |
| Układ dolotowy → Kolanka i rury nierdzewne → Kolanka nierdzewne | 14 | 0 | 0 |
| Układ dolotowy → Kolanka i rury nierdzewne → Redukcje nierdzewne | 14 | 0 | 0 |
| Układ dolotowy → Kolanka i rury nierdzewne → Rury nierdzewne | 27 | 0 | 0 |
| Układ dolotowy → Kolanka i rury nierdzewne → Spawane kolanka nierdzewne | 51 | 0 | 0 |
| Układ dolotowy → Kolektory ssące | 65 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Hump | 46 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka redukcyjne 23° | 222 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka redukcyjne 45° | 580 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka redukcyjne 67° | 212 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka redukcyjne 90° | 483 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 135° | 42 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 180° | 44 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 23° | 113 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 45° | 123 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 67° | 104 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Kolanka silikonowe 90° | 107 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Proste łączniki silikonowe | 1177 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Proste redukcje silikonowe | 473 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Przewody podciśnienia | 107 | 1 | 0 |
| Układ dolotowy → Łączniki silikonowe → Rury silikonowe 1m | 138 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Trójniki silikonowe T-Piece | 70 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Zatyczki do króćców podciśnienia | 30 | 0 | 0 |
| Układ dolotowy → Łączniki silikonowe → Zestawy dedykowane | 261 | 0 | 1 |
| Układ dolotowy → MBC i akcesoria | 21 | 0 | 0 |
| Układ dolotowy → Nitro NX → Akcesoria | 118 | 0 | 0 |
| Układ dolotowy → Nitro NX → Nitro łączniki i adaptery | 23 | 0 | 0 |
| Układ dolotowy → Nitro NX → Przewody Nitro | 2 | 0 | 0 |
| Układ dolotowy → Nitro NX → Stacje uzupełniania | 1 | 0 | 0 |
| Układ dolotowy → Nitro NX → Zestawy Nitro Carbureted | 4 | 0 | 0 |
| Układ dolotowy → Nitro NX → Zestawy Nitro Diesel | 3 | 0 | 0 |
| Układ dolotowy → Nitro NX → Zestawy Nitro do motocykli | 2 | 0 | 0 |
| Układ dolotowy → Nitro NX → Zestawy Nitro EFI | 39 | 0 | 0 |
| Układ dolotowy → Obejmy → Inne | 14 | 0 | 0 |
| Układ dolotowy → Obejmy → Obejmy Constant Tension | 15 | 0 | 0 |
| Układ dolotowy → Obejmy → Obejmy mini SGB | 18 | 0 | 0 |
| Układ dolotowy → Obejmy → Obejmy SGB | 14 | 0 | 0 |
| Układ dolotowy → Obejmy → Obejmy ślimakowe | 40 | 0 | 0 |
| Układ dolotowy → Obejmy → Obejmy T-Clamp | 35 | 0 | 0 |
| Układ dolotowy → Obejmy → Opaski na bandaż | 5 | 0 | 0 |
| Układ dolotowy → Oil catch tank | 222 | 0 | 1 |
| Układ dolotowy → Oil catch tank → Akcesoria | 26 | 2 | 0 |
| Układ dolotowy → Przepustnice | 15 | 0 | 0 |
| Układ dolotowy → Zestawy wtrysku wody i metanolu → Akcesoria | 24 | 0 | 0 |
| Układ dolotowy → Zestawy wtrysku wody i metanolu → Zestawy | 15 | 0 | 0 |
| Układ paliwowy | 2 | 0 | 0 |
| Układ paliwowy → Filtry paliwa | 110 | 0 | 0 |
| Układ paliwowy → Filtry paliwa → Akcesoria | 7 | 0 | 0 |
| Układ paliwowy → Filtry paliwa → Mocowania | 23 | 0 | 0 |
| Układ paliwowy → Filtry paliwa → Wkłady filtrów | 24 | 1 | 0 |
| Układ paliwowy → Końcówki paliwowe | 1 | 0 | 0 |
| Układ paliwowy → Końcówki paliwowe → Klucze nastawne | 2 | 0 | 0 |
| Układ paliwowy → Końcówki paliwowe → PTFE | 12 | 0 | 0 |
| Układ paliwowy → Końcówki paliwowe → Push On | 3 | 0 | 0 |
| Układ paliwowy → Listwy paliwowe | 200 | 15 | 0 |
| Układ paliwowy → Nyple → Korki, zatyczki i nakrętki | 4 | 0 | 0 |
| Układ paliwowy → Nyple → Nyple 90° | 1 | 0 | 0 |
| Układ paliwowy → Nyple → Nyple do spawania | 12 | 0 | 0 |
| Układ paliwowy → Nyple → Nyple proste | 5 | 0 | 0 |
| Układ paliwowy → Nyple → Nyple specjalistyczne | 25 | 0 | 0 |
| Układ paliwowy → Pompy paliwa | 8 | 0 | 0 |
| Układ paliwowy → Pompy paliwa → Akcesoria | 113 | 0 | 1 |
| Układ paliwowy → Pompy paliwa → Dedykowane pompy paliwa | 239 | 0 | 2 |
| Układ paliwowy → Pompy paliwa → Mocowania | 130 | 0 | 0 |
| Układ paliwowy → Pompy paliwa → Uniwersalne pompy paliwa | 89 | 0 | 1 |
| Układ paliwowy → Pozostałe | 51 | 0 | 0 |
| Układ paliwowy → Przewody paliwowe | 1 | 0 | 0 |
| Układ paliwowy → Przewody paliwowe → Mocowania przewodów | 3 | 0 | 0 |
| Układ paliwowy → Przewody paliwowe → Przewody gumowe | 17 | 0 | 0 |
| Układ paliwowy → Przewody paliwowe → Przewody PTFE Flex | 6 | 0 | 0 |
| Układ paliwowy → Przewody paliwowe → Przewody teflonowe PTFE | 6 | 0 | 0 |
| Układ paliwowy → Regulatory ciśnienia paliwa → Adaptery regulatora | 22 | 0 | 0 |
| Układ paliwowy → Regulatory ciśnienia paliwa → Akcesoria | 17 | 3 | 0 |
| Układ paliwowy → Regulatory ciśnienia paliwa → Regulatory ciśnienia paliwa | 90 | 0 | 0 |
| Układ paliwowy → Regulatory ciśnienia paliwa → Wskaźniki regulatora | 15 | 0 | 0 |
| Układ paliwowy → Swirl Poty | 38 | 0 | 0 |
| Układ paliwowy → Swirl Poty → Akcesoria | 10 | 0 | 0 |
| Układ paliwowy → Tłumiki pulsacji ciśnienia | 10 | 0 | 0 |
| Układ paliwowy → Wtryskiwacze | 22 | 14 | 4 |
| Układ paliwowy → Wtryskiwacze → Wtryskiwacze dedykowane | 375 | 0 | 0 |
| Układ paliwowy → Wtryskiwacze → Wtryskiwacze uniwersalne | 63 | 0 | 0 |
| Układ paliwowy → Zbiorniki paliwa | 52 | 0 | 0 |
| Układ paliwowy → Zbiorniki paliwa → Akcesoria | 65 | 0 | 0 |
| Układ wydechowy | 1 | 0 | 0 |
| Układ wydechowy → Downpipe | 1036 | 1 | 0 |
| Układ wydechowy → Elektroniczne systemy wydechowe | 1 | 0 | 0 |
| Układ wydechowy → Flansze i uszczelki | 40 | 8 | 0 |
| Układ wydechowy → Katalizatory | 9 | 0 | 0 |
| Układ wydechowy → Katalizatory → Benzyna | 32 | 0 | 0 |
| Układ wydechowy → Katalizatory → Diesel | 42 | 0 | 0 |
| Układ wydechowy → Katalizatory → Sportowe | 142 | 0 | 0 |
| Układ wydechowy → Kolanka i rury nierdzewne | 1 | 0 | 0 |
| Układ wydechowy → Kolanka i rury nierdzewne → Akcesoria | 12 | 0 | 0 |
| Układ wydechowy → Kolanka i rury nierdzewne → Pręty nierdzewne | 3 | 0 | 0 |
| Układ wydechowy → Kolanka i rury nierdzewne → Redukcje nierdzewne | 1 | 0 | 0 |
| Układ wydechowy → Kolektory wydechowe | 1 | 0 | 0 |
| Układ wydechowy → Kolektory wydechowe → Elementy kolektora wydechowego | 12 | 0 | 0 |
| Układ wydechowy → Kolektory wydechowe → Kolektory wydechowe nierdzewne | 59 | 0 | 0 |
| Układ wydechowy → Kolektory wydechowe → Kolektory wydechowe żeliwne | 11 | 0 | 0 |
| Układ wydechowy → Kompletne układy wydechowe | 221 | 4 | 0 |
| Układ wydechowy → Końcówki wydechowe | 295 | 0 | 0 |
| Układ wydechowy → Łączniki elastyczne wydechu | 64 | 0 | 0 |
| Układ wydechowy → Obejmy i złącza | 47 | 0 | 0 |
| Układ wydechowy → Pozostałe | 9 | 0 | 0 |
| Układ wydechowy → Przepustnica wydechu | 26 | 1 | 0 |
| Układ wydechowy → Termoizolacja → Bandaże termoizolacyjne | 74 | 0 | 0 |
| Układ wydechowy → Termoizolacja → Koce i osłony termiczne | 78 | 0 | 0 |
| Układ wydechowy → Termoizolacja → Maty i taśmy termoizolacyjne | 82 | 0 | 0 |
| Układ wydechowy → Termoizolacja → Pozostałe | 17 | 0 | 0 |
| Układ wydechowy → Termoizolacja → Rękawy termoizolacyjne | 87 | 0 | 0 |
| Układ wydechowy → Tłumiki sportowe | 5 | 5 | 0 |
| Układ wydechowy → Tłumiki sportowe → Tłumiki aktywne | 29 | 0 | 0 |
| Układ wydechowy → Tłumiki sportowe → Tłumiki dedykowane | 1048 | 1 | 3 |
| Układ wydechowy → Tłumiki sportowe → Tłumiki przelotowe | 45 | 2 | 0 |
| Układ wydechowy → Tulejki, adaptery i nakrętki | 13 | 0 | 0 |
| Układ wydechowy → V-Band | 27 | 0 | 0 |
| Układ wydechowy → Wastegate | 8 | 8 | 1 |
| Układ wydechowy → Wastegate → Akcesoria | 129 | 49 | 17 |
| Układ wydechowy → Wastegate → Sprężyny | 24 | 0 | 0 |
| Układ wydechowy → Wastegate → Zawory Wastegate | 111 | 0 | 1 |
| Układ wydechowy → X-Pipe i Y-Pipe | 20 | 2 | 0 |
| Wyposażenie wnętrza i kierowcy → Akcesoria | 3 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Dywaniki welurowe | 52 | 0 | 1 |
| Wyposażenie wnętrza i kierowcy → Fotele i mocowania | 2 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Fotele i mocowania → Fotele | 23 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Fotele i mocowania → Mocowania | 83 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Gałki zmiany biegów | 22 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Gaśnice i systemy gaśnicze | 2 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Kierownice, naby i rozpinki | 75 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Kołnierze | 6 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Maty i koszyki akustyczne | 10 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Odzież kierowcy FIA → Bielizna | 22 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Odzież kierowcy FIA → Buty | 6 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Odzież kierowcy FIA → Kombinezony | 7 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Odzież kierowcy FIA → Kominiarki | 16 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Odzież kierowcy FIA → Rękawice | 10 | 0 | 0 |
| Wyposażenie wnętrza i kierowcy → Pasy bezpieczeństwa | 32 | 1 | 0 |
| Wyposażenie wnętrza i kierowcy → Włączniki i panele | 11 | 0 | 0 |
