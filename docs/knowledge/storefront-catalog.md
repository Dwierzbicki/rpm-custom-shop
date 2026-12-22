# Katalog RPM Custom

2026-12-22 · W KODZIE · Audyt ścieżki wyceny
Obie gałęzie intercoolerów łączą wyniki po prefiksie, z mapowaniem pięciu grup w fmic-category-membership.ts. Nie dodajemy rekordów ani nie zmieniamy klasyfikacji źródłowej. Globalne liczniki drzewa nadal dotyczą źródłowych przypisań. Wymiary oraz średnica króćców pochodzą z nazwy wybranego SKU. FMIC wymaga potwierdzenia, koszyk RPM zachowuje tryb zamówienia. Skrót w banerze respektuje ustawienie sekcji produkcji.
Regresja w tests/intercooler-audit.test.mjs i skryptach homepage-pillars oraz shopping-flow. Do sprawdzenia wizualnego na sześciu profilach w PL/EN, bez wysyłania zapytania.

2026-12-22 · W KODZIE

Publiczna lista główna bez frazy pobiera najpierw `part=cards`. Łączna liczba pozycji pochodzi z tego samego zapytania po grupowaniu, przed paginacją. Dla pustej dalszej strony osobne zliczenie pozwala wrócić na prawidłową stronę. Po otrzymaniu kart klient pobiera `part=filters`. Błąd liczników nie usuwa kart. Powtórzenie filtrów pobiera tylko liczniki. Zmiana kryteriów anuluje stare żądanie. Domyślna odpowiedź API, wyszukiwanie, kategorie i podgląd administratora zachowują pełną odpowiedź.

Skrót dostępności korzysta z istniejącego stanu magazynowego. Wariant decyduje o kodzie, cenie i dostępności. Widok listy i siatki zachowują przejście na kartę i dotychczasową wycenę.

## Kontrola
- `node --test tests/catalog-progressive.test.mjs` sprawdza zapytania przy użyciu atrap, zakres API i odzyskanie liczby wyników.
- Ręcznie sprawdź pierwsze wejście po wygaśnięciu pamięci podręcznej oraz powtórkę, ceny, wybór dostępności, sortowanie, kolejną stronę, warianty i powrót z produktu. Porównaj PL i EN na telefonie, tablecie i komputerze.
- Symuluj błąd pobierania filtrów. Karty mają zostać na ekranie, a w panelu filtrów powinien być dostępny przycisk ponowienia.

## Kierunek sprzedaży · PLAN
Docelowo standardowe części klient kupi bezpośrednio w sklepie. Przed aktywacją potrzebne są potwierdzenie konkretnego SKU i dostępności przy finalizacji, ponowne przeliczenie ceny, koszt i termin dostawy, bezpieczna obsługa powtórzeń zamówienia i testy płatności w środowisku testowym. Osobno ustalić zasady dla wyrobów na zamówienie. Brak zmian w sprzedaży i indeksowaniu w tym etapie.

## 2026-12-22 · W KODZIE · Wyszukiwanie i historia
Formularz strony głównej kieruje do /sklep?q= (120 znaków). Karta produktu pozwala włączyć historię dla bieżącej karty przeglądarki. Na stronie głównej i pod wynikami widoczne są ostatnie cztery unikalne SKU i nazwy. Wyczyszczenie wyłącza zapis. Ceny i dostępność pobieramy ponownie po otwarciu produktu. Sprawdzić PL/EN, brak zgody, niedostępne sessionStorage, powrót w historii i wyczyszczenie. Testy logiki w tests/recent-parts.test.mjs.

## 2026-12-22 · FMIC, pakiet 1–6 · W KODZIE

W /admin/suppliers/pricing kontrola katalogu obejmuje dostępne pozycje z widocznych kategorii. Raport JSON jest stronicowany po 1000 SKU. Odczyt 2026-12-22 wykazał 133469 dostępnych produktów, w tym 5322 bez obrazów. Spośród 133423 opublikowanych opisów nie było identycznych po ujednoliceniu spacji i wielkości liter. To nie ocenia podobieństwa treści. Trzy krótkie opisy Sparco poprawia reviewedCopy do zmiany nazwy lub pierwotnego tekstu. Dwa pozorne odwrócone zakresy lat znajdowały się w numerach SPRK-2035-2022-P12 i US-ST-SPRK-2035-2022.

