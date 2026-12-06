# Uruchomienie checkoutu online

Stan 2026-12-06. Wspólny checkout RPM Custom i FMIC przystosowano do aktualnego widoku sklepu. W bazie testowej sprawdzono jeden zapis zamówienia z dwóch źródeł, ponowną walidację ceny i dostępności oraz ponowienie bez duplikatu. Flaga `FMIC_CHECKOUT_ENABLED` jest domyślnie wyłączona. Wybrano Autopay. Konto sprzedawcy i dane środowiska testowego oczekują na potwierdzenie.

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

## Autopay w środowisku testowym

Wybrano Autopay z uwagi na możliwość uzyskania promocji Polska Bezgotówkowa. Oferta jest warunkowa. Dla kwalifikujących się firm obejmuje aktywację i wybrane transakcje przez 12 miesięcy lub do osiągnięcia limitu 50 tys. zł. Aktualny cennik standardowy i zasady promocji należy sprawdzić przy zakładaniu konta.

Kod obsługuje wyłącznie adres hostowanego testowego checkoutu Autopay. Ustaw `AUTOPAY_SANDBOX_ENABLED=1`, testowy `AUTOPAY_SANDBOX_SERVICE_ID` i klucz `AUTOPAY_SANDBOX_KEY` tylko w odizolowanym środowisku. `AUTOPAY_SANDBOX_HASH` musi odpowiadać ustawieniu operatora. Operatorowi należy przekazać publiczny testowy HTTPS dla POST `/api/payments/autopay/itn` oraz adres powrotu `/platnosc/autopay`, bez parametrów. Checkout sam wylicza kwotę, a podpisany callback sprawdza m.in. numer i kwotę przed zmianą statusu. Podpisany powrót tylko odczytuje status. Nie podawaj prawdziwych danych klientów w sandboxie.

Przed włączeniem produkcji potrzebne są testy z operatorem na jego koncie testowym, ustalenie obsługi ponownych wpłat i zwrotów, dokumenty sprzedaży oraz zatwierdzenie cen i dostawy FMIC. Aktualny kod nie wysyła e-maila z testowego zamówienia płatniczego ani nie korzysta z bramki produkcyjnej.

Źródła: [oferta i cennik](https://autopay.pl/oferta/platnosci-online), [promocja](https://autopay.pl/oferta/polska-bezgotowkowa), [dokumentacja bramki](https://developers.autopay.pl/pdf?documentId=384).
