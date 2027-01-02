# QA Regression
2026-11-26 | zestaw startowy do wykonania
| ID | Given / When / Then | Wynik |
|---|---|---|
| CAT-01 | Widoczny PRISM RPM-00031 / wyszukaj PRISM lub SKU / wynik z poprawną kartą | NOT RUN E2E |
| CAT-02 | Kategoria Kute korbowody / producent PRISM i 135 mm / pasujące wyniki, zgodne liczniki | NOT RUN E2E |
| CAT-03 | Manual i FMIC / cena rosnąco, malejąco i dalsza strona / globalna kolejność, brak duplikatów | NOT RUN |
| CAT-04 | Ukryta oferta w fixture / wyszukaj i otwórz PDP / brak publicznej oferty | NOT RUN |
| PDP-01 | Manual, FMIC i konfigurowalny kolektor / otwórz PDP / poprawna galeria, cena, parametry, warianty | NOT RUN |
| CART-01 | Oba źródła / dodaj pozycje / poprawne identyfikatory, cena, ilości, stan po odświeżeniu | NOT RUN |
| ORD-01 | Koszyk mieszany na fixture / finalizacja / walidacja źródła, ceny i idempotencji, bez skutków zewnętrznych | BLOCKED — wspólny checkout do implementacji |
| UI-01 | Mobile/tablet/desktop, PL/EN / menu, filtry, nawigacja / brak migania, overflow i błędów konsoli | NOT RUN |
| PERF-01 | Porównywalne dane / npm run fmic:benchmark / cold/warm, czas, bytes, liczba wyników | NOT RUN dla aktualnego HEAD |

| RWD-01 | Zmieniony widok / 360×800 i 390×844 / poprawny layout i dotyk | NOT RUN |
| RWD-02 | Zmieniony widok / 768×1024 i 1024×768 / poprawny layout w obu orientacjach | NOT RUN |
| RWD-03 | Zmieniony widok / 1280×800 i 1920×1080 / poprawny layout, mysz i klawiatura | NOT RUN |
| RWD-04 | Zmiana layoutu / resize wokół breakpointów / bez utraty stanu i overflow | NOT RUN |

[Matryca RWD](responsive-testing.md).

## Istniejące dowody
- 2026-11-25: celowane zapytanie odczytowe PostgreSQL zwróciło RPM-00031, PRISM, 135 mm, 2100 PLN i available=true. PASS dla tego zapytania; nie jest testem API, UI ani pełnego listingu.
- 2026-11-26: Render deploy dep-dc3tri3bc2fs738vs4ug, commit 83000d99, status live. Potwierdza deployment, nie E2E.
- Polecenia projektu: npm test, npm run typecheck, npm run build; wydajność npm run fmic:benchmark. Wyniki zapisuj z SHA, środowiskiem i dowodem. Nie uruchamiaj prawdziwych zamówień, płatności ani e-maili bez osobnej zgody.

## FMIC — automatyczna publikacja i zasoby (2026-11-26)
| DESC-01 | Dokładny SKU/MPN/nazwa/URL, niepusta marka źródła / pobierz / automat publikuje wyłącznie zgodny opis | NOT RUN |
| DESC-02 | Sprzeczna marka lub tożsamość, ręczny zapis/wycofanie, review / automat / brak publikacji lub nadpisania | NOT RUN |
| DESC-03 | Niezmienione stare szkice automatu / lokalna partia maks. 10 / publikacja bez nowych żądań HTTP | NOT RUN |
| DESC-04 | 2 GiB limit / worker / limit RSS 768 MiB; zachowane 30 s opisów i 5 s zdjęć | NOT RUN |
Odczyt prod: 6 opublikowanych; 1 280 nieopublikowanych szkiców zgodnych z tekstem źródłowym i czasami workera (maks. odstępy <0,21 s). Wcześniejszy odczyt ścisłego warunku tożsamości + prostych parametrów zwrócił 1 278 kwalifikujących się szkiców. To dowody odczytu, nie test wdrożenia. PDP na trzech klasach urządzeń: NOT RUN.

## FMIC — lokalna równoległość (2026-11-26)
- LOCAL-01: do 3 różnych zapisanych SKU, start równoległy i oczekiwanie na wszystkie wyniki także przy błędzie. Test jednostkowy dodany, CI do potwierdzenia.
- LOCAL-02: lokalne zadania przy zamkniętym oknie HTTP, wstrzymanie przed kolejnym pobraniem, brak dodatkowych żądań, ręczne przypisanie oraz mismatch do review — NOT RUN integracyjnie.
- Odczyt produkcji po af900332: 442 opublikowane opisy; 132445 oczekujących opisów, 260227 oczekujących zdjęć. Wcześniejszy odczyt wykazał tylko 1 oczekujący SKU z zapisanym źródłem. Zatem sama lokalna równoległość nie usuwa ograniczenia pobierania.

## Kolektory RPM — warianty
| ID | Scenariusz | Wynik |
|---|---|---|
| MAN-01 | BMW: brak nadwozia / dodanie / blokada; cztery warianty, pojedynczy wybór | NOT RUN E2E |
| MAN-02 | BMW E36 i E46 przy tej samej flanszy / koszyk / odrębne klucze, zachowana cena i opcje | test jednostkowy dodany |
| MAN-03 | 2JZ GE / szablon / brak grupy BMW, EGT, T3/T4/V-Band i automatyczny WG | test jednostkowy dodany |
| MAN-04 | Brak, nieznane lub zmienione nadwozie / backend zamówienia / odrzucenie nieprawidłowego wyboru | NOT RUN API |
| MAN-05 | Mobile 360/390, tablet 768/1024, desktop 1280/1920 / radio, focus, cena i CTA, PL/EN, brak overflow | NOT RUN |

2026-11-26: trzy testy jednostkowe manifold-options z wersji 97bd5b7 odtworzone lokalnie z treści plików repo na Node 22.16.0 — 3 PASS. Kolejny test zmiany szablonu BMW na 2JZ dodany; pełny build, testy rzeczywistego PDP/admin i RWD pozostają do potwierdzenia. Brak opublikowanego rzeczywistego kolektora z ceną ustaloną przez operatora.

- MAN-06: import obu szkiców / start aplikacji / dokładnie dwa nowe rekordy, widoczność false, poprawne grupy, brak demo i zdjęć, brak zmian istniejących ofert. Test danych dodany; wykonanie importu i ponownego startu NOT RUN.

- BRAND-01: RPM Custom w karuzeli, kliknięcie → wyszukiwanie marki; logo lokalne. NOT RUN E2E.
- BRAND-02: kolektory nierdzewne, filtr Producent → RPM Custom → RPM-00032 i RPM-00033; filtr pozostaje dostępny także przy jednej marce. Test routingu dodany, test rzeczywistego API/UI NOT RUN.
- BRAND-03: zapis liścia w adminie nie usuwa grup wariantów, bez duplikatów na rodzicu i liściu. Test jednostkowy dodany, API/RWD NOT RUN.
- INC-001: 2026-11-26 użytkownik zgłosił wyjątek klienta na listingu kolektorów nierdzewnych; po odświeżeniu działał, konsola bez błędów. Intermittent / not reproducible; przyczyna nieustalona.

