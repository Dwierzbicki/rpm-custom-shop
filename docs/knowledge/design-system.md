# Design System
2026-11-26 | decyzje projektowe
- Motorsport Dark, spójne karty, oszczędne akcenty, czytelne ceny i CTA, PL/EN. Zachowuj istniejące style, nie wymyślaj drugiego motywu.
- Header: kategorie w nagłówku, hamburger na węższych ekranach, wyszukiwarka i koszyk. Stabilny układ bez migania.
- Listing: wspólna siatka/lista, drzewo kategorii, filtry, obsługa dużych wyników. Zachowaj zaznaczenia i scroll.
- PDP: wspólna galeria, specyfikacja, cena, warianty i CTA dla obu źródeł.
- Power Builder: zaakceptowany układ głównych kategorii po lewej, lista w centrum na desktopie. Mobilnie adaptuj bez zasłaniania treści.
Źródła: dotychczasowe decyzje użytkownika, app/components/storefront/, rpm-ui-ux-designer. Dokładne tokeny i breakpointy sprawdzaj w aktualnych CSS. Weryfikacja wizualna po nowych zmianach: NOT RUN.

## Responsywność
2026-11-26 | Każdą zmianę UI (także admin i narzędzia) implementuj i testuj w ramach tego samego zadania dla mobile, tablet i desktop; tablet w obu orientacjach. Obowiązkowe profile i kryteria w docs/knowledge/responsive-testing.md. Raportuj osobne wyniki funkcjonalne i wizualne dla każdej klasy; brak obowiązkowego testu blokuje pełny odbiór. Emulacja nie oznacza testu fizycznego urządzenia. Funkcje hover mają odpowiednik dotykowy i klawiaturowy. Nie ukrywaj krytycznych akcji na małym ekranie.

- 2026-11-26 | W KODZIE: pojedynczy wybór nadwozia w PDP przez natywne radio i siatkę dwóch kolumn, min. wysokość 44 px, focus, PL/EN. Szablony kolektorów w panelu produktów. Testy RWD wymagane.

- 2026-11-26 | RPM Custom w karuzeli marek, z własnym istniejącym logo /optimized/logo.webp; filtr producenta pokazuje RPM Custom w pierwszych opcjach, również gdy jest jedyną marką kategorii. Bez duplikowania produktów i bez osobnego drzewa kategorii.

- 2026-11-26 | Jeden PDP niezależnie od punktu wejścia; brak etykiety DEMO na prawdziwych kartach polecanych. Natywne linki pozwalają na kopiowanie URL, otwarcie w nowej karcie i nawigację wstecz.

- 2026-11-26 | PDP: wspólna hierarchia zakupu, galeria o niezależnych proporcjach, poziomy scroll miniatur, najważniejsze parametry pod hero, cena i dopłaty, oznaczenie na zamówienie, mobilny pasek z ceną łączną i CTA po przewinięciu głównego CTA. Community: współdzielone tokeny Motorsport Dark zamiast osobnego różowo-fioletowego motywu. W KODZIE, RWD do potwierdzenia.

- 2026-11-26 | PDP Premium Performance V2: zaakceptowano kierunek mniej ramek, większa typografia, oddech 32–60 px; zakup i najważniejsze parametry obok galerii, specyfikacja turbo w grupach ogólne/sprężarka/turbina/smarowanie i chłodzenie/pozostałe. Inne produkty mają wspólną ogólną grupę bez wymyślania parametrów. Waga wysyłkowa nie jest widoczna w identyfikacji, pozostaje w API i danych logistycznych. MPN/EAN tylko jeśli istnieją, SKU/producent bez powtórzeń. Gwarancja i dostawa oddzielone od specyfikacji. W KODZIE; RWD do potwierdzenia.

