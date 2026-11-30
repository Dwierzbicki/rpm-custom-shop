# RPM OFFICE iOS — prototyp

Natywna obudowa istniejącego Office (WKWebView), z osobnym rozszerzeniem WidgetKit / ActivityKit. Wersja iOS 17+. Bez nowego backendu, bez synchronizacji APNs, bez danych klientów w aktywności. Logowanie następuje w aplikacji na https://rpmcustom.pl/admin/office; sesja Safari/PWA nie jest automatycznie przenoszona.

## Pierwsze uruchomienie na Macu

1. Zainstaluj Xcode i uruchom go raz. Zaloguj się swoim Apple Account.
2. W terminalu, w katalogu repozytorium: `cd ios/RPMOffice`.
3. Zainstaluj XcodeGen: `brew install xcodegen`. Wykonaj `xcodegen generate`.
4. Otwórz `RPMOffice.xcodeproj`. Wybierz Team dla obu targetów (RPMOffice i RPMOfficeLive). Jeśli identyfikatory są niedostępne, zmień oba, zachowując prefiks aplikacji dla rozszerzenia.
5. Podłącz iPhone'a, wybierz go w Xcode i kliknij Run. W razie potrzeby włącz Developer Mode zgodnie z instrukcjami iOS.
6. Zaloguj się do Office i otwórz aktywne zlecenie. Wybierz Przypnij na wyspie. Zakończ podgląd przyciskiem Zdejmij z wyspy.

Aktywność pokazuje wyłącznie status i datę, bez danych klienta. To migawka z ręcznego przypięcia, po 30 minutach oznaczana jako nieaktualna. Brak automatycznej aktualizacji w tle. Długotrwałe instalowanie i dystrybucja wymagają odpowiedniej konfiguracji podpisywania Apple; bez niej build symulatora nie jest instalowalny na telefonie. Nie umieszczaj certyfikatów, profili ani sekretów w publicznym repozytorium.