- WG-01: wszystkie 5 flansz / wybór średnicy / T4 Single i Twin 2×, T3 Twin 2×, T3 Single i V-Band 1×; brak/nieznana średnica blokuje zakup. Test jednostkowy dodany, NOT RUN.
- WG-02: rozmiary 38/44 mm, różne klucze koszyka, zachowanie istniejących dopłat i wymuszenie średnicy w obu szablonach. Testy jednostkowe dodane, NOT RUN.
- WG-03: PDP, admin, Power Builder, koszyk i API zamówienia, PL/EN oraz RWD 360/390/768/1024/1280/1920 — NOT RUN. Nie składamy prawdziwego zamówienia.

- WG-04: T3/T25/V-Band z wewnętrznym WG → 0 wyjść, bez średnicy; T4 z wewnętrznym WG → blokada; T25 zewnętrzny → 1 wyjście. Test jednostkowy dodany, NOT RUN. Zmiana flanszy na PDP czyści niedozwolony wybór; API oraz RWD NOT RUN.

- WG-05: RPM-00032 i RPM-00033 / jednorazowa aktualizacja / 6 flansz, grupa WG (8 średnic + wewnętrzny), T4 +500 zł, EGT +350 zł, ceny 3000/3500 zł zachowane, pozostałe pola bez zmian, ponowny start nie nadpisuje edycji. Odczyt przed zmianą potwierdził brak zapisanych nowych grup; test po wdrożeniu NOT RUN.

- WG-05 production 2026-11-26: FAIL on 1a04eac8 (live): log `[catalog] persisted manifold WG options []`, both DB rows have 5 flanges and no WG group, category `Kolektory wydechowe nierdzewne`. Fix: recognize canonical manifold categories in runtime and migration, new v2 marker, require exactly two rows and valid option groups before committing. Added regression across category forms. Post-fix production/RWD verification NOT RUN.

- PDP-01: polecany RPM-00031 / kliknięcie karty / /produkt/kute-korbowody-prism-bmw-m50-m52-m54-135-mm/RPM-00031, wspólny PDP, cena 2100 zł brutto, brak DEMO. Obserwacja użytkownika: FAIL przed zmianą, stary widok pod /. Po zmianie E2E NOT RUN.
- PDP-02: oba kolektory, wejścia z koszyka/Garage/Power Buildera, odświeżenie, nowa karta, stare ?product=31; jeden PDP, poprawne opcje i ceny. NOT RUN.
- PDP-03: RWD 360/390/768/1024/1280/1920, PL/EN, focus, brak błędów konsoli i overflow; zapis do Garage i brak regresji koszyka. NOT RUN.

- PLP-ROOT-01: `/sklep` bez q/kategorii → niepusty listing 24/stronę, globalny total, filtr producenta i drzewo kategorii. FAIL przed poprawką: API early return items=[], total=0. Odczyt DB 2026-11-26: 133742 widoczne wg reguły FMIC, 3 własne widoczne. Test kontrolera z mockiem dodany, API produkcyjne NOT RUN.
- PLP-ROOT-02: strona 2, producent RPM Custom (własne produkty), brak duplikatów, sort, cena, dostępność, wejście w PDP/wstecz; benchmark rozszerzony, NOT RUN. Admin bez kategorii pozostaje pusty. RWD 360/390/768/1024/1280/1920 NOT RUN.

- PDP-04: SKU 102130123 Pulsar PSR 3076 Gen2 (3270 PLN, dostępny, 3 zdjęcia źródłowe, opublikowany opis z parametrami; odczyt DB) oraz RPM-00031/32/33: galeria, cena, dopłaty, ilość, walidacja opcji, mobilny CTA po przewinięciu, dialogi i nawigacja do koszyka. 2 testy funkcji prezentacji dodane, NOT RUN; E2E/RWD 360/390/768/1024/1280/1920 NOT RUN.
- COMMUNITY-01: HP Community, PL/EN, istniejące zdjęcie i link FB, tokeny kolorów, brak overflow i focus na wszystkich profilach. NOT RUN.

- PDP-05: Pulsar 102130123 / nowa hierarchia i grupy / wszystkie źródłowe parametry zachowane, waga wysyłkowa ukryta, brak duplikacji SKU/producenta; PRISM i oba kolektory / ogólna specyfikacja, warianty i zakup bez zmian. 3 testy jednostkowe grupowania/identyfikacji dodane; pełny build i E2E/RWD 360/390/768/1024/1280/1920 NOT RUN.

- PDP-06: RPM-00032/33 bez zdjęć (potwierdzone DB) / placeholder musi mieć pełne proporcje, bez cienkiego paska; widoczny opis, brak powielenia ID, kompletacja opcji, T3 internal → T4 czyści niedozwoloną opcję, cena i dopłaty bez zmian. Przed poprawką FAIL wizualny zgłoszony przez użytkownika. RWD/E2E po poprawce NOT RUN. W późniejszym D-019 zidentyfikowano wskazany element jako pasek kotwic i usunięto go.

- PDP-06 automation: `scripts/test-manifold-pdp-rwd.mjs` runs both real SKU configurations at six required viewports, checks gallery height, one description, disabled CTA, WG selection invalidation, changed price and overflow. Requires local server or authorized storage state. NOT RUN (no authenticated browser session available in this chat). Does not place orders.

- PDP-07: RPM-00032/33 — brak bloku skrótu, opis i pełna specyfikacja nadal widoczne; Pulsar 102130123 — skrót parametrów pozostaje. Wszystkie PDP bez paska kotwic, sekcje docelowe bez zmian. Rozszerzono `scripts/test-manifold-pdp-rwd.mjs` na sześć profili. NOT RUN: brak autoryzowanej sesji przeglądarki / lokalnego uruchomienia całego repo.

- PDP-08: podwójna ramka zgłoszona na M54; po kliknięciu dowolnego kafelka pojedyncza ramka, klawiatura widoczny pojedynczy focus. Rozszerzenie testu RWD o computed style i Tab/Shift+Tab. NOT RUN: brak autoryzowanej sesji przeglądarkowej; ceny i konfiguracja bez zmian.

- SOCIAL-01: meta home/PDP RPM-00031/32/33 i FMIC, rzeczywiste zdjęcie lub fallback, tytuł/opis, canonical, Twitter, og:image, bez zmiany robots i ochrony. 4 testy jednostkowe dodane; Facebook Sharing Debugger i publiczny podgląd BLOCKED przez blokadę sklepu, test po dopuszczeniu publicznego dostępu. Nie wprowadzać wyjątku na podstawie User-Agent.

- SOCIAL-02: po wdrożeniu SOCIAL-01 LIVE (9e2eb15), użytkownik zgłosił brak zmiany na FB, bramka nie miała OG. Publiczny GET / bez cookies powinien zwrócić wyłącznie formularz z OG marki, grafika 1200×630 dostępna, PDP/API/admin nadal zablokowane; po zalogowaniu normalny sklep. Test dokładnego wyjątku obrazu dodany, NOT RUN. Facebook cache/robots mogą nadal wpływać na wynik; Sharing Debugger do weryfikacji.

- SOCIAL-03: opis OG strony głównej identyczny przed i po zalogowaniu; bez DEMO, prototypu i „Sklep w przygotowaniu”. Zmieniono tylko metadane publiczne, nie komunikat formularza ani blokadę. Test dodany, NOT RUN; Facebook cache do odświeżenia.