1. Panel sprawdza stronę FMIC po dokładnym SKU. Publikacja wymaga zatwierdzenia konkretnego zdjęcia i praw do niego, ponownego odczytu produktu i kontroli obrazu. Zachowujemy zdjęcie przy następnym imporcie wyłącznie dla tego samego SKU, nazwy, adresu, MPN i EAN przy pustej galerii źródłowej. Nowa galeria XML ma pierwszeństwo. Zdjęcie poglądowe HEL nie jest zdjęciem wariantu. Błąd w galerii przełącza na pozostałe zdjęcia.
2. Metadane używają nazwy, kodu i treści bez powtarzania pierwszego zdania. Dane Product i BreadcrumbList dla wyceny nie zawierają oferty ani ocen. Bez zmiany indeksowania lub mapy witryny.
3. Dwa publiczne adresy TOMSON w app/lib/fmic-watch.ts. Na Render odczyt po uruchomieniu i co dobę na instancję. Wynik w pamięci, restart go usuwa. RPM_PRICE_WATCH=0 wyłącza pobieranie. Brak potwierdzenia zasad odczytu, kodu, waluty i ceny brutto za sztukę wyklucza porównanie. Bez zmiany cen RPM.
4. XML to prywatna próba, bez przesyłania do Google. Wymaga opublikowanego opisu, marki, GTIN z prawidłową sumą kontrolną, zdjęcia ze statusem ok i braku kolizji z katalogiem RPM. Filtr liczbowy i automatyczna kontrola obrazu nie potwierdzają tożsamości GTIN ani praw do zdjęcia. Limit 5000 kandydatów, powyżej błąd zamiast ucięcia. Przed publikacją potrzebna jest bezpośrednia sprzedaż, publiczna dostępność strony, kontrola danych producenta, pochodzenia treści, dostawy, zwrotów i niezależna zgoda. Plik wyklucza Free_listings i Shopping_ads.
5. Reguły uzupełniające w app/lib/fmic-display.ts obejmują detailing i pary rura–kolanko z kontrolą nazwy i średnicy. Dla 48 i 48,3 mm sugerowanie jest wyłączone. Brak deklaracji dopasowania do auta.

QA lokalne PASS dla reguł i PostgreSQL 18 (zachowanie zdjęcia, usunięcie po zmianie MPN). Testy w tests/fmic-commerce.test.mjs, tests/seo-policy.test.mjs, scripts/test-admin-partner-ui.mjs. Po wdrożeniu sprawdź KWR1M076, KWR1M048, 01090R3.B, podgląd zdjęcia bez zapisu, monitoring i pobranie XML w panelu. Cofnięcie kodu nie cofa ręcznie zatwierdzonych zdjęć. Bez migracji.

## 2026-12-22 – TOMSON i szkice FMIC

Po #204 monitor odrzucał oba adresy, ponieważ stosował także zakazy innych robotów i skracał wzorce do pierwszej gwiazdki. Zmiana do weryfikacji na produkcji w app/lib/fmic-watch.ts rozdziela grupy RPMCustomPriceMonitor i domyślne, sprawdza wzorce razem z parametrami i respektuje Crawl-delay (minimum sekunda, ponad 30 sekund wstrzymuje odczyt). Nie stosuje wyjątków Allow. Brak potwierdzenia reguł lub dopasowania SKU i ceny nie daje wyceny. Bez zmian cen i listy adresów.

Odczyt bazy po #204 wykazał 46 nieopublikowanych opisów, wszystkie miały tekst i SKU. Raport JSON dodaje descriptionStatus (szkic, brak, opublikowany) bez treści szkicu. XML nadal używa tylko opublikowanych opisów. Testy regresji w tests/fmic-commerce.test.mjs. Po wdrożeniu sprawdź obie pozycje TOMSON i raport pierwszej strony. Bez migracji.

## 2026-12-22 – rozszerzenie kontroli FMIC po #205

#205 działał na produkcji (f81ee11). Nowa zmiana do weryfikacji rozszerza listę TOMSON o TS-0205-1131, TS-0205-1271, TS-0205-1272 i TS-0203-1221. Kody sprawdzone w panelu porównania RPM i na kartach TOMSON. TS-0205-1300 pominięty z powodu braku w XML. Tylko odczyt. Pierwsze otwarcie może czekać na sześć kolejnych odczytów.

