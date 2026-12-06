# Uruchomienie checkoutu online

Stan 2026-12-06. Wspólny checkout RPM Custom i FMIC przystosowano do aktualnego widoku sklepu. W bazie testowej sprawdzono jeden zapis zamówienia z dwóch źródeł, ponowną walidację ceny i dostępności oraz ponowienie bez duplikatu. Flaga `FMIC_CHECKOUT_ENABLED` jest domyślnie wyłączona. Operator płatności i konto sprzedawcy oczekują na potwierdzenie.

## Ścieżka zakupu

1. Klient dodaje części RPM i FMIC do jednego koszyka, podaje adres i wybiera dostawę.
2. Serwer sprawdza aktualny SKU, ilość, wariant, cenę brutto i koszt dostawy. Zmiana ceny lub dostępności odsyła klienta do korekty koszyka przed pobraniem płatności.
3. Checkout pokazuje pełną kwotę i warunki. Przycisk do płatności tworzy zamówienie oczekujące i zleca płatność w systemie operatora.
4. Zapis opłacenia następuje po zweryfikowanej odpowiedzi operatora, z kontrolą numeru zamówienia, kwoty i waluty. Powrót klienta z bramki wyświetla stan odczytany z serwera.
5. Odrzuconą lub przerwaną płatność można ponowić na tym samym zamówieniu. Powtórne powiadomienie operatora nie powoduje kolejnej realizacji ani podwójnego potwierdzenia.

## Parametry potrzebne do wdrożenia

- Konto sprzedawcy i środowisko testowe wybranego operatora. Dane uwierzytelniające będą ustawione jako sekrety usługi.
- Zatwierdzona reguła cen sprzedaży FMIC, rozliczenie dostawy dla koszyka z obu źródeł i limity dla nieaktualnego feedu.
- Dostępne metody dostawy i sprzedaży oraz aktualna treść dokumentów sklepu zgodna z rzeczywistym checkoutem.

Przed włączeniem płatności sprawdzić w izolacji zaakceptowaną i odrzuconą płatność, przerwanie i ponowienie, opóźnione i powtórne powiadomienie, rozbieżność kwoty, błąd usługi operatora i zmianę danych FMIC. Następnie osobno zweryfikować konfigurację produkcyjną oraz gotowość realizacji.