- CART-02: koszyk manualny, FMIC, mieszany, pusty, nieaktualne/ukryte pozycje i błędy pobrania katalogu/wyceny; przywrócenie przez retry, brak niedozwolonego CTA, ilość i sumy, konfiguracja w podsumowaniu zamówienia. 3 testy cart-readiness dodane. RWD 360/390/768/1024/1280/1920 i pełny build NOT RUN; bez wysyłania zamówienia. Wspólna finalizacja FMIC nadal zablokowana.

- PDP-09: T3 internal → T4, disabled (nie usuwać wiersza) i niezaznaczony WG; brak przesunięcia EGT >2px, wymagany zewnętrzny WG. TermShield +1600/szt., bez izolacji cena bazowa konfiguracji; stare koszyki nadal poprawne. Test jednostkowy i RWD rozszerzone. NOT RUN: brak lokalnego repo / autoryzowanej sesji. Produkcyjne zapisanie grup do dwóch SKU do potwierdzenia po deployu.

- PDP-10: obie konfiguracje kolektorów, wybór TermShield na końcu formularza, cena końcowa zgodna z górną ceną i ilością; przy braku widocznego dolnego podsumowania i górnej cenie poza ekranem pojawia się pasek. Test funkcji geometrii i scenariusz RWD rozszerzone, NOT RUN w repo / brak autoryzowanej sesji. Brak zmian cen i walidacji zamówień.

- PDP-11: zgłoszenie 404 dla 004548/70-G (produkt istnieje w DB; 3987 SKU z / na 133742 w feedzie). Testy roundtrip, stare adresy, brak/duplikat SKU, zwykły RPM, rzeczywisty 404 dodane. E2E `scripts/test-product-sku-routing.mjs` NOT RUN; stary adres może być odrzucony przez proxy przed Next, nowy omija kodowany ukośnik w ścieżce.

- LINK-01: admin → Zaawansowane → Sprawdzenie poprawności linków. Zakresy pages/special/all; sprawdzenie 200 z markerem SKU (w tym / i %), 404, blokada, przekierowanie, timeout, CSV, pauza i wznowienie po przeładowaniu. Testy klasyfikacji/CSV dodane, NOT RUN; RWD i pełna integracja NOT RUN. Pełny audyt nieuruchomiony, aby nie obciążać produkcji. Statyczne strony sprawdzane status/HTML, nie pełna semantyka ani kotwice.

- LINK-01 build FAIL: Render dep-dc3vn4rrjlhs73f49kv0, commit c09d5cac, Next compiled successfully then strict TypeScript reported TS7022 on issue at app/admin/link-audit/page.tsx:61. Explicit types for state, batch and issue break circular inference. Build fix in code, full Next build and RWD to verify; no bypass of type checking.

- VAR-01: skan colors/HEL, różne PSI, średnice, kąty, montaż nie są scalane, kolory unikalne, HEL zgodność suffix/nazwa, decyzja i cofnięcie, nowy feed cena bez konfliktu, zmiana składu/tożsamości i brak SKU z konfliktem po skanie, paginacja i filtry, RWD. Testy reguł dodane (NOT RUN); SQL i pełne E2E do potwierdzenia. Brak automatycznej publikacji. ADMIN-02: osobne Audyt zdjęć i Opisy i parametry pod Zaawansowane, stare tab=images/enrichment przekierowują, pozostałe akcje zachowane; RWD NOT RUN.

- VAR-01 | 2026-11-26: wykonano SELECT z rzeczywistego SQL variantCandidateSql (bez zapisu) na produkcyjnym katalogu, PASS wykonanie zapytań: suffix-color-v1 1788 rodzin/6747 SKU/redukcja 4959, hel-brake-v1 6044/77223/71179, hel-clutch-v1 173/2093/1920. Razem 8005 kandydatów, 86063 SKU, potencjalna redukcja 78058. Nie jest to walidacja techniczna każdej rodziny ani test wydajności. Zapis/odczyt decyzji, skan transakcyjny i E2E NOT RUN. ADMIN-02: usunięte również rozbudowane sekcje automatyzacji z pulpitu, pozostają skróty i ogólny KPI opisów; RWD NOT RUN.

- VAR-02: 2026-11-26 | SELECT pilota KP9016-02-BLACK zwrócił zatwierdzoną rodzinę 7a21d91cc3ed955ac7daea46196e74ff i SKU KP9016-02-N, oba 21 PLN wg aktualnego feedu. PASS odczyt SQL dla tego przypadku. Testy walidacji danych i read-only RWD dodane, NOT RUN. Wymagane sprawdzenie ceny różnej, niedostępności, zniknięcia SKU, cofnięcia decyzji, manualnych kolektorów i dokładnej linii koszyka (bez zamówienia). Nie jest to pomiar wydajności.

- VAR-03: jedna karta zatwierdzonej rodziny przed paginacją; wyszukiwanie konkretnego SKU/koloru, min/max/stock i facet zgodnie z dopasowanym SKU; sortowanie i liczniki rodzin, manual osobno, unapproved i konflikty pozostają pojedyncze; cofnięcie decyzji odświeża cache. Dodane testy konstrukcji SQL i scenariusze benchmarku; NOT RUN pełny build/RWD/benchmark. SQL bez dynamicznej detekcji nazw, brak zatwierdzeń masowych.

- DEP-01: 2026-11-26 | Użytkownik zgłosił 404 CSS/chunk 1327 i ChunkLoadError w /sklep?q=Nypel+1%2F8+NPT po przełączeniu deploy cb967e02 (live 11:37:47 CET); F5 przywrócił stronę wg użytkownika. Silna przesłanka niespójności buildów, nie potwierdzenie pochodzenia hasha. Testy JS/CSS, React boundary, guard między dokumentami, brak reload poza katalogiem/PDP, offline/storage, ignorowanie obrazów/favicon dodane. Node test runner i E2E/RWD NOT RUN; sprawdzenie dwóch buildów oraz trwałego 404 bez pętli wymagane.
- DEP-01: PASS 11 asercji przepływu skryptu na mocku window/sessionStorage i uproszczonym stubie URL w izolacie JS; nie test przeglądarki ani rzeczywistego parsera URL.

- VAR-04: select second colour directly on grid/list card, assert SKU/title/image/price/stock and CTA href update as a unit, selected marker, keyboard/touch, 6+ options expansion, filters hide nonmatching colour choices, no manual or ambiguous groups. Added unit tests (NOT RUN); full API/UI/RWD NOT RUN. DEP-02: native deploymentId configured, confirm distinct asset dpl across builds and native hard navigation on mismatch; durable older assets not yet available. NOT RUN cross-deploy.

- NAV-01: user reported return from PDP resets page 10 and chosen color. Root cause: PLP filters/page and child colour useState lost on full navigation; PDP Back location.assign created new entry. Fix history entry snapshot and lifted colour state. Tests added: snapshot roundtrip/isolated scope, malformed state, safe referrer; Playwright six viewports tests browser Back and PDP Back for KP99086-N, page 10 return. Full E2E/RWD NOT RUN; additionally test scroll, filters, price/stock changed after return, new category/query defaults, native BFCache and non-BFCache, direct PDP and new tab.

