# Responsive Testing
2026-11-26 | decyzja użytkownika: każda zmiana UI obejmuje mobile, tablet i desktop. Poniższe wymiary CSS px to przyjęte profile testowe, nie modele urządzeń.

| Klasa | Viewport | Obsługa |
|---|---|---|
| Mobile | 360×800, 390×844 | dotyk, portrait |
| Tablet | 768×1024, 1024×768 | dotyk, portrait i landscape |
| Desktop | 1280×800, 1920×1080 | mysz, klawiatura |

Dla zmian layoutu sprawdzaj także granice faktycznych breakpointów (−1/0/+1 px), a dla galerii/3D i narzędzi także mobile landscape.

## Kryteria
- Funkcjonalność zmienionych widoków i ścieżek na wszystkich klasach, bez utraty stanu po resize/obrocie.
- Brak niezamierzonego poziomego scrolla, nakładania elementów, zasłoniętych CTA, migania, obciętych treści. Zamierzony lokalny scroll tabel/karuzel dopuszczalny.
- Dotyk bez hover, dostępność klawiaturą i widoczny focus, kontrolki o wygodnym rozmiarze (preferuj 44×44 CSS px).
- Loading, empty, error, długie nazwy, PL/EN, konsola i sieć w zakresie zmiany.
- Playwright Chromium na wszystkich profilach, dodatkowe WebKit/Firefox dla krytycznych ścieżek. Rzeczywiste urządzenia i Safari/iOS/Android przed publicznym wydaniem w miarę dostępności. Emulacja nie jest fizycznym urządzeniem.

## Dowody
Dla każdego profilu zapisuj test/ID, viewport, orientację, przeglądarkę, SHA, środowisko, emulacja/urządzenie, PASS/FAIL/NOT RUN/BLOCKED, zrzut lub trace przy błędzie. Brak testu którejkolwiek klasy blokuje pełny odbiór UI. Obecnie scenariusze RWD-01–04 mają NOT RUN; samo dodanie dokumentu nie wykonuje testów.

2026-12-08 | A09-01 admin drawer: mobile 750 px breakpoint synchronized with inert/focus state. Browser regression includes closed drawer hidden, modal background inert, Tab wrap, Escape restoration, resize 751→750 and desktop persistent nav. CI screenshots for opened drawer on mobile; visual inspection and real devices NOT RUN. No palette or desktop hierarchy change.

2026-12-08 | A09-02 header search: categories and product suggestions share one ARIA listbox and arrow/Enter selection; active option remains in local scroll viewport, Escape closes and clear restores input focus. New mocked browser suite on all six profiles and Chromium/Firefox/WebKit. Pending CI and visual review; real touch devices not tested.