- 2026-11-26 | PDP konfigurowalny: niezapadający się placeholder 5:4, najważniejsze parametry i wyróżniony opis pod galerią na desktopie, po konfiguratorze na mobile/tablet portrait. Zwykły PDP: opis przed szczegółową specyfikacją. Grupy BMW/flansza/WG/EGT jako natywne radio w kafelkach z dopłatą, licznik wymaganych wyborów, neutralne nieaktywne CTA. Nie zmieniamy danych ani reguł cen/WG. W KODZIE, testy RWD do potwierdzenia.

- 2026-11-26 | PDP: usuwamy blok „Najważniejsze parametry” dla rzeczywistych kolektorów wydechowych (liść nadrzędny/nierdzewne/żeliwne, nie elementy kolektora). Pełna specyfikacja, opis, galeria i konfigurator pozostają. Turbosprężarki i pozostałe kategorie zachowują skrót parametrów. Usuwamy także pasek kotwic sekcji ze wspólnego PDP, zgodnie z wcześniejszym wycinkiem użytkownika; sekcje docelowe pozostają. W KODZIE.

- 2026-11-26 | Kafelki wariantów: jedna ramka akcentu po wyborze myszą/dotykiem, bez dodatkowego cienia i zewnętrznego focus-within. Focus klawiaturowy zastępuje ramkę jasnym obrysem wewnętrznym (:focus-visible), nie usuwa sygnału dostępności. W KODZIE.

- 2026-11-26 | Social sharing: Open Graph PL, nazwa produktu, krótki opis, kanoniczny URL, rzeczywiste zdjęcie; własne Cloudinary pad 1200×630, brak zdjęcia → grafika marki 1200×630 bez fikcyjnego produktu. Twitter large image. W KODZIE; blokada sklepu pozostaje.

- 2026-11-26 | Koszyk Premium: szerszy layout, linie oddzielone delikatnym separatorem, zdjęcie contain / wspólny placeholder, podsumowanie na desktopie i pod listą na mobile/tablecie, pojedyncze CTA zależne od źródła. Koszyk mieszany pokazuje dwie grupy i jawny komunikat zamiast nieaktywnego formularza FMIC. Checkout bez DEMO, warianty w podsumowaniu. W KODZIE.

- 2026-11-26 | Stabilizacja konfiguratora: wewnętrzny WG nie znika z siatki po zmianie flanszy, lecz staje się disabled i ma stały opis dostępności. Cena bazowa/dopłaty pozostają w dwóch stałych wierszach, także przy 0 PLN. Opcjonalny TermShield w dwóch kafelkach, bez zmiany domyślnej ceny.

- 2026-11-26 | Konfigurator kompaktowy: mniejsze odstępy grup i kafelków (min. 44px cel dotykowy), stała geometria WG, łączna cena brutto bezpośrednio nad głównym CTA oraz pływający pasek ceny/zakupu na wszystkich profilach, gdy górna cena opuści ekran i dolne CTA nie jest jeszcze całe widoczne. Gdy dolne podsumowanie widoczne, pasek ustępuje; mobile zachowuje dotychczasowy pasek po przewinięciu CTA. W KODZIE.

- 2026-11-26 | Admin: kontrola linków w Zaawansowanych i szybkich działaniach pulpitu; wybór zakresu, start/pauza/wznowienie, postęp, raport CSV i lista problemów. W KODZIE; RWD do potwierdzenia.

- 2026-11-26 | Zaawansowane: osobne widoki Audyt zdjęć, Opisy i parametry, RPM Variant Manager. Usunięto duplikaty zakładek z FMIC Catalog Center, zachowano skróty pulpitu i przekierowania starych adresów. Wspólny styl centrum jakości (karty KPI, responsywne akcje, przewijane tabele). Variant Manager: skan zakresu, filtry, rozwijana rodzina i decyzje. W KODZIE, RWD do weryfikacji.

- 2026-11-26 | Pulpit nie powiela rozbudowanych kart automatyzacji opisów/audytu zdjęć. Szybkie działania prowadzą do osobnych centrów; ogólny KPI opublikowanych opisów zachowany.