- PLP-05: wide grid 4 at 1151–1365, 5 from 1366; verify 1150/1151,1365/1366/1367, all six RWD profiles, list view, color choices, long titles/CTA, no horizontal overflow. Playwright script added; full storefront E2E NOT RUN. VAR-PERF-01: scope fast-path excludes unrelated exclusive categories; global counts and dual roots preserved. DB confirmed both approved families in Układ chłodzenia; scope regression tests added; full API benchmark pending.

- RWD-WIDE: po poszerzeniu od 1366 px sprawdzić wspólne wyrównanie header/HP/PLP/footer, 5 kart w rzędzie, PDP i koszyk nie więcej niż 1600 px, formularze i mobile bez zmiany. Profile 360/390/768/1024/1280/1365/1366/1367/1920/2560; widok siatki/listy, PL/EN, brak overflow, wyszukiwarka i menu. NOT RUN browser/RWD. Nie zmienia API ani rozmiaru strony katalogu.

- VAR-INDEX-01: porównać JSON i indexed query na tej samej bazie, konflikt tożsamości, brak SKU, nakładanie rodzin, cena/stan bez zmiany członkostwa, rollback i odświeżenie cache. Migration NOT RUN; test na kopii wymagany. VAR-SYNC-01: XML success → scan colors/HEL, niezmienione rodziny bez UPDATE, nowe pending, zmienione skład/tożsamość konflikt, zachowanie decyzji, partial sync nie oznacza rollback XML, import failure nie uruchamia sync, advisory lock. Full import / RWD / benchmark NOT RUN, nie inicjowano importu produkcyjnego.

- VAR-INDEX-01 | PROD 2c8cde6a: PASS 4/4 member rows, 0 extra/missing, oba zatwierdzone PDP i pending SKU identyczne przed/po; PK, indeks, trigger istnieją. PDP execution ms 3 próby: JSON 0.414/0.533/0.615, indexed 0.626/0.400/0.585. Brak dowodu przyspieszenia przy 2 rodzinach. Trigger podczas zapisu/importu NOT RUN.
- VAR-PERF-02 | benchmark właściciela 2026-11-26: 16 scenariuszy/32 żądania, first/repeat ms all 4990.6/86.2, RPM Custom 10237.6/591.5, brakes 997.7/59.6, page100 64.5/25.7, approved family 52.1/37.3, SKU 65.9/32.2, E46 86.9/33.1, BMW 670.8/43.6, turbo 124.7/30.4. Read-only EXPLAIN actual producer condition 3356.595 ms vs trim explicit 148.826 ms; all 133742 visible mapped rows same predicate results for RPM Custom (0 supplier hits, 0 differences). Producer distribution 3204.772 ms; tested combined regexp guard slower (10787.384 ms), not deployed. Added targeted tests, NOT RUN Node/build/API after change; repeat same benchmark. First request not guaranteed cold DB.

- VAR-BATCH-01: select individual/page pending, totals, clear and reset on scope/filter/query/page; explicit confirm, 1..20 unique IDs, stale/rejected/missing/overlapping family => 409 all or nothing, index missing => no writes, feed lock, trigger verification, current prices unchanged, retry and 360/390/768/1024/1280/1920. Validation unit tests added; actual bulk write and browser RWD NOT RUN. Previous producer optimization deploy 9e5360b LIVE; repeat benchmark pending.

- VAR-BATCH-02 | 2026-11-26 | Użytkownik zatwierdził pierwszą stronę, toolbar zniknął. PROD odczyt: 20 approved colors, 1768 pending colors, 6217 pending HEL; pierwsza strona all = 20 approved. Przyczyna: warunek eligible.length>0 w UI, nie błąd zapisu. Fix default pending, po udanym batch powrót na page 1 pending z zachowaniem zakresu i wyszukiwania; toolbar pozostaje z disabled controls, gdy brak pending; Pokaż oczekujące z innych filtrów; loading blokuje stare dane po operacji. W KODZIE, browser/RWD NOT RUN. Test: batch success → kolejne pending; failure → zachowany filtr i komunikat; brak oczekujących → toolbar i komunikat, brak aktywnego approve.

- VAR-BATCH-03: 100 max, reject101, category prefix parameter, 20/50/100 pagination, scope resets category, swatches and overflow, approved tab bulk undo, stale batch rolls back, active reduction uses same live PLP guards. Added parser regression; full build/API/RWD and write/undo NOT RUN. No production mutations.

- 2026-11-30 | TUBE-01–04: tests/tube-cut.test.mjs — równanie przecięcia, domknięcie obwodu, offset, miter, naddatek, kafelkowanie PDF, link HP. RWD: profile 360/390/768/1024/1280/1920, zmiana parametrów, eksport, brak overflow; ręczny pomiar 50 mm i próbka warsztatowa. NOT RUN dla przeglądarek i wydruku.

- 2026-11-30 | TUBE-GUIDE: testy geometrii, warunku płaszczyzn szyszki, szczelności, skali STL/3MF i blokady nieprawidłowych danych. RWD / Bambu Studio / próbka rzeczywista: NOT RUN do potwierdzenia. Wzornik zdjąć przed cięciem/spawaniem.

- 2026-11-30 | TUBE-GUIDE-OUTLET: regresja z widoku użytkownika (6-1 Ø42.4, 15°, grip15: pełna wysokość 256.56 mm); płaszczyzna odcięcia, nierówności obu powierzchni i skrócenie modelu. RWD/druk i pasowanie: NOT RUN.

- 2026-11-30 | TUBE-GUIDE-COMPACT: regresja domyślnej wysokości 45–50 mm, tuleja 15 mm, przeliczenie wylotu do 50 mm przy 15°, blokada niemal całkowitego zaniku zbiegu; test fizyczny i RWD NOT RUN.

- 2026-11-30 | Build a75d512: testy matematyczne przeszły, webpack FAIL przez nadmiarowy nawias JSX. Poprawka oraz test parsowania TSX. TUBE-ASSEMBLY: zgodność nominalnego profilu wzornika i pozycji powierzchni runnerów, ostrzeżenie o centralnej wolnej przestrzeni. Test fizyczny i RWD: NOT RUN.

- 2026-11-30 | TUBE-CUT-VIEW: test zgodności profilu pojedynczej rury ze wzornikiem dla 3 trybów, grubość, skończoność i topologia. Kamery i przełączniki wymagają testu RWD w przeglądarce; NOT RUN.

- 2026-11-30 | TUBE-HQ: 1440 segmentów, zgodność nominalnego profilu, promieni, normalnych STL, szczelności i eksportów. Błąd cięciwy obwodu dla maks. promienia 84 mm <0.001 mm; nie oznacza tolerancji wykonania ani błędu całej linii cięcia. RWD/druk NOT RUN.

- 2026-11-30 | FAB-ELBOW / FAB-PIE: walidacja parametrów, objętość i zamknięta siatka, geometria łuku, długości segmentów i zgodność sąsiednich płaszczyzn, eksport, TSX parse. Fizyczne pasowanie i RWD: NOT RUN.

- 2026-11-30 | FAB-Y: nominalna powierzchnia cięcia na wspólnych płaszczyznach podziału, zgodność promienia sąsiedniej rury i wzorników z rurą, walidacja siatki i parametrów. Fizyczne pasowanie, RWD NOT RUN.