Kontrola w panelu opisów: 46 nieopublikowanych pozycji zawierało SKU. Po zastąpieniu kodu i numeru części 25 tekstów tworzyło 7 grup powtórzeń (6 cewek, 2 świece, 4 sondy, 4 czujniki wału, 4 i 3 czujniki ciśnienia, 2 pompy). Prywatny raport JSON dodaje draftWarnings dla szkiców w granicach każdej paczki. To wskazówki redakcyjne, bez potwierdzania zgodności z pojazdem. Przed publikacją odróżnić 026154401F-Z od 026154401F i sprawdzić średnice dla 026210A. Nie publikowano szkiców.

Podgląd FMIC dla ALF-4-147-B, -FTR i -G pokazał wspólny HEL_Brakeline.jpg. Blokada w podglądzie, zapisie i kwalifikacji do XML obejmuje także ten plik. Lista zdjęć przesuwa przewody HEL na koniec. 15 innych sprawdzonych kart z początku listy nie zwróciło kandydatów. Nie uzupełniać zdjęć z sąsiednich SKU.

Lokalne testy Node 12/12 i izolacja szkiców PostgreSQL 18 PASS. Po deployu sprawdź sześć cen, paczkę JSON nr 5 oraz ALF-4-147-G bez zapisu. Bez migracji.

## 2026-12-22 – porównanie trzech sklepów

Po wdrożeniu #206 (f6ea80a) potwierdzono 6 odczytów TOMSON i odrzucenie wspólnej grafiki ALF-4-147-G. Rozszerzenie do weryfikacji dodaje Inter-Rally (TS-0203-1041, TS-0205-1272) oraz 4Turbo (TS-0205-1131). Stałe adresy w app/lib/fmic-watch.ts. Każdy sklep ma osobne reguły robots.txt, odczyt sekwencyjny wewnątrz domeny, ścisły kod i cenę brutto PLN. Brak wyniku przy niejednoznaczności. Dostępność i transport wymagają sprawdzenia. Cena katalogowa RPM bez zmian.

Testy lokalne 14/14, w tym różne formaty brutto i odrzucenie innych wariantów. Test panelu w scripts/test-admin-partner-ui.mjs rozróżnia ten sam SKU u dwóch sprzedawców. Na produkcji sprawdzić w Ceny i marże → Porównaj ceny sklepów. Bez migracji.


### Rozszerzenie kontroli FMIC
W Ceny i marże → Porównaj ceny sklepów kolejka obejmuje 121 adresów (118 kodów). Odczyty dzienne, sekwencyjne na domenę. Ponowne kliknięcie pobiera stan kolejki. Filtr „Taniej u konkurencji” wymaga potwierdzonej ceny i dostępnej oferty RPM. Brak automatycznej zmiany cen.
W Sprawdź dane produktów → Sprawdź zgodność 46 szkiców kontrola porównuje pierwotny tekst, kod, nazwę, MPN i EAN. Zapis po potwierdzeniu wycofuje całą transakcję przy niezgodności. Nie publikuje treści. Poprzednia wersja w app/lib/fmic-draft-batch.ts. Karty Bosch służą wyłącznie do porównania zdjęć.
Roboczy XML uzupełnia brakującą markę tylko przy zgodnej nazwie i rodzinie kodu (FP-FILTER, TS, BOS). Pozostałe warunki jakości i wykluczenia emisji pozostają. Sprawdzić wyszukiwanie TS02031041 i 0221504800BOS oraz pary rur i kolanek 89 i 102 mm. Bez migracji. Testy regresji w tests/fmic-commerce.test.mjs i scripts/test-admin-partner-ui.mjs.


