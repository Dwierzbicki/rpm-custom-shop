# RPM Knowledge Base
Start: 2026-11-26. Baza wiedzy RPM Custom Shop / MotoLab / Power Builder. Czytaj razem z [AGENTS.md](../../AGENTS.md) i [Knowledge Manager](../../.agents/skills/rpm-knowledge-manager/SKILL.md).

| Dokument | Zakres |
|---|---|
| [Prezentacja FMIC](fmic-display.md) | Korekty tytułów i paleta kolorów HEL |
| [Katalog sklepu](storefront-catalog.md) | Karty, filtry i kryteria sprzedaży bezpośredniej |
| [Architecture](architecture.md) | Stos, kod, dane, integracje |
| [Business Rules](business-rules.md) | Ceny, dostępność, zamówienia |
| [Design System](design-system.md) | Zaakceptowane wzorce UI |
| [Engine Database](engine-database.md) | Kompatybilność i źródła danych |
| [Responsive Testing](responsive-testing.md) | Obowiązkowa matryca RWD |
| [QA Regression](qa-regression.md) | Scenariusze i wyniki |
| [Decision Log](decision-log.md) | Decyzje i uzasadnienia |
| [Roadmap](roadmap.md) | Etapy, blokady |
| [Lessons Learned](lessons-learned.md) | Przyczyny i zapobieganie regresji |

Statusy: POTWIERDZONE (w podanym zakresie), W KODZIE, PLAN, DO WERYFIKACJI, ZASTĄPIONE. PASS / FAIL / NOT RUN / BLOCKED wyłącznie dla rzeczywiście ocenionych testów. Stan początkowy: HEAD 83000d99c283eac2d372115f33df35ad4d970b66, decyzje projektowe i odczyt Render 2026-11-26. Nie zastępuje weryfikacji bieżącego HEAD ani produkcji.

### Miniatura kolektorów na stronie głównej · 2026-12-22

W KODZIE. HomeSections korzysta z wariantu Cloudinary ograniczonego do 640 px, tak jak ProductImage. Dotyczy wyłącznie wersjonowanych oryginałów z konta sklepu. Warianty przetworzone i adresy innych dostawców pozostają bez zmian. Przy braku lub błędzie zdjęcia sprawdź lokalną grafikę kategorii. Regresja w tests/home-category-size.test.mjs. Po wdrożeniu porównaj adres obrazu kafla i karty produktu oraz transfer mobilny w PageSpeed Insights.