- 2026-11-30 | TUBE-MERGE-SWITCH: regresja ze zrzutu użytkownika: 6-1 -> 2-1, OD42.4, 20°, wylot +90 mm pozostawiał OUTLET_ONLY. Automatyczne dopasowanie płaszczyzny przy zmianie liczby runnerów, powrocie do płaskiego wylotu, i naprawa niezgodnego wylotu po zmianie parametrów; manualna edycja wylotu bez automatycznej zmiany. Test przejść 2/3/4/5/6/8 i niemożliwego celu. RWD i druk NOT RUN.

- 2026-11-30 | FAB-LIMITS: wspólne pola z dynamicznym zakresem, korekta po zatwierdzeniu, nieaktywne niezgodne presety; limity zbiegu, siodełka/offsetu, CLR, grubości, kąta kolana, liczby segmentów. Testy granic i parsowania TSX. Brak gwarancji wydruku i pasowania, gabaryt P1S pozostaje ostrzeżeniem. RWD NOT RUN.

- 2026-11-30 | FAB-X: test 15/40/90°, wspólne płaszczyzny i promienie sąsiednich rur, profil wzornika zgodny po obrocie 180°, eksport, topologia, granice. RWD i fizyczne pasowanie NOT RUN.

- 2026-11-30 | FAB-X-BEND: test zamkniętego gniazda, płaskiej podstawy, zgodności toroidalnej powierzchni, wspólnej płaszczyzny i lustrzanego złożenia, dodatniego okna przepływu, dynamicznych limitów. RWD/druk/pasowanie NOT RUN.

- 2026-11-30 | FAB-X-BED: footprint rzeczywistej siatki, otoczka wypukła i obrót XY co 0.25°, zachowanie płaskiej podstawy oraz wymiarów, eksport STL/3MF obrócony tylko gdy potrzebny. Regresja OD76.1 CLR152.2 90°: model >256 mm w osi, mieści się obrócony 45°. Pole nominalne bez stref wyłączonych i brim. Slicer/RWD NOT RUN.

- 2026-11-30 | TUBE-MERGE-BORE: screenshot regressions 5/6/8-1 OD42.4 20° wall2, old planes 71.5/89.2/125.3 rejected; common bore limit, minimum feasible height, steel wall variation, no automatic angle/OD change. Physical fit and RWD NOT RUN.

- 2026-11-30 | FAB-RUNNER: test połączeń osi i końców dla prostego + 90° + 45° z obrotem 90°, długości, zamknięta siatka i orientacja, promienie, walidacja, STL i parsowanie TSX. RWD 360/390, 768/1024, 1280/1920 oraz fizyczny wydruk NOT RUN; ręcznie sprawdzić dodawanie, obrót, zmianę kolejności, usuwanie, zapis/wczytanie i brak overflow na każdym profilu.

- 2026-12-04 | REL-01. Macierz w tests/fmic-catalog-access.test.mjs sprawdza flagę katalogu dla listingu, sugestii i PDP API oraz przejście middleware z sesją sklepu i odrębnym logowaniem admina. Fixture nie korzysta z produkcyjnego katalogu. QA-02: test przekierowania B2B stymuluje końcowy URL bez żądania do dostawcy.

- 2026-12-05 | Karta RPM/FMIC. Do skryptów test-manifold-pdp-rwd i test-variant-pdp-rwd dodano kontrolę położenia ceny względem galerii, wariantów i nagłówka oraz odróżnienie akcji wyceny od zakupu. Osobna próba z izolowaną bazą testową obejmuje kolektor z opcjami, dostępny FMIC i niedostępny FMIC. Aktualizacja opcji ma zmieniać cenę, a przycisk ma zachować właściwe SKU i stan.

- 2026-12-06 | POTWIERDZONE lokalnie, `scripts/test-storefront-listing-ui.mjs`, baza PostgreSQL z fikcyjnymi produktami i zatwierdzoną rodziną wariantów. PASS funkcjonalnie i wizualnie w emulacji Chromium na 360×800, 390×844, 768×1024, 1024×768, 1280×800 i 1920×1080. PASS na granicach 439/440/441, 799/800/801 i 899/900/901 px. Scenariusz sprawdza widoczność panelu filtrów, stan i fokus klawiatury, zmianę dostępności, usunięcie filtra, przełączanie siatki i listy, wybór wariantu z powrotem z PDP, PL/EN oraz brak poziomego przewijania. Urządzenia fizyczne i Safari: NOT RUN.

- 2026-12-06 | POTWIERDZONE lokalnie, `scripts/test-storefront-home-ui.mjs`, PostgreSQL z danymi testowymi. PASS funkcjonalnie i wizualnie w emulacji Chromium na 360×800, 390×844, 768×1024, 1024×768, 1280×800 i 1920×1080. PASS na granicach 639/640/641, 799/800/801 i 1019/1020/1021 px. Sprawdzono wejście do kategorii, kotwicę do sekcji kolektorów, oznaczenie ceny bazowej, produkt i powrót, PL/EN, pięć linków MotoLab oraz warianty pustego i niedostępnego katalogu. Urządzenia fizyczne i Safari: NOT RUN.

- 2026-12-06 | POTWIERDZONE lokalnie, `scripts/test-storefront-home-ui.mjs`, emulacja Chromium. Obraz MotoLab dekoduje się na sześciu profilach matrycy RWD, element nie wykracza poza viewport i na telefonach ma pełny kadr 3:2. Sprawdzono szerokości 759/760/761 px i porównano warianty kadru na tablecie 768×1024. Fizyczne urządzenia i Safari: NOT RUN.

- 2026-12-06 | CAT-CAMS. `scripts/test-cat-cams-ui.mjs` na lokalnym buildzie produkcyjnym z testową bazą PostgreSQL. PASS funkcjonalnie i wizualnie w emulacji Chromium na 360×800, 390×844, 768×1024, 1024×768, 1280×800 i 1920×1080. PASS na granicach 439/440/441 i 799/800/801 px. Test obejmuje przejście ze strony głównej do partnera i dalej do wyników dla „Cat Cams”, link w stopce, PL/EN, treść przygotowanego zapytania, link do producenta, zdjęcia, fokus i brak poziomego przewijania. Urządzenia fizyczne i Safari: NOT RUN.

- 2026-12-06 | CAT-CAMS, rozszerzenie o silniki. PASS w lokalnym buildzie produkcyjnym na sześciu profilach matrycy Chromium, funkcjonalnie i wizualnie. Granice dodatkowej siatki 999/1000/1001 px PASS. Test sprawdza cztery karty silników, sześć odsyłaczy i pola wskazujące VANOS/VVT-i. Sześć kart producenta zwróciło HTTP 200 i zawierało odpowiadające numery oraz oznaczenia silników. Urządzenia fizyczne i Safari: NOT RUN.

- 2026-12-06 | CAT-CAMS-HOME. Lokalny build produkcyjny z testową bazą PostgreSQL. `scripts/test-storefront-home-ui.mjs` i `scripts/test-cat-cams-ui.mjs` PASS na sześciu profilach matrycy Chromium. Sprawdzono szerokości graniczne 759/760/761 px, obraz i układ sekcji, PL/EN, przejścia do podstrony, pełnej gamy i oficjalnego katalogu produktów. Ocena ułożenia sekcji na zrzutach z telefonu, tabletu w dwóch orientacjach i desktopu. Safari i urządzenia fizyczne: NOT RUN.