- 2026-11-26 | PDP dostawcy: zwarty selektor kolorów z tekstową nazwą PL/EN, swatchem, indywidualną ceną, oznaczeniem wybranego i niedostępnego SKU. Link do pełnej karty konkretnego SKU; bez zmiany konfiguratora kolektorów. W KODZIE, RWD NOT RUN.

- VAR PLP: karta zachowuje nazwę, SKU, zdjęcie, cenę i stan rzeczywistego reprezentanta, ma dyskretny licznik kolorów. Nie pokazujemy fikcyjnej ceny od ani syntetycznego SKU. W KODZIE; RWD NOT RUN.

- PLP: compact colour swatches under title, selected colour text, unavailable marker, max six initial choices plus expansion, 44 px touch targets; individual image/price/stock/SKU updates without leaving listing; opening product uses selected SKU. Unmatched colours accessible on PDP only. W KODZIE.

- 2026-11-26 | PLP desktop wide: main container max 1800px (only .rpm-shop-page with direct .fmic-plp), 4 columns at 1151–1365px, 5 from 1366px, narrower unchanged; 240px filter sidebar, compact card spacing, CTA full width on narrower desktop cards. List mode, PDP, home, checkout unchanged. Page size remains 24. W KODZIE; RWD pending.

- 2026-11-26 | Wspólny desktop shell: od 1366 px header, główne sekcje HP, MotoLab/community na HP, listing i stopka korzystają z limitu 1800 px oraz 24 px marginesu wewnętrznego; PDP, koszyk i Power Builder do 1600 px. Bez rozszerzania tekstów opisowych, formularzy konta/checkoutu, stron informacyjnych ani admina. Mniejsze ekrany bez nowych reguł. W KODZIE; weryfikacja wizualna do wykonania.

- Variant Manager bulk review: checkbox beside pending family only, select current page, live count of selected families/SKU/reduction, clear and explicit confirm; 44px row selection target and wrapping toolbar, mobile stacked; no select-all catalogue or cross-page selection. W KODZIE, RWD pending.

- VAR-BATCH UX: domyślny filtr Do zatwierdzenia; po udanym zatwierdzeniu paczki automatyczny powrót na pierwszą stronę oczekujących w tym samym zakresie i wyszukiwaniu. Toolbar nie znika na stronach bez oczekujących, działania nieaktywne, skrót Pokaż oczekujące. Bez automatycznego zaznaczenia lub publikacji kolejnej paczki.

- VAR-BATCH v2: category path selector, 20/50/100 page size (default20), compact swatches using shared color mapping, active reduction KPI per rule, approved filter enables explicit bulk revert, selection stays page-local; no auto-approval. Responsive wrapping and existing touch targets. W KODZIE.

- 2026-12-05 | Karta produktu RPM i FMIC. Desktop od 901 px pokazuje galerię po lewej i nazwę, producenta, SKU oraz ofertę po prawej. Na węższych ekranach kolejność to nazwa, oferta, galeria, warianty i akcja. Cena brutto i stan tworzą wspólną kartę nad wariantami, a skrót parametrów pozostaje pod panelem akcji. Dla FMIC akcja jasno wskazuje przygotowanie wyceny z koszyka. Źródła: FmicProductPreview.tsx i fmic-product-final-overrides.css.

- 2026-12-06 | W KODZIE. Nagłówek do 800 px ma dwa rzędy: kategorie, logo i akcje u góry; pełna wyszukiwarka poniżej. Katalog do 900 px używa przycisku „Filtry” z liczbą aktywnych kryteriów i panelem zwijanym przyciskiem „Pokaż wyniki” lub klawiszem Esc. Na desktopie pole wyszukiwania i filtry zachowują swój układ z panelem po lewej. Karty w katalogu mają ciemny placeholder i osobne oznaczenia „Dostępny”, „Na zamówienie” oraz „Niedostępny”. Źródła: `header-motorsport.css`, `FmicPreview.tsx`, `FmicListingCard.tsx`.

