# Roadmap
2026-11-26 | kolejność proponowana na podstawie rozmowy
| Etap | Status | Warunek ukończenia |
|---|---|---|
| Wspólne kategorie i katalog | W KODZIE | CAT-01–04, benchmark |
| Wspólna karta i warianty | W KODZIE | PDP-01, poprawna konfiguracja |
| Wspólny koszyk | W KODZIE | CART-01, weryfikacja cen |
| Wspólny checkout | PLAN | ORD-01, źródła realizacji, idempotencja |
| Power Builder | PLAN dalszego rozwoju | Weryfikacja reguł i kompatybilności |
| Przygotowanie publicznej sprzedaży | PLAN | bezpieczeństwo, dostawa, płatności, e-maile, E2E; osobna zgoda na publikację |

Ostatni sprawdzony deploy: 83000d99 live 2026-11-26. Nie utożsamiaj z akceptacją funkcjonalną. Kolejny krok: regresja wspólnego katalogu przed rozbudową checkoutu.

2026-11-26 | Koszyk Premium i jawne stany gotowości w kodzie; wspólna finalizacja nadal PLAN. Przed jej uruchomieniem wymagane uzgodnione reguły dostawy, płatności i model realizacji obu źródeł (nie odblokowywać starego endpointu zamówień).

2026-11-26 | Variant Manager V1 W KODZIE: osobna tabela, ręczne skany, decyzje bez publikacji. Następnie walidacja na aktualnym feedzie, grupy kolorów, indeks storefront przed paginacją, PDP wybór dokładnego SKU, benchmark przed/po. Warianty techniczne turbo dopiero po zweryfikowaniu osi i kombinacji.

2026-11-26 | VAR PDP W KODZIE: wyłącznie zaakceptowane rodziny, linki do konkretnych SKU, live cena/stan i fail-closed przy konflikcie. Następnie wydzielony indeks członkostwa/rodzin dla listingów, zgodne filtry/SKU search przed paginacją i benchmark cold/warm. Nie zatwierdzano grup masowo.

- VAR PLP W KODZIE: grupowanie przed LIMIT, liczniki i filtry rodzin. Indeks materializowanego członkostwa/inkrementalna synchronizacja nadal PLAN; benchmark pełnej skali wymagany przed masową akceptacją HEL.

- VAR PERF: root-local grouping activation in code, no migration yet. Next measure full public API, then design durable membership index and incremental refresh before bulk review. No mass approval.

- VAR INDEX / SYNC W KODZIE: opcjonalny indeks członkostwa z migracją/rollback, automatyczne odświeżenie kandydatów po udanym ręcznym XML, przyrostowe zapisy (pełna detekcja). Uruchomienie migracji na kopii/produkcji po osobnej zgodzie, następnie benchmark i grupowe zatwierdzanie z kontrolą zakresu. Bez zmian decyzji istniejących rodzin.

- VAR INDEX AKTYWNY; benchmark pilotażu PASS funkcjonalnie, wykrył wolny root/producer. VAR-PERF-02 pushdown and single-facet cache reuse W KODZIE. Pełny root nadal wymaga obliczenia rozkładu producentów na zimnym cache; po pomiarach rozważyć materializację atrybutów, oddzielna autoryzacja DDL. Bulk approval nadal PLAN.

- VAR-BATCH v1 W KODZIE: manually selected page-local approval max 20, all-or-nothing live verification. Next pilot controlled approval by owner and repeat API benchmark, then category-level reviewed batches if performance/correctness confirmed. No mass production changes executed.

- VAR-BATCH v2 W KODZIE: category filtering and max100 explicit snapshots, bulk undo, live reduction per scope. Controlled pilot and benchmark before mass HEL publication. No automatic approval.

## 2026-12-22 – przegląd przed sprzedażą
GitHub main i Render live e8fcae4 (deploy 9 grudnia). Validate i Office PASS na gałęzi #184, brak wyniku dla samego commitu scalającego. 16 otwartych PR. Historyczne CI gałęzi nie potwierdza zgodności z aktualnym main.

1. Stan publiczny: strona główna, koszyk i instrukcja zamawiania wymagają dostępu testowego. GET konfiguratora działa. Nie zmieniano danych produkcyjnych.
2. Regresja 2JZ, T4 Twin Scroll, 2 × 44 mm, bez EGT, TermShield: 5600 zł, dotychczasowe CTA przekierowuje gościa na logowanie. Propozycja na gałęzi: gość kopiuje zapytanie po aktualizacji ceny, bez notatki EGT i bez zapisu koszyka. Tester z ważną sesją zachowuje koszyk. Testy logiki Node 4 PASS lokalnie. Sprawdzić UI na 6 profilach z responsive-testing.md, także odmowę kopiowania, Escape, powrót i zmianę wariantu. Odbiór wizualny NOT RUN.
3. UX: sprawdzić #157 po aktualizacji bazy, zachować istniejące kategorie i styl. Linki nawigacji do zamkniętych stron nadal wymagają sesji.
4. FMIC: cart-readiness.ts rozdziela zapytanie dostawcy i koszyk ręczny. Wymagany test świeżości SKU, marży i dostępności bez zmian w cenach produkcyjnych.
5. Checkout: api/orders przyjmuje requestOnly. #103/#104/#116 mają konflikty. Przenieść selektywnie funkcje i testy na aktualny model zgłoszenia. Przy kurierze wymagany aktywny przelew. Nie pobierać opłat przed potwierdzeniem.
6. Produkcja: powiązać specyfikację z zaakceptowanym zgłoszeniem, ustalić kolejkę i zaliczkę. Nie wysyłać automatycznie wiadomości z konfiguratora.
7. MotoLab: #185 bazuje na gałęzi #184, wymaga ponownego testu na main. #186 to sam adapter P24 sandbox. #39 ma konflikt, #100 ma nieudany Validate. Zachować ręczną akceptację kompatybilności.
8. Przed otwarciem: odświeżyć #164–166, zweryfikować odtworzenie bazy (#149), pomiary publiczne (#162), pocztę i pełne E2E. Osobno zatwierdzić zdjęcie blokady, indeksowanie, płatności i wysyłkę.