- 2026-12-06 | STOREFRONT-MESSENGER. `scripts/test-storefront-messenger.mjs` i `scripts/test-cat-cams-ui.mjs` PASS na sześciu profilach matrycy Chromium, lokalny build i baza testowa. Sprawdzono stronę główną, kartę kolektora, Cat Cams PL/EN, informacje, stopkę i Power Builder, w tym zachowanie widocznego SKU i przycisku pobrania specyfikacji. Otwarcie nowej karty testowano z przechwyceniem żądania. Dodatkowo odczytano przekierowanie Meta z adresu firmowego do Messengera. Bez wysłania wiadomości. Urządzenia fizyczne i Safari: NOT RUN.

- 2026-12-06 | REFRESH-TOP. `scripts/test-storefront-refresh-scroll.mjs` PASS na sześciu profilach matrycy Chromium. Sprawdzono odświeżenie home, Cat Cams, karty kolektora i listingu z zachowaniem układu listy, powrót z PDP z zachowaniem pozycji i bezpośrednią kotwicę. Przed poprawką odtworzono przewinięcie po odświeżeniu. Gest w fizycznej przeglądarce mobilnej i Safari: NOT RUN. Playwright WebKit w lokalnym środowisku nie miał bibliotek systemowych.

- 2026-12-06 | HOME-POWER. `scripts/test-home-power-builder-ui.mjs` i regresja strony głównej PASS w emulacji Chromium na sześciu obowiązkowych profilach. Sprawdzono cztery skróty, wejście do rodziny 2JZ, nieznany parametr URL, PL/EN, przechodzenie między krokami, widoczny nagłówek z fokusem pod przyklejonym menu, wynik z sumą i rozwijane informacje o RPM Custom. W podglądzie 390 px MotoLab zmniejszył wysokość z 927 do 635 px przy zachowaniu pięciu narzędzi. Urządzenia fizyczne oraz Safari: NOT RUN.

### Power Builder — progressive estimate

- Run `scripts/test-home-power-builder-ui.mjs` against a local app with the enabled FMIC fixture. On phone and desktop the test holds the supplementary price request, verifies that the estimate and parts can be explored, then releases the response. The phone run also checks a supplier quote error and price-only retry.
- The builder sends up to 240 SKUs per supplementary request using `/api/catalog/fmic/build-quote`. Cart quotes retain the 30-SKU limit and cart adds still check the current price and stock.
- Recheck that selected, available parts with a valid quantity contribute to the subtotal, that conflicts and provisional manifolds stay outside it, and that supplying a valid configuration or quantity updates the subtotal and its status.

### Power Builder — poprawki po audycie z 2026-12-06

`scripts/test-power-builder-audit-fixes.mjs` uruchamia sześć profili Chromium na lokalnym buildzie, z kontrolowanymi odpowiedziami FMIC. Sprawdza rozbieżność ceny 25 → 27 zł, ponowną próbę dodania, niedostępność, działanie częściowej wyceny i PDF przy HTTP 503, zmianę dolotu z już wybraną listwą oraz ręczny wybór wtryskiwaczy w Flex Fuel. Cena zmieniona przy dodaniu wymaga ponownego potwierdzenia. Rozmiar odpowiedzi i czasy discovery można rejestrować bez zmiany planu Render, korzystając z danych odpowiedzi i nagłówka `Server-Timing`.

### Konfigurator kolektora · 2026-12-06

`scripts/test-manifold-configurator.mjs` sprawdza sześć profili Chromium na lokalnej bazie testowej. Scenariusze obejmują zmianę T3/IWG na T4/2×WG, odtworzenie i skopiowanie linku, podgląd Open Graph, przekazanie opcji na kartę produktu, lokalny koszyk oraz utworzenie i publikację kolektora z ceną bazową i dopłatą w zakładce Katalog → Kolektory. Testy blokady sprawdzają dokładną publiczną ścieżkę oraz chronione API.

- 2026-12-07 | GARAGE-01: create/edit/delete vehicle, optional data, limits, reject foreign ID and injected customerId, unauthorized/invalid origin; unit tests `tests/garage-vehicles.test.mjs`. Customer browser mock flow added to `scripts/test-customer-auth-ui.mjs` at six required viewports; admin visual and real PostgreSQL isolation still require dedicated verification. NOT RUN in this chat; production release not verified.

- 2026-12-07 | GARAGE-02 version snapshots: validation, session identity, foreign vehicle, unavailable parts, immutable insert, retained version number and historical parts; `tests/garage-setups.test.mjs`. Customer browser mock setup flow added to auth UI script; actual PostgreSQL and admin RWD not verified. NOT RUN in this chat.

- 2026-12-07 | GARAGE-03 private dyno: CSV peak derivation, declared data, invalid units/basis/ranges, ownership and no publication fields, `tests/garage-dyno.test.mjs`; customer browser mock flow in `scripts/test-customer-auth-ui.mjs`. Actual PostgreSQL, admin RWD and full CI not verified in this chat. NOT RUN.

- 2026-12-07 | PARTNER-01: input normalization, reviewed snapshot, CSRF, explicit print projection (no internal notes/account ID), navigation and edit guard tests `tests/partner-jobs.test.mjs` and `tests/admin-navigation.test.mjs`. Actual admin access, RWD on six profiles, print A4 pagination (long technical description), mobile PDF save, PostgreSQL and retention flow require verification. NOT RUN in this chat.

- 2026-12-07 | PARTNER-02: explicit review/share confirmation, no injected provenance, transactional result, exact setup owner locking, no duplicate, `tests/partner-results.test.mjs`. Actual image sanitation/download, admin RWD and PostgreSQL integration not verified in this chat. NOT RUN; no production migration.

- 2026-12-07 | DYNO-REVIEW-01: input allowlist, filter ranges, authorization/review gates, no approval without evidence or on discrepancy, pending-only transaction, `tests/dyno-review.test.mjs`. Actual PostgreSQL queries, admin RWD and end-to-end permissions/withdrawal not verified. NOT RUN in this chat; no production migration.

- 2026-12-07 | Audit A01–A03: native-auth PostgreSQL export injection regression and partner transition unit checks added; CI not yet verified. Verify customer association after garage deletion, separate appointment, audit events, wrong expected status, no deletion of sent job, export without internal fields, six RWD profiles and privacy case handling.

- 2026-12-07 | A04: correction validation added; PostgreSQL concurrency, archive and chart handling, customer-copy replacement and catalogue re-review require E2E proof. NOT RUN in this chat.

- 2026-12-07 | A05 permission reference validation, owner lock and pause flow added; verify real PostgreSQL pause/approval race, owner isolation, status and no resubmission, settings mobile and admin RWD. NOT RUN in this chat.

- 2026-12-07 | A06 admin sessions: RFC TOTP vector, invalid config, credential rotation, real PG replay/revocation test. Verify full admin middleware HTTP, production build and RWD login, enrolment and Render proxy. NOT RUN in this chat.

- 2026-12-07 | A07: mocks pass request session token and real native-auth test checks rejected writes after logout-all. Concurrent mutation versus block/reset/logout and actual browser admin/customer flows need targeted tests. NOT RUN in this chat.

