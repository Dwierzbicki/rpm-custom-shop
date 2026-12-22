# Katalog RPM Custom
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
