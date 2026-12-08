# A13 — macierz regresji RPM Custom

Status oznacza zakres scenariuszy w repozytorium, nie wynik wykonania testów. Każdy etap należy potwierdzić aktualnym CI i, gdzie dotyczy, smoke testem po wdrożeniu. Nie testujemy zapisów ani wysyłek mailowych na produkcji.

| Etap | Zakres | Metoda |
|---|---|---|
| A13.1 | Koszyk, checkout, zmiany cen, awaria API, ponowienie, potwierdzenie | Aktualny skrypt test-shopping-flow-ui.mjs; Chromium, Firefox, WebKit; sześć viewportów |
| A13.2 | Katalog, wyszukiwanie, filtry, karty produktów, historia nawigacji | Zweryfikować dotychczasowe skrypty listing i PDP, uruchomić na izolowanych danych |
| A13.3 | My RPM, konto, garaż, zamówienia, powiadomienia i prywatność | Playwright oraz integracja PostgreSQL z dwoma kontami |
| A13.4 | Admin, produkty, zamówienia, import dostawców, opisy AI | Izolowana baza i mocki usług zewnętrznych |
| A13.5 | RPM Office | Przegląd istniejącego workflow i krytycznych operacji |
| A13.6 | Konfigurator kolektora, Power Builder, katalog śrub | Test konfiguracji, cen, eksportu i dostępności |
| A13.7 | ITB Designer, Tube Cut Designer, CR Calculator | Testy geometrii, wartości brzegowych, eksportu i integracji; niezależne serwisy weryfikować osobno |
| A13.8 | Przekrojowe RWD, dostępność, obsługa błędów i wydajność | Chromium, Firefox, WebKit, testy klawiatury, zrzuty, kontrolowane pomiary |

A13.1: testowany jest kontrolowany błąd HTTP 503 po otrzymaniu żądania, a nie rzeczywista awaria produkcji. Test weryfikuje przycisk podczas oczekiwania, dodatkowe zdarzenie submit, zachowanie danych formularza i koszyka, identyczny klucz idempotencji/payload przy ponowieniu, nowy klucz po zaakceptowaniu zmiany ceny oraz czyszczenie koszyka i klucza po sukcesie. Istniejący test integracyjny PostgreSQL weryfikuje rzeczywiste równoczesne żądania z tym samym kluczem.

Uruchomienie lokalne: produkcyjny build Next.js, serwer na 127.0.0.1:3000 i zainstalowane przeglądarki Playwright. W CI skrypt jest już uruchamiany przez Validate, więc nie dodajemy kolejnego workflow. Test zamówień dopuszcza wyłącznie lokalny serwer; odpowiedzi API zamówień są symulowane. Nie podłączaj produkcyjnego DATABASE_URL ani poświadczeń dostawców do fixture.
