# RPM Custom — lista kontrolna przed uruchomieniem pełnej sprzedaży

Dokument roboczy zespołu, nie regulamin dla klientów. Nie publikować jako wiążących warunków przed zatwierdzeniem danych i zgodności z faktycznym procesem.

## Dane do potwierdzenia
- Pełna firma z CEIDG, NIP, REGON, adres działalności, adres korespondencji i zwrotów, telefon, e-mail obsługi.
- Kraje dostawy, przewoźnicy, ceny i terminy, warunki przesyłek gabarytowych.
- Rzeczywiste metody płatności i operatorzy, zasady faktur, moment zawarcia umowy.
- Model sprzedaży części dostawców i własnych wyrobów, rzeczywiste stany, terminy produkcji custom.
- Proces reklamacji i zwrotów, obsługa konsumentów oraz przedsiębiorców na prawach konsumenta.
- Inwentaryzacja danych: konta, logowanie zewnętrzne, hosting, poczta, dostawcy, płatności, analityka, cookies i pamięć lokalna; retencja, odbiorcy, transfery i podstawy przetwarzania.

## Dokumenty docelowe
1. Regulamin sprzedaży i usług elektronicznych: sprzedawca, definicje, konto, wymagania techniczne, składanie zamówień, chwila zawarcia umowy, ceny brutto, dostawa, płatności, reklamacje, odstąpienie, indywidualne zamówienia, ADR, zmiany regulaminu.
2. Polityka prywatności: obowiązki informacyjne RODO, administrator, cele/podstawy, odbiorcy, transfery, okresy przechowywania, prawa osób, skarga, informacje o profilowaniu i dobrowolności podania danych.
3. Polityka cookies i ustawienia zgód: faktyczne technologie, kategorie, możliwość odmowy i wycofania zgody, blokowanie opcjonalnych technologii przed zgodą.
4. Dostawa i płatności: aktualne stawki i terminy, metody, ograniczenia.
5. Zwroty i reklamacje: ustawowe prawa, adres, instrukcja, wzór odstąpienia, procedura i wyjątki; zweryfikować obowiązek elektronicznej funkcji odstąpienia według aktualnych przepisów.
6. Zasady indywidualnych zamówień: specyfikacja, zatwierdzenie, termin, cena, zasady zmian; wyjątek od odstąpienia tylko gdy spełnione ustawowe przesłanki, bez wyłączania reklamacji.
7. Informacje o bezpieczeństwie i przeznaczeniu części na kartach produktów: producent, osoba odpowiedzialna gdy wymagana, ostrzeżenia, dopuszczenie drogowe tylko na podstawie dokumentacji konkretnego produktu.

## Wdrożenie
- Nie przełączać zgłoszenia zamówienia na płatne zamówienie przed potwierdzeniem metod płatności, cen, wysyłki i dokumentów.
- Przy wiążącym zamówieniu odpłatnym: jednoznaczne oznaczenie przycisku obowiązkiem zapłaty, dostęp do warunków przed złożeniem, potwierdzenie na trwałym nośniku. Rozdzielić wymagane akceptacje od opcjonalnego marketingu.
- Zweryfikować ceny brutto, rzeczywiste stany, obsługę promocji (najniższa cena z 30 dni, gdy wymagana), GPSR, dostępność cyfrową i zakres obowiązków zależny od przedsiębiorstwa.
- Obecny checkout opisuje zgłoszenie bez płatności online; nie ukrywać tego faktu.
- Testy: desktop, tablet i telefon, linki stopki, checkout, potwierdzenia, odmowa opcjonalnych cookies, prawa konsumenta, brak fałszywych informacji o dostępności.
- Dokumenty finalne poddać przeglądowi prawnemu, wersjonować datę obowiązywania.

## Źródła
- https://biznes.gov.pl/pl/portal/00146
- https://prawakonsumenta.uokik.gov.pl/prawo-do-informacji/sprzedaz-poza-lokalem-i-na-odleglosc/
- https://prawakonsumenta.uokik.gov.pl/prawo-odstapienia-od-umowy/wylaczenia-prawa-do-odstapienia/
- https://prawakonsumenta.uokik.gov.pl/reklamacja/niezgodnosc/
- https://uokik.gov.pl/bezpieczenstwo-produktow-pytania-i-odpowiedzi
- https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=PL

## A14.5 — wynik kontroli 2026-12-08 (otwarte przed startem)

