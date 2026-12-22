# Paczki opisów FMIC w ChatGPT
2026-12-22 · W KODZIE · panel /admin/product-descriptions, sekcja Paczki opisów do ChatGPT.

1. Wybierz dostępne SKU bez zapisanego wpisu. Zacznij od Power Buildera. Plik zawiera instrukcję, nazwę, SKU, markę, MPN, EAN, zapisane właściwości i wersję danych. Brak wywołań dostawcy, OpenAI i Tavily.
2. Przekaż JSON w rozmowie z ChatGPT. Sprawdź zgodność wariantu i parametrów z dokumentacją producenta. Wersja wiąże odpowiedź ze stanem katalogu, nie poświadcza prawdziwości treści.
3. Wybierz 10, 20, 50, 100, 500, 1000 (domyślnie) lub 5000 SKU. Następna paczka kontynuuje od ostatniego SKU w porządku bazy. Sortowanie rodzin dotyczy jednej strony eksportu. Pola family i color pochodzą z zatwierdzonych rodzin sklepu. Warianty mają osobne opisy.
4. Wczytaj odpowiedź (do 32 MB), przejrzyj po 25 pozycji, wyłącz błędne i potwierdź wybrany tryb. POST zapisuje nowe szkice, PUT z jawnym potwierdzeniem publikuje nowe opisy. Oba tryby pomijają zapisane wpisy i niezgodne wersje. Istniejące szkice nadal wymagają osobnej publikacji w edytorze.
5. Publikacja pomija SKU z raportem AI, bez zatwierdzonego mapowania, z uwagami wewnętrznymi, zbyt krótkim tekstem lub wykrytą niezgodnością koloru i wybranych jednostek z nazwą i SKU. Operator musi potwierdzić fakty, zwłaszcza dopasowanie i oznaczenia części. Pominięte rekordy pozostają w pliku.
6. Zapis przebiega po 50 rekordów. Pauza i wznowienie w otwartej karcie zachowują kolejkę. Po zamknięciu karty trzeba ponownie wczytać plik i powtórzyć wykluczenia. Już zapisane SKU są chronione przez ON CONFLICT. Historia ostatnich 20 operacji w przeglądarce obejmuje datę, tryb i liczniki. Nie przechowuje treści. Po utracie odpowiedzi zweryfikuj licznik w katalogu.

2026-12-22 · Regresja. Node 26, 6 PASS w tests/description-pack.test.mjs. scripts/test-admin-partner-ui.mjs obejmuje kontrolę wersji, powtórzenia, blokadę parametrów i publikację w izolowanym PostgreSQL oraz podgląd w sześciu rozmiarach i symulację pauzy dla 105 pozycji. Wynik CI i widok produkcyjny do weryfikacji. Bez migracji.
