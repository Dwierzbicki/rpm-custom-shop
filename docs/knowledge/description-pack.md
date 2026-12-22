# Paczki opisów FMIC w ChatGPT
2026-12-22 · W KODZIE · panel /admin/product-descriptions, sekcja Paczki opisów do ChatGPT.

1. Wybierz dostępne SKU bez zapisanego wpisu. Zacznij od Power Buildera. Plik zawiera instrukcję, nazwę, SKU, markę, MPN, EAN, zapisane właściwości i wersję danych. Brak wywołań dostawcy, OpenAI i Tavily.
2. Przekaż JSON w rozmowie z ChatGPT. Sprawdź zgodność wariantu i parametrów z dokumentacją producenta. Wersja wiąże odpowiedź ze stanem katalogu, nie poświadcza prawdziwości treści.
3. Wczytaj plik odpowiedzi, rozwiń wiersze, pomiń wątpliwe opisy i potwierdź zapis. Maks. 100 rekordów i 2 MB. Otwórz zapisane szkice z listy wyników. Publikacja wyłącznie w dotychczasowym edytorze po weryfikacji. Przechowaj plik do zakończenia przeglądu, odświeżenie czyści podgląd.
4. Powtórzenie importu pomija istniejące wpisy, także szkice. Pominięte SKU mogą wrócić w kolejnych eksportach przy braku wpisu. Filtr nazwy pozwala przejść do innej serii.

Regresja: tests/description-pack.test.mjs (4 PASS lokalnie, Node 26). scripts/test-admin-partner-ui.mjs sprawdza na izolowanej bazie brak nadpisania, zmianę MPN, ponowienie, flagę publikacji oraz podgląd na sześciu rozmiarach. Wyniki CI i ocena wizualna do weryfikacji. Bez migracji i zmian publikacji.
