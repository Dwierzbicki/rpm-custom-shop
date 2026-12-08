# My RPM — operacyjna retencja i obsługa wniosków (A12.8)

Dokument wewnętrzny, nie deklaracja pełnej zgodności prawnej. Nie uruchamia usuwania danych.

| Obszar | Stan mechanizmu | Kontrola przed zamknięciem wniosku |
|---|---|---|
| Linki aktywacyjne/reset | Ważność 30 min; wygasłe rekordy sprzątane oportunistycznie | Sprawdzić liczniki; ustalić harmonogram i weryfikację skuteczności czyszczenia |
| Sesje klientów | Ważność 7 dni; unieważnianie przy blokadzie, zmianie hasła i wylogowaniu | Rozróżnić aktywne i wygasłe rekordy; nie eksportować hashy |
| Logi bezpieczeństwa | Docelowo 30 dni; czyszczenie oportunistyczne oraz przy odczycie admina | Potwierdzić faktyczną retencję i częstotliwość |
| Limity zapytań | Oportunistyczne czyszczenie starszych okien | Zweryfikować harmonogram i zaległe rekordy |
| Konto, garaż, profil, pomiary | Dane przypisane do konta | Ocenić podstawę dalszego przechowywania; zablokowanie konta nie usuwa danych |
| Zamówienia, dokumenty i korespondencja | Odrębne rekordy i kolejka wiadomości | Ustalić obowiązki dokumentacyjne i zakres danych zbędnych |
| Partnerzy, archiwalne wykresy i kopie zapasowe | Wymagają także ręcznej weryfikacji | Ustalić odbiorców, kopie, zakres usunięcia i zasady odtworzenia |

Procedura: zweryfikować tożsamość i zakres; odczytać inwentarz przypisany do wniosku; zidentyfikować źródła poza bazą; udokumentować decyzję o dalszym przechowywaniu i faktycznie wykonane czynności; przekazać odpowiedź i dopiero wtedy zamknąć wniosek. Nie dopasowywać zleceń ani kont po podobnych nazwach. Po usunięciu konta nie można automatycznie przypisać linków na podstawie historycznego adresu. Nie usuwać dokumentacji sprzedażowej lub backupów bez zatwierdzonej polityki. Nie wprowadzać automatycznego kasowania danych klientów w ramach tego PR.

Otwarte: potwierdzenie prawne okresów dla poszczególnych kategorii, harmonogram retencji i monitoring, test odtworzenia kopii, inwentaryzacja cookies i usług zewnętrznych. Inwentarz nie jest kompletną kopią danych ani samodzielną realizacją żądania usunięcia.