- 2026-12-07 | Regression pack: `tests/integration/garage-partner-lifecycle.test.mjs` (real isolated PostgreSQL: owner mismatch, concurrent versions and duplicate results, state machine, appointment, correction, approval invalidation, pause, deletion association, minimized export, revoked writes). Existing `scripts/test-customer-auth-ui.mjs` extended with failed save retry, CSV chart keyboard interaction, delete, privacy confirmation/cancel and overflow; six viewport profiles × three browsers. `tests/fmic-catalog-access.test.mjs` updated for DB-backed auth mock; locked HTTP includes partner routes and evidence. NOT RUN on this commit yet; admin authenticated browser/PDF coverage still required.

- 2026-12-07 | Regression addendum: withdrawn catalogue permission cannot be resurrected by correction, parts snapshot unaffected by subsequent garage quantity, actual sharp image decoder rejects forged image types and excessive dimensions, re-encoding strips metadata. `tests/integration/garage-partner-lifecycle.test.mjs`, `tests/partner-chart-security.test.mjs`. CI pending, no production fixtures.

- 2026-12-07 | CI e9e596d: unit, TypeScript, build, PostgreSQL and backup restore PASS, protected-store HTTP and Office PASS; customer browser failed on exact select label `Podstawa pomiaru` in all three engines. Added explicit accessible names to affected selectors, print overflow fix, and `scripts/test-admin-partner-ui.mjs`: real server login/logout and API fixture, authenticated read/form UI for six profiles × three engines, print CSS visibility, Chromium A4 multipage PDF with text/privacy verification and artifact screenshots. Uses dedicated ephemeral PostgreSQL service, fixture credentials, loopback-only origin/cookie adaptation; browser writes are tested separately via real HTTP and PostgreSQL. Workflow change requires manual review; CI pending.

- 2026-12-07 | Baseline 7f82aff: Validate 47918220540 and RPM Office 47918220548 SUCCESS, including PostgreSQL, backup restore, authenticated admin UI/PDF, protected HTTP and customer browser suites. Follow-up adds privacy-inventory unit and real PG ownership/history/isolation regression, export archived values/absence of chart bytes, and browser error/retry check on admin logout (simulated 503 followed by independent actual HTTP revocation). New commit CI pending; no production data or deletion.

- 2026-12-07 | Baseline ace8ae6 Validate 47921042815 and Office 47921042832 SUCCESS. New checkout tests: trusted-origin, bounded request, stale/revoked session and changed account, server owner/payment/price, alternate delivery address, guest isolation, price-change rejection, account expectation payload. New commit CI pending; full real PostgreSQL checkout route concurrent replay/notifications and checkout UI session recovery remain to verify.

- 2026-12-07 | `tests/integration/checkout-account-order.test.mjs`: real order POST handler, isolated PostgreSQL pool max 2, actual native sessions/notifications/cart verification, parallel same-key replay, changed account and cross-owner conflict, original receipt despite price changes, revoked session between validation and transaction, guest retry/ownership, two persisted claims and no duplicate mocked mail. No actual provider, payment or production traffic. CI pending.

- 2026-12-07 | Baseline 73af2e5 Validate 47926657722 and Office 47926659368 SUCCESS. Payment tests extend exact full refund, post-dispatch/completion, no duplicate, legacy paid-new cancellation guard; PostgreSQL outbox tests extend later reversal and unavailable provider. No real payment/email. New CI pending.

- 2026-12-07 | `tests/integration/order-payment-workflow.test.mjs`: real admin PATCH handler with isolated PostgreSQL, exact payment/refund, concurrent duplicate revisions, stale/invalid operations, completed-order refund preserving tracking/status, atomic revision history/outbox/in-app notifications, customer monetary projection and cross-account isolation. Middleware auth covered separately by existing authenticated HTTP tests; provider callbacks captured, never executed. New CI pending.

- 2026-12-07 | Initial order mail regression: transactional enqueue in actual checkout test, one customer receipt per concurrent same-key request, guest receipt, no provider calls during transaction, immutable non-binding message and separate internal alert, actual PostgreSQL retry after simulated transport failure and concurrent claim, recipient change requires review. Tests updated for new after callback. No real emails, no production deployment; latest CI pending, UI label changes require RWD verification.

- 2026-12-07 | Final audit regression: stale session on existing receipt, privacy email inventory SQL scope + PostgreSQL customer/other-account and internal-alert exclusion, existing workflow tests. New index additions need representative EXPLAIN and migration lock review. CI pending; privacy UI new KPI requires responsive evidence.

- 2026-12-07 | aaff8d7 payment workflow baseline Validate 47929911129 and Office 47929911114 SUCCESS. Added authenticated admin browser fixture for refund form (required full amount), mail queue receipt row and privacy mail KPI across six viewports/three engines, screenshots, no real sending or financial operation; reuses loopback-only test DB. Added release gate/rollback checklist to docs/customer-auth-release.md. Latest CI/RWD/visual review and production preflight NOT YET CONFIRMED.

- 2026-12-07 | `tests/order-notification-queue.test.mjs` verifies filter predicates, pagination, private projection and rejected filters. `tests/integration/account-index-plans.test.mjs` checks seven indexes are ready/valid, uses 20k synthetic notice rows + 10k privacy requests in rollback-only transaction on exact CI loopback DB, records EXPLAIN ANALYZE BUFFERS diagnostics and expected planner indexes. FK index eligibility tested with seqscan disabled only for empty tables, not latency. Non-CI DB skipped; no production benchmark or latency threshold. Baseline 663be50 unit/typecheck/build/PostgreSQL/restore/Office PASS, browser pending. New CI pending.

- 2026-12-07 | Full audit baseline c9062ed Validate 47934177660 / Office 47934177838 PASS; PG 22/22, queue failed .068ms/all .023ms/privacy history .013ms/open .106ms fixture SQL. A02 new request-hardening tests cover cross-origin/null origin, wrong media, header and chunked byte overflow, malformed JSON before writes; Office mock uses real shared security. New CI pending.

- 2026-12-07 | A02 image tests use actual sharp and request stream (forged magic, SVG, >24MP, alpha, metadata, size, origin, no provider calls). A03 npm audit in Validate fails on high/critical production findings or audit failure. New CI pending; no external upload or dependency vulnerability result claimed.

- 2026-12-07 | a041ab69 Office checks 47937631028 FAIL: legacy launch-readiness FMIC test loader missing native-auth-security import (mock wiring). Updated to real shared helper, no security bypass; added central write-origin regression for POST/PATCH/PUT/DELETE, missing/cross-site origin and authenticated loopback. Latest CI pending.

- 2026-12-07 | A04 summary API unit tests for invalid filters, literal search, projection/page+1, real PG search by email and status; static lazy email boundary test. Browser regression for actual pagination/manual tab and full visual review remain outstanding. Latest CI pending; A03 advisory scan failure observed, details pending log availability. No external sending or production migration.

- 2026-12-07 | c926e143 Office PASS; Validate FAIL due to npm audit (2 high + 1 moderate), and admin browser launch because earlier audit failure skipped Playwright install; unit/typecheck/build, PG/restore, B2B, protected HTTP passed. Candidate dependency upgrades and CI condition correction committed; no vulnerability closure claimed before green audit. d9c154e summary/lazy preview CI pending. No production deploy.

