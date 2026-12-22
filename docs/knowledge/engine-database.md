# Engine Database
2026-11-26 | indeks początkowy, DO WERYFIKACJI
Zakres: BMW M50/M52/M54, Toyota 1JZ/2JZ. Profile aplikacji w app/lib/storefront-config.ts i reguły MotoLab w app/lib/motolab-rpm-parts.ts. Sam wpis w kodzie nie jest potwierdzeniem wymiarów.
- Przykład oferty PRISM ZZZ135 / RPM-00031: katalog zawiera korbowody 135 mm, profil H. Odczyt bazy i celowane zapytanie z 25.11 potwierdziły dane katalogowe, nie kompatybilność mechaniczną ani nośność.
- Przypisania do dokładnych wersji silników muszą uwzględniać długość, sworzeń, czop, szerokość stopy, wysokość kompresyjną, luzy i geometrię. Nie wnioskuj kompatybilności wyłącznie z tytułu produktu.
- Limity KM w MotoLab są warunkową rekomendacją warsztatową, nie gwarancją trwałości.
Szablon przyszłego wpisu: kod i wersja silnika, parametr, wartość/jednostka, tolerancja, warunki, źródło i data, status, ograniczenia. Nie wprowadzono niezweryfikowanych tabel wymiarowych.

2026-11-26 | Odczyt katalogu FMIC, liść Zawory Wastegate: 111 SKU, w tym 2 anti-lag pominięte. Nominalne średnice z nazw/modeli: 35 mm (2/0 dostępnych), 38 (24/24), 40 (19/19), 44 (7/7), 45 (19/19), 50 (19/17), 54 (2/2), 60 (17/17). Dane katalogowe, nie pomiar średnicy rur ani flanszy. Przykłady: JR.Spec 35/38/40/44/50/54/60, Pulsar 38/45/50/60, TiAL MVS 38/MVR 44, Turbosmart 38/40/45/50/60. StraightGate 76 występuje poza liściem w kategorii nadrzędnej, nie dodano do standardowych przyłączy. Typ mocowania zależny od konkretnego modelu.

## 2026-12-22 – Power Builder po imporcie FMIC
Weryfikacja odczytem bazy i literalnych SKU w motolab-build-plan.ts: 228 unikalnych kodów, 227 dostępnych, 203 z opublikowanym opisem, 24 w kolejce review. Brak FP-WRAP-MAG-5. Rolki 10 i 15 m to inne SKU. Nie zastępować automatycznie.
Skrypt node scripts/power-builder-readiness.cjs porównuje allCandidates z katalogiem w trybie odczytu. Kod 2 sygnalizuje pozycje do sprawdzenia lub nieświeże dane, kod 1 oznacza przerwany odczyt. Wymaga środowiska aplikacji z TypeScript i dostępem do bazy. Nie ocenia zgodności mechanicznej ani pozycji dynamicznych. Testy logiki lokalnie PASS, pełne wykonanie CLI z bazą NOT RUN.