- 2026-12-06 | W KODZIE. Strona główna zaczyna się od wejścia do katalogu i kotwicy do kolektorów RPM Custom. Skróty do turbosprężarek, intercoolerów i wydechu używają tras wspólnej taksonomii. Kolektory RPM Custom są wydzielone z polecanych produktów, a kafelki produktów konfigurowalnych opisują cenę bazową brutto. MotoLab pod katalogiem korzysta z tego samego rejestru narzędzi co nagłówek. Źródła: `HomeSections.tsx`, `ProductCard.tsx`, `MOTOLAB_TOOLS` i `homepage-responsive.css`.

- 2026-12-06 | W KODZIE. Zdjęcie MotoLab to obróbka istniejącej fotografii samochodu z otwartą komorą silnika z `public/cars`. Ciemniejsze otoczenie, chłodne światło na silniku i czerwony akcent nawiązują do banera strony głównej. Zasób WebP ładuje się leniwie, a kadr w ramce 3:2 na telefonie skupia się na silniku. Źródła: `HomeSections.tsx`, `motolab.css`, `public/motolab/engine-bay-motorsport.webp`.

- 2026-12-06 | W KODZIE. Mobilny nagłówek do 800 px ma kryjące tło i pole wyszukiwania z tekstem 16 px. Kotwica MotoLab uwzględnia wysokość przyklejonego nagłówka na telefonie i desktopie. Źródła: `header-motorsport.css`, `homepage-responsive.css` i `test-storefront-home-ui.mjs`.

- 2026-12-06 | W KODZIE. Koszyk, checkout i potwierdzenie używają wspólnych paneli, fokusu, akcentu i typografii Motorsport Dark. W checkout cena łączna, zgoda, błąd i przycisk wysłania tworzą jeden blok podsumowania. Pola formularza na telefonie mają 16 px, a po wysłaniu formularza widok wraca do góry i ustawia fokus na potwierdzeniu. Źródła: `purchase-flow.css`, `CartView.tsx` i `CheckoutView.tsx`.