- 2026-12-08 | 3dcd3d1 Validate 47938899077 and Office 47938899188 FAIL: A04 generated replacement string accidentally expanded JavaScript $' replacement token, duplicating handlers and corrupting SQL construction. Reconstructed GET explicitly from known-good c926e143, preserved PATCH verbatim, kept summary projection and parameterized filters. New CI pending.

- 2026-12-08 | npm audit in 3dcd3d1 run 47938899077 returned `found 0 vulnerabilities` for production deps; TypeScript/PG failure unrelated (corrupted summary handler repaired by 84c0308). Added authenticated isolated browser fixture with 52 synthetic orders (50+2 pages), minimal response, search/status/detail/back navigation and lazy email queue/manual selection verification across six viewport sizes/three engines, screenshots, cleanup. Disabled navigation back while order write in flight; direct-link preview error visible. No real mail or production changes. Latest CI pending.

- 2026-12-08 | A05: test fresh/stale/unknown public FMIC quote gating and protected pilot, no insert on stale, remote feed byte/length validation. Existing quote security fixture updated for shared dependencies. Production aggregate read only, no supplier request or data change. A04 PostgreSQL integration + RPM Office PASS for e63f6f2, browser CI still running at time of review. New CI pending.

- 2026-12-08 | e63f6f2 Validate 47998614878 failed admin browser on exact email order select label (all 3 engines); order pagination/status checks reached mail picker, PG and Office passed. Added explicit accessible select name and actual search response assertion, scoped receipt text. A05 suggestion budget/brand aliases unit coverage, PostgreSQL fixture confirms both PDP SQL paths reject overlap affecting another member. Latest CI pending; no latency claim or production deploy.

- 2026-12-08 | A06 CR regression covers gasket undersize, zero/negative squish, invalid slider-crank geometry, target piston and DCR propagation. Tube template invalid mode/format and impossible range regression added. Latest CI and browser evidence pending; no manufactured parts or physical verification.

- 2026-12-08 | 516b097 Validate 48000876954 + Office 48000876950 PASS. Added export regression for malformed/open/inverted and precision-collapsed meshes, actual serialized bounds tolerance 0.00003 mm for default guide and zero-rotation translation. Latest CI pending; full slicer interoperability and physical print still unverified.

- 2026-12-08 | a3b8974 Validate 48002638698 and Office 48002638701 PASS. A07 regression adds dynamic T3/T4 open/T4 twin/unknown flange cases, incomplete dynamic turbo, known intake engine override, invalid fuel and inconsistent priced PDF row. Latest CI pending; no production deploy. Separate ITB 48005190172 failed WebGL at 1024x768 selecting third diameter point; remains open in ITB PR1.

- 2026-12-08 | A07 fuel regressions: insufficient named pump, ambiguous ratings, invalid structured value and demand, injector quantity below six, complete-set quantity. Latest CI pending; actual pump curves/pressure/fuel compatibility and live browser regression remain necessary.

- 2026-12-08 | 3100aa2 Validate 48007239549 and Office 48007239556 PASS. Added A07 mechanical tests for manual review invariance, explicit ring bore conflict/unknown, contradictory bearing STD size and wrong kind, review-only piston. Latest CI pending; no deployment. Technical assessment is preliminary, not evidence of mechanical clearance.

- 2026-12-08 | 0784b98 Validate 48011330757 and Office 48011330836 PASS. Added A08 stale full update/delete mock assertions, exact microsecond token, shared API boundary tests. Need real PostgreSQL concurrent edit/delete fixture and browser conflict recovery; latest CI pending. No production changes.

- 2026-12-08 | 7979d18 Validate 48014968452 and Office 48014968465 FAIL on missing edit_version in OfficeCalendar Item type; aligned. Added quick-create replay/conflict mock regression and actual isolated PostgreSQL concurrent duplicate, payment vs stale save/delete, simultaneous edits and post-delete replay tests. Latest CI pending; no live iCloud sync or production deployment.

- 2026-12-08 | 3b3371b Validate 48015663068 and Office 48015663091 PASS. A08 DST tests 2026/2027 gaps/overlaps and invalid dates, quick/full/deadline write rejection, mocked CalDAV preflight and personal event protection, manual sync contract. New CI pending; live iCloud still unverified.

- 2026-12-08 | ad29b4b Validate 48017866726 and Office 48017866926 PASS. A09-01 modal admin drawer accessibility, background inert, keyboard focus restoration and breakpoint regression integrated into authenticated three-engine/six-profile browser suite. New CI pending. Road Assistance 48021063796 failed receipt replay; explicit RETURNING fix cb4b835 in separate PR. ITB browser issue remains open. No deploy.

- 2026-12-08 | 0a4dec0 Validate 48024481435 and Office 48024481275 PASS (admin drawer). A09-02 adds header keyboard selection for category and product, local scroll visibility and Escape regression, screenshots across six profiles/three engines. New CI pending, no prod deployment.

- 2026-12-22 | Karta warsztatowa. Testy projekcji danych PASS lokalnie na Node 26. Ręczna weryfikacja na sześciu profilach: zatwierdzone zamówienie z datą akceptacji i rewizją oraz pozycją RPM-00032 lub RPM-00033 → Pozycje → Karta warsztatowa. Porównaj ilość, opcje, nr i rewizję. Dane kontaktowe, ceny oraz treść notatki EGT nie trafiają do wydruku. Wykonawca sprawdza notatkę w panelu. Nowe, anulowane i wysłane nie pokazują przycisku. Sprawdź odmowę otwarcia okna oraz podgląd A4 z kilkoma pozycjami. Test wydruku i odbiór RWD NOT RUN.

- 2026-12-30 | W KODZIE | CI PostgreSQL 16 w .github/workflows/validate.yml. Usługi admin_fixture_db i postgres używają osobnych tmpfs do 512 MiB. Krok Verify PostgreSQL storage is temporary wymaga PG_VERSION na tmpfs i braku wolumenów Docker w kontenerze. Po zatrzymaniu usługi dane znikają. Dotyczy wyłącznie testów. Wyniki sprawdź w Validate dla danego SHA.

- 2027-01-02 | Configurator Launch QA: `tests/shop-availability.test.mjs`, `tests/manifold-inquiry.test.mjs`, `tests/order-route-security.test.mjs` pokrywają domyślne OFF/ON, ścisły format danych, awarię DB, niewiążące zapytanie, zmianę trybu w trakcie, blokadę zlecenia bez operacji ubocznych. `scripts/test-shop-availability.mjs` uruchamia wyłącznie loopback z izolowanym PostgreSQL: 6 profili RWD × Chromium/Firefox/WebKit, publiczna strona, zapytanie e-mail/Messenger, admin, trwałość po reload, kombinacje ON/OFF, stary URL oraz nieautoryzowane API. Wyniki CI i odbiór fizycznych urządzeń do potwierdzenia; nie testować prawdziwych zamówień ani płatności. Przed aktywacją produkcji potwierdzić live SHA, stan zdrowia i dostępność wycen opublikowanych RPM SKU.

- 2027-01-02 | W KODZIE | scripts/test-shop-availability.mjs sprawdza wybór kolektora z banera, PL/EN, mobilny przycisk po przewinięciu i brak publicznych wywołań katalogu. Test w izolowanej bazie, bez rzeczywistych zamówień.