- **Dane firmy:** odczyt wyłącznie wskaźników kompletności konfiguracji produkcji: wpis istnieje, pole email puste, pozostałe name/nip/phone/street/postalCode/city niepuste. Strona używa adresu zastępczego info@rpmcustom.pl; potwierdzić rzeczywiste dane CEIDG, adres zwrotów i działanie skrzynki. Nie zmieniano danych w bazie.
- **Model sprzedaży:** formularz pozostaje niewiążącym zgłoszeniem. Przy odrębnej akceptacji oferty przed zawarciem umowy dostarczyć komplet wymaganych informacji i potwierdzenie na trwałym nośniku; udokumentować moment zawarcia umowy, wersję warunków, uzgodnioną konfigurację, cenę z dostawą i termin. Sam napis „zgłoszenie” nie rozstrzyga prawnego charakteru rzeczywistego procesu.
- **Odstąpienie:** dodano informację i dobrowolny wzór oświadczenia; nie jest to funkcja elektronicznego odstąpienia. Dyrektywa UE 2023/2673 przewiduje stosowanie nowych zasad od 19 czerwca 2026; sprawdzić aktualną polską implementację (projekt rządowy z 9 września 2026 nie jest dowodem wejścia w życie) i zastosowanie do konta oraz umów zawieranych online. W razie zastosowania wdrożyć dostępną funkcję z odrębnym potwierdzeniem i potwierdzeniem odbioru na trwałym nośniku; bez wymuszania konta dla gościa. Nie blokować złożenia oświadczenia ustawowym wyjątkiem ocenianym automatycznie.
- **GPSR:** osobna bramka dla własnych kolektorów oraz ofert FMIC. Dla każdej właściwej kategorii ustalić zastosowanie GPSR i przepisów sektorowych, role producenta/importera/dystrybutora, wymagane dane producenta i osoby odpowiedzialnej w UE, identyfikację produktu, ostrzeżenia, język, dokumentację techniczną oraz procedurę wycofania. Brak homologacji nie zastępuje ostrzeżeń ani oceny bezpieczeństwa; nie publikować niezweryfikowanej deklaracji dopuszczenia drogowego. Sprawdzić również oferty niewiążące, jeśli stanowią udostępnianie produktu na rynku.
- **RODO:** publiczna informacja wymaga uzupełnienia o faktyczne transfery poza EOG i podstawę/gwarancje, w tym dostęp do kopii zabezpieczeń, dostawców i ewentualne podprocesory, retencję zgłoszeń bez umowy, garażu, pomiarów i logów. Sprawdzić umowy powierzenia Render/Resend i pozostałe integracje; nie deklarować, że dane nie opuszczają EOG wyłącznie z powodu regionu Frankfurt. Harmonogram czyszczenia i realizacja żądań pozostają do weryfikacji.
- **Cookies:** zidentyfikowane w kodzie m.in. rpm_site_session, __Host-rpm_native_session (produkcyjna sesja klienta), rpm_admin_session, rpm-cart, rpm-garage, rpm-language. To częściowy spis, nie dowód braku innych technologii. Wykonać obserwację przeglądarki przed/po logowaniu, na kartach produktu, konfiguratorach, PWA i przy linkach zewnętrznych. Określić cel, okres, podmiot, konieczność z art. 399 PKE; opcjonalne technologie uruchamiać dopiero po wymaganej zgodzie, z równie łatwą odmową i wycofaniem. Nie dodawać pozornego bannera.
- **Pozostałe bramki:** oznaczenia obniżek cen (najniższa cena 30 dni w odpowiednich przypadkach), przeznaczenie części, rzeczywiste koszty dostawy, dostępność cyfrowa (ustalić zakres i ewentualne wyłączenie mikroprzedsiębiorstwa usługowego), ręczny test praw konsumenta. Nie dodawać nieaktualnego linku do unijnej platformy ODR. Zatwierdzić z prawnikiem przed uruchomieniem sprzedaży.
- **Źródła uzupełniające:** https://eli.gov.pl/eli/DU/2026/1244/ogl ; https://eur-lex.europa.eu/eli/dir/2023/2673/oj ; https://www.gov.pl/web/premier/projekt-ustawy-o-zmianie-ustawy-o-prawach-konsumenta-oraz-ustawy-o-konsumenckiej-pozyczce-lombardowej ; https://eur-lex.europa.eu/eli/reg/2023/988/oj ; https://api.sejm.gov.pl/eli/acts/DU/2024/1221/text.html/dzial%3DVII/rozdzial%3D5/art%3D399 .