### 2026-12-22 • Kontrola cen i katalogu po #208 (do weryfikacji produkcyjnej)
Źródła w app/lib/fmic-watch.ts, fmic-watch-history.ts oraz instrumentation.ts. 503 stałe adresy, 500 kodów z ceną w FMIC. Nie jest to liczba potwierdzonych odczytów. Sidovski wymaga symbolu produktu i ceny brutto za 1 sztukę. Wyklucz ilości zbiorcze oraz niejednoznaczne warianty. Zasady robots.txt, odczyt sekwencyjny, zatrzymanie domeny po 403/429 lub trzech kolejnych błędach. Flaga RPM_PRICE_WATCH=0 wyłącza skanowanie.
Historia powstaje po odczycie sklepu na Renderze. Nowa tabela rpm_fmic_competitor_daily z kluczem (sku,shop,day), jeden ostatni poprawny pomiar dziennie w Europe/Warsaw. Panel wyświetla 30 dni. Bez kasowania starszych pomiarów. Brak danych nie jest ceną zerową. Wycofanie przez powrót do #208 zostawia tabelę bez użycia. Przed zmianami istniejących danych potwierdzić backup. Bez automatycznej zmiany ceny RPM.
W panelu sprawdzić filtr ofert, sortowanie różnic w groszach, historię, 10 propozycji PL/EN i podgląd zdjęć Turbosmart. Źródła przypisane po kodzie na eu.turbosmart.com. Podgląd nie przyznaje praw do publikacji. Sprawdzić oryginał, wygląd i zgodność wariantu. XML roboczy uwzględnia kolejne rodziny FMIC.Pro, Menzerna i ECUMaster przy zgodnym tytule. Bez wysyłki do Google.
Próby wyszukiwania: BKR6E11, TS 0203 1041, 0 258 007 353, 030 906 262 G. Odniesienia do Bosch 0258007353 służą wyszukiwaniu, zgodność z pojazdem wymaga osobnego sprawdzenia. Porównano https://plenty.parts/parts/bosch/mixture-formation/0258007353 i https://motoplatforma.com/p6583%2Csonda-lambda-bosch-0-258-007-353-0258007353-audi-bentley-seat-skoda-vw.html .
Testy w tests/fmic-commerce.test.mjs, scripts/test-admin-partner-ui.mjs i scripts/test-shopping-flow-ui.mjs. Dodatkowo sprawdzić podpowiedzi akcesoriów do mycia i dobór szerokości zdjęć Cloudinary. Rzeczywiste Core Web Vitals mierzyć osobno od testów automatycznych.

## 2026-12-22 – audyt katalogu i scenariusze cenowe
POTWIERDZONE na #209, odczyt bazy produkcyjnej. 133469 aktywnych widocznych SKU, 5322 bez zdjęć, w tym 4722 według nazwy przewodów hamulcowych HEL. 46 szkiców po korekcie bez publikacji. Cztery opublikowane opisy poza zakresem długości, bez powtórzeń całych tekstów po normalizacji spacji i wielkości liter. Puste EAN 114486, puste MPN 0. Obecność numeru nie potwierdza parametrów ani zgodności.
W KODZIE. Filtr wg sklepu, oddzielne odczyty bez ceny, kalkulator dla jednej oferty na kwotach brutto. Użytkownik podaje łączny koszt sztuki i minimalną marżę od sprzedaży. Minimum zaokrąglane w górę do grosza, propozycja to większa z minimum i niższej z cen RPM i konkurenta. Bez zapisu, podatków i automatycznych zmian. Dodatkowy TS-0551-1011 sprawdzony z nazwą i kodem TOMSON. Nie porównywać różnych średnic pod jednym SKU.
DO WERYFIKACJI. W sześciu profilach sprawdzić panel, numery na karcie, zdjęcia powiązane, checkout i powrót do koszyka. Próby wyszukiwania OE: 030 906 262 G, SKU: TS–0551–1011, BKR6E-11-NGK. XML tylko do kontroli, adresy spoza kart RPM odrzucane. Bez migracji.

Odczyt uzupełniający: MPN równy SKU we wszystkich 133469 wierszach. 56 niepustych EAN poza formatem 8, 12–14 cyfr (bez weryfikacji sumy). Po zastąpieniu dokładnego SKU i MPN znakiem # oraz normalizacji spacji i wielkości liter 39700 opisów źródłowych w 17006 powtarzalnych grupach. To sygnał do przeglądu wariantów. Raport JSON publishedWarnings porównuje tylko paczkę, także skrócony kod Bosch. Trzy krótkie opisy mają już poprawki prezentacyjne Sparco, długi ECU-EMU-BLACK wymaga oceny przed XML.

## Supplier review · 2026-12-22
- Admin pricing → Kontrola katalogu FMIC → Wczytaj kolejkę. Private GET quality?mode=review reads up to 1000 active missing-image rows outside HEL, with source links prioritised locally. No image licence inferred. Check exact variant and rights separately.
- 36 candidate PL/EN texts require matching names and SKU plus matching EAN for Bosch/NGK. Strongflex diameter comes from supplier SKU only. No write or public fallback. Similarity counts (39,700 products, 17,006 groups) and top 50 sample pairs are a dated snapshot, not an automatic duplicate verdict. Compare published bodies after SKU/MPN substitution, whitespace folding and lowercase.
- Five additional Inter-Rally comparisons for existing codes. Retain per-store robots and unit checks. Two reciprocal detailing matches use exact names and category. Variant SEO prefixes are restricted to 271148A/B sizes.