- 2026-12-06 | Cat Cams: strona partnerska `/catcams` używa wspólnego nagłówka i stopki, tokenów Motorsport Dark oraz PL/EN. Wejścia z sekcji marek i ze stopki. Wyszukiwanie w RPM, katalog producenta i przygotowanie zapytania e-mail to trzy ścieżki klienta. Pytanie o dobór obejmuje kod silnika, zastosowanie i obroty, modyfikacje oraz opcjonalny numer części. Zdjęcia i logo serwujemy lokalnie z `public/brands/cat-cams/`. Źródła producenta: [logo](https://www.catcams.com/portals/0/landing/landing_logo.gif), [wałki VAG 1.8T 20V](https://www.catcams.com/portals/0/news_files/20.Cat%20Cams%20VAG%201.8T%2020V%20steel%20billet%20camshafts.jpg), [zbliżenie wałków](https://www.catcams.com/portals/0/HTMLpages/camshaft1a.jpg).

- 2026-12-06 | Cat Cams. Na początku strony eksponujemy BMW M50/M50TU, M52/M52TU, potwierdzony M54B30 i Toyotę 2JZ-GTE. Karty prowadzą do przykładowych numerów w oficjalnej dokumentacji, bez deklaracji stanu magazynowego. W zapytaniu zbieramy dokładny kod silnika i wariant rozrządu (VANOS/VVT-i). Główne zdjęcie jest zbliżeniem wałków z oficjalnej strony Cat Cams.

- 2026-12-06 | Cat Cams na stronie głównej. Sekcja po produktach, przed karuzelą marek, eksponuje sprawdzone silniki BMW i Toyoty, oficjalne materiały Cat Cams i dwa wejścia na podstronę. Na desktopie tekst i zdjęcie są obok siebie, na telefonie zdjęcie jest pod tekstem. Odsyłacz pełnej gamy prowadzi do sekcji produktów Cat Cams z katalogiem producenta i informacją o potwierdzaniu dostępności oraz terminu.

- 2026-12-06 | Po kolektorach na stronie głównej są cztery skróty do wyboru wersji silnika w Power Builderze. Brak zdjęcia kolektora ma ciemny placeholder z oryginalnym oznaczeniem. MotoLab pokazuje pięć narzędzi w zwartej siatce, a szczegóły „O RPM Custom” są w rozwijanym bloku. Power Builder używa nazwy narzędzia jako tytułu, na telefonie skraca nawigację do jednego przewijanego wiersza, a po wyborze przewija i przenosi fokus do nagłówka kolejnego kroku.

### Power Builder result

Use the Motorsport Dark estimate panel directly under the project identity. Put the gross parts subtotal alongside the three status controls. Each control opens a list of positions and moves focus to the chosen part when activated. Keep the system switcher and part cards next on narrow screens, followed by technical notes and PDF actions. Keep known prices and system navigation visible during price checking and show the retry at the estimate.

- 2026-12-06 | Power Builder. Usunięto krok „Charakterystyka silnika” na prośbę użytkownika. Formularz ma cztery wymagane wybory, a silnik reguł otrzymuje ustawienie zbalansowane. Zastosowanie auta nadal jest danymi wejściowymi do doboru.

- 2026-12-06 | W KODZIE. Publiczny konfigurator kolektorów korzysta z oryginalnego logo sklepu, stylistyki Motorsport Dark oraz uproszczonego nagłówka z linkami do sklepu, MotoLab, konta i koszyka. Bezpośrednio pod tytułem zaczyna się formularz z kafelkami wyboru, dopłatami przy opcjach i licznikiem wymaganych wyborów. Flansze są w siatce o dwóch lub trzech kolumnach. Wewnętrzny wastegate ma osobny wiersz, a średnice mają po cztery kafelki w wierszu. Po zmianie opcji link do zakupu pojawia się ponownie po przeliczeniu wyceny. Dodatkowe produkty są pod „Inne kolektory”, rozwijanym automatycznie po wybraniu jednego z nich. Wycena jest obok formularza na szerokim ekranie oraz pod formularzem na telefonie. Galeria poniżej wyceny pokazuje trzy całe kadry, każdy podpisany „Zdjęcie poglądowe”.

- 2026-12-22 | Karty kolektorów na stronie głównej. Nazwa, obraz i Szczegóły kierują na kartę produktu. Skonfiguruj wybiera dokładny SKU, jeśli opublikowany produkt jest konfigurowalny, ma grupy flanszy i WG oraz nie jest oznaczony jako niedostępny. Brak zdjęcia pokazuje oznaczenie i SKU. Bez zmian cen. Testy PL/EN na danych izolowanych w scripts/test-homepage-pillars-ui.mjs. Sprawdzić również docelowe dane katalogu, niezależnie od testów UI.

- 2026-12-22 | W KODZIE | FMIC, przewody HEL. Przy braku zdjęcia zatwierdzonego wariantu z rozpoznanym kolorem na liście pokazujemy próbkę z etykietą „Kolor poglądowy · Brak zdjęcia”. Próbka zmienia się z wybranym SKU, bez kopiowania zdjęć między wariantami. Jawna inna marka i oferty ręczne wykluczają oznaczenie HEL. Podpowiedzi i lista zachowują wyszukiwanie tekstowe i obsługują dodatkowo dokładny numer w formacie BMW4122RTR → BMW-4-122-RTR, w tym warianty INJ, R, X i końcówkę -1. Dla HON4134RTR zachować obie interpretacje (HON-4-134-R-TR i HON-4-134-RTR). Brak zmian danych dostawcy. Testy: scripts/test-header-search-ui.mjs, tests/listing-card-variants.test.mjs, tests/integration/compact-hel-search.test.mjs.

- 2027-01-02 | W KODZIE | ManifoldHero na stronie głównej PL/EN zastępuje baner przy aktywnym konfiguratorze i sekcji kolektorów z opublikowanymi opcjami. Linki przekazują produkt i silnik. W trybie warsztatu do 680 px po przewinięciu pojawia się dolny przycisk. Pozostałe sekcje zachowują kolejność.
