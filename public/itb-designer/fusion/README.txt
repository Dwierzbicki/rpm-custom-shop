RPM CUSTOM ITB DESIGNER — EKSPORT DO AUTODESK FUSION

1. Rozpakuj paczke ZIP pobrana z RPM Custom ITB Designer.
2. Folder RPM_ITB_Import zawiera:
   RPM_ITB_Import.py
   RPM_ITB_Import.manifest
   rpm-itb-project.json  (Twoje ustawienia)
3. W Fusion: Utilities / Narzedzia -> Scripts and Add-Ins.
4. Kliknij (+) -> "Script or add-in from device" i wskaz folder RPM_ITB_Import.
5. Uruchom skrypt RPM_ITB_Import. Musi to byc Fusion w srodowisku Design.
6. Skrypt utworzy NOWY dokument CAD. Dla osi prostej: Revolve +
   prowadnice Loft/Join. Dla osi wygietej: eksperymentalny Loft/Cut +
   prowadnice i zapasowy STL zgodny z podgladem. Zobacz README_BEND.txt.
7. Zapisz projekt w Fusion; skrypt dodatkowo sprobuje wyeksportowac STEP
   do folderu RPM_ITB_Import.

Uwaga: to eksport NATIVE CAD przez Fusion API, a nie przemianowanie STL
na STEP. Model prosty zawiera edytowalne szkice i funkcje brylowe. Model wygiety
jest generowany w trybie Direct Modeling; w razie bledu dostepny jest STL. Skrypt wymaga
zainstalowanego Autodesk Fusion; sam ZIP nie jest plikiem .f3d/.step.
Szkice sa wygenerowane z parametrow, ale nie wszystkie ich wymiary sa
zwiazane parametrami Fusion — do ponownej generacji zmien JSON/projekt.

Jesli loft lub polaczenie prowadnic nie powiedzie sie, zobacz komunikat
skryptu. Nie uzywaj niedokonczonej bryly do produkcji. Zweryfikuj
geometrie i wymiary przed drukiem albo obrobka CNC.

MOCOWANIE DO RUNNERA
Konfigurator eksportuje sama trabke, bez tulei, kolnierza ani obejmy.
Po utworzeniu natywnego modelu CAD wybierz plaska pierscieniowa powierzchnie
na koncu kanalu. Narysuj szkic mocowania i uzyj narzedzi Fusion
Sketch / Extrude / Join. W razie potrzeby dodaj otwory oraz zaokraglenia.
Zapisz nowa wersje projektu Fusion i wyeksportuj koncowy STEP juz po
wprowadzeniu mocowania. Projektowana geometrie sprawdz wymiarowo.

NOWE PARAMETRY KSZTALTU
- flareStart: polozenie poczatku kielicha w % dlugosci.
- flareCurve: charakter rozszerzenia kielicha (1.0-4.5).
- ribStart/ribEnd: zakres prowadnic spiralnych w % dlugosci.
Skrypt odczytuje te ustawienia z dolaczonego rpm-itb-project.json
i odtwarza profil w natywnej geometrii Fusion.
Projekt NIE zawiera mocowania do runnera — dorysuj je w Fusion.

IMPORT DIAGNOSTYCZNY I POSTEP (2026-11-17-fastimport)
----------------------------------------------------
Importer zapisuje w tym samym folderze plik:
RPM_ITB_Import_progress.txt
W srodku znajdziesz etapy: tworzenie korpusu, kazda prowadnica,
Boolean Join i eksport STEP. Mozesz otworzyc ten plik, nawet jezeli
Fusion pokazuje obracajacy sie loader.

Plik fusion-import-options.json wybiera tryb:
- "mode": "body-only": szybki TEST samego korpusu + wywinietego rantu.
  BRAK prowadnic; wariant sluzy tylko diagnostyce importu.
- "mode": "full": caly model z prowadnicami.
- "quality": "fast": 9 przekrojow na prowadnice (szybszy prototyp CAD).
- "quality": "precise": 21 przekrojow na prowadnice, wolniejsza wersja.
Standardowy eksport Fusion generuje tryb full/fast.

Jesli stare uruchomienie Fusion pozostaje zajete, nie uruchamiaj drugiego
skryptu na tym samym dokumencie. Przerwij skrypt w Fusion (jesli
aplikacja odpowiada), zamknij niedokonczony, NIEZAPISANY dokument, a
nastepnie uruchom skrypt z NOWEGO ZIP-a. Foldery pobrane wczesniej
nie aktualizuja sie wraz z repozytorium.
