# RPM Custom — runbook operacyjny
## Monitoring
- Publiczny GET/HEAD /api/health sprawdza jedynie działanie HTTP aplikacji. Nie ujawnia bazy ani wersji. Po wdrożeniu sprawdź status 200 na domenie sklepu przy aktywnej blokadzie, następnie ustaw Health Check Path w Renderze na /api/health (Dashboard → service → Settings).
- /admin/overview → Stan techniczny i wydajność: kontrolowany odczyt bazy, pamięć procesu, pula i kolejka SQL listingu. Liczniki dotyczą jednego procesu i resetują się przy restarcie. P95 jest górną granicą histogramu, nie precyzyjnym percentylem.
- SQL listingu ma maks. 4 równoległe operacje, kolejkę 12, 3 sekundy oczekiwania na slot, 10 sekund statement_timeout i 2 sekundy lock_timeout. Importy i zapis zamówień nie dziedziczą tych limitów. Przy przeciążeniu API zwraca 503 i Retry-After.
- Przed startem z klientami sprawdź Render Metrics/Logs i ustaw alerty dostępności, 5xx i pojemności. Proponowane progi do zatwierdzenia: dysk >75%, RAM >80%, P95 >2 s, narastające 5xx. Brak danych HTTP w metrykach nie oznacza braku awarii.
- Benchmark: istniejący npm run fmic:benchmark wykonuje sekwencyjne odczyty; nie uruchamiaj testów obciążeniowych na produkcji bez uzgodnionego okna. Pomiar planu EXPLAIN nie zastępuje testu latencji.
## Backup i recovery
Render paid Postgres wspiera PITR i eksporty logiczne; okno PITR zależy od planu workspace (sprawdź w Recovery).
Źródło: https://render.com/docs/postgresql-backups
1. W panelu bazy wybierz Recovery, sprawdź dostępne punkty przywracania, daty i zakres. Wykonaj Create export przed większym importem/migracją.
2. Pobierz eksport na zabezpieczony, szyfrowany nośnik. Nie commituj danych klientów, nie wysyłaj ich do logów i nie przechowuj publicznie. Ustal docelową retencję oraz zewnętrzne szyfrowane repozytorium z właścicielem.
3. Test odtworzenia: użyj osobnej, pustej instancji PostgreSQL zgodnej z produkcyjną wersją; nigdy nie odtwarzaj do działającej bazy. Postępuj zgodnie z instrukcją Rendera dla formatu eksportu. Zweryfikuj liczbę produktów, zamówienia, sumy kwot, JSON konfiguracji, ustawienia, indeksy i odczyt aplikacji. Zapisz czas i wynik testu, usuń tymczasową kopię zgodnie z zasadami ochrony danych.
4. W incydencie zatrzymaj zapisy (maintenance), określ zakres i czas utraty, odtwórz PITR do nowej bazy, zweryfikuj ją, dopiero po zgodzie przełącz DATABASE_URL i wdróż. Nie usuwaj starej instancji przed potwierdzeniem.
5. CI zawiera próbę pg_dump/pg_restore syntetycznej bazy. Nie jest to dowód odtworzenia kopii produkcyjnej.
## Otwarte punkty
- Rzeczywisty eksport i odtworzenie produkcji, zewnętrzne kopie, alarmy oraz pomiary obciążenia wciąż wymagają osobnego potwierdzenia. Nie zwiększaj planu bez danych.
- Render health path wymaga konfiguracji w panelu po potwierdzonym wdrożeniu.
- Sprawdź dostęp zewnętrzny PostgreSQL i ogranicz IP dopiero po ustaleniu wszystkich legalnych klientów i adresów. Nie odcinaj aktywnej aplikacji ani narzędzi administracyjnych.


## A12.9 — stan zweryfikowany 2026-12-08
- rpm-custom-db: PostgreSQL 18.7, płatny plan 1c-2g, 5 GB, Frankfurt; odczyt metadanych w transakcji read-only potwierdził 763459263 bajtów i 68 tabel publicznych. HA i autoskalowanie dysku wyłączone. Zewnętrzny zakres IP 0.0.0.0/0 wymaga osobnego przeglądu legalnych połączeń; nie zmieniono go.
- rpm-custom-shop: Health Check Path pusty. Endpoint /api/health to liveness HTTP, nie readiness bazy. Przed ustawieniem ścieżki potwierdzić odpowiedź pod aktywną bramką; awaria bazy nie może zostać pomylona z awarią procesu.
- Według dokumentacji Render PITR na płatnej bazie ma okno 3 dni Hobby lub 7 dni Pro+ zależnie od planu workspace; eksporty logiczne na platformie są dostępne przez 7 dni. Nie potwierdzono konkretnego okna ani dostępnych punktów w panelu Recovery. Nie wykonano eksportu produkcyjnego.
- CI testuje syntetyczny dump/restore na PostgreSQL 16 i 18, kontrolując relacje, unikalność outbox, kwoty, JSON, indeks i sekwencje. To nadal nie jest odtworzenie produkcji.
- RPO/RTO: robocze cele do uzgodnienia z właścicielem (np. RPO 24 h dla szyfrowanej kopii zewnętrznej, RTO 4 h); nie stanowią zmierzonych gwarancji. Przed większą migracją potwierdzić aktualną kopię. Weryfikować kopie co najmniej kwartalnie na odizolowanej instancji, bez dostępu do produkcyjnych wysyłek maili i integracji zakupowych.
- Przed przełączeniem po awarii zweryfikować także stan outbox, klucze idempotencji, ostatnie zgłoszenia i ewentualne operacje wykonane poza bazą. Wstrzymać wysyłki do czasu uzgodnienia duplikatów. Nie uruchamiać odzyskanych zadań automatycznie.
