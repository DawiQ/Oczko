# Oczko

Mobilna gra w karty **Oczko** (polska gra w 21) — Expo + React Native +
TypeScript. Gra na punkty, bez obstawiania: wygrana runda = +1 punkt.

## Stan prac

| Etap | Opis | Stan |
|---|---|---|
| 0 | Repozytorium, plan, makiety | gotowe |
| 1 | Szkielet: Expo, TS strict, Jest, ESLint, lobby z zakładkami, komponenty bazowe, `kv.ts` | gotowe |
| 2 | Silnik: reguły, punktacja, runda, partia, widok miejsca | gotowe |
| 3 | Boty, ewaluator, turniej, statystyki | gotowe |
| 4 | Kontroler gry, zapis i wznawianie, statystyki | gotowe |
| 5 | Stół: układ, animacje, dźwięki, koniec rundy i partii, menu, wskazówki | gotowe |
| 6 | Lobby, nowa gra, onboarding, samouczek, zasady, ustawienia | gotowe |
| 7 | Trener, historia partii, powtórka, analiza decyzji, eksport | gotowe |
| 8 | Profil: rangi, odznaki, statystyki, następny rywal | gotowe |
| 9 | Gra przez Wi‑Fi: stół u gospodarza, goście, kod, QR, mDNS, rozłączenia | gotowe |
| 10 | Oczko Pro, portfel dzienny, reklamy z nagrodą, wygląd | gotowe |
| 11 | Grafiki (portrety, sklep), dźwięki, `build.js`, EAS, podpisywanie, teksty sklepu | gotowe |
| 12 | Wiele języków — infrastruktura: słowniki, wybór języka, protokół Wi‑Fi v2 | gotowe |
| 13 | Angielski i niemiecki: cała aplikacja, opisy sklepu, grafiki, komunikaty uprawnień | gotowe |
| 14 | Czeski, słowacki, węgierski: aplikacja, opisy sklepu, grafiki, komunikaty uprawnień | gotowe |
| 15 | Ukraiński, rosyjski, BCMS (łacinka); czcionka dla cyrylicy | gotowe |
| 16 | Zestawy reguł: Oczko, 17 und 4, Oko bere/berie, Ajnc; dwa asy w trzech wariantach | gotowe |
| 17 | Talia 36 kart, „bank dobiera do 17”, zestaw Очко | gotowe |
| 18 | Pontoon (pontoon, pięć kart) | gotowe |
| 19 | Zestaw Huszonegyes (Węgry) | gotowe |
| 20 | Nowy wygląd: własne karty, mrugający as, czcionka Brygada 1918 | gotowe |
| 21 | Nowy wygląd: osiem postaci z pięcioma minami, odzywki w 9 językach | gotowe |
| 22 | Nowy wygląd: rywale za stołem, obrusy z haftem, zeszyt w kratkę w całej aplikacji | gotowe |
| 23 | Nowy wygląd: lobby jako stół (bez ekranu „Nowa gra”), logo, ikona, splash, grafiki i zrzuty sklepu | gotowe |

## Uruchomienie

```bash
npm install
npx expo run:android    # od Etapu 9 własny build (expo-dev-client: TCP, mDNS, aparat)
npm start               # serwer Metro dla dev clienta
```

## Komendy

| Komenda | Co robi |
|---|---|
| `npm test` | testy Jest |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (konfiguracja Expo) |
| `npm run tournament` | kalibracja poziomów botów → `docs/BOTS.md`, `src/ai/calibration.ts` |
| `npm run stats` | statystyki reguł z symulacji → `docs/STATS.md` |
| `npm run screenshots` | zrzuty do sklepu 1080×1920 PL/EN (`tools/render-screenshots.js`, ekrany z `store/screenshots/src/`) |
| `npm run art` | ikona, adaptive icon, splash, grafiki sklepu, pokój (tapeta, deski, obrusy, papier, ikony), karty, postacie (`tools/render-*.js`, Chromium przez Playwright) |
| `node build.js` | build: menu (APK / AAB / iOS przez Xcode lub EAS); `--aab`, `--install`, `--clean`, `--ios --team …`, `--ios --eas` |
| `npx tsx tools/find-tutorial-seed.ts` | szuka ziarna samouczka (sprawdzane testem) |
| `npm run sounds` | syntetyzuje dźwięki (`tools/render-sounds.py`, numpy) |

## Architektura

```
App.tsx                 korzeń: SafeAreaProvider, DialogProvider, czcionka, splash,
                        stan `Screen` (bez biblioteki nawigacji), „wstecz” Androida
src/home/               LobbyScreen (stół przed rozdaniem), seats.ts, TabBar (Stół · Profil · Zasady),
                        SettingsSheet
src/engine/             silnik: czysty TS, bez Reacta, losowość tylko z ziarna (PLAN.md §4)
  cards.ts              karty 0..51 (ranga = (id >> 2) + 2, kolor = id & 3), talie 24/32/52
  rng.ts                mulberry32 (czysty stan), splitmix32, ziarno rundy, tasowanie
  rules.ts              reguły domowe, DEFAULT_RULES, PRESETS, MAX_SEATS, validateRules
  score.ts              wartość ręki (as 11 / 1 lub 11, perskie oczko, fura)
  round.ts              runda: rozdanie, Dobieram/Starczy, automatyczne perskie/fura/limit kart,
                        bank gra ostatni (nie gra, gdy wszyscy mają ujawnioną furę), rozliczenie
  match.ts              partia do celu, dogrywka przy remisie na szczycie, rotacja rozdającego i banku
  view.ts               viewFor(seat) i eventsFor(seat): tylko karty odkryte, ukryta fura = „Starczy”
src/ai/                 boty: czyste funkcje, decyzje tylko z SeatView
  evaluate.ts           ewaluator: dokładne P(fura) + Monte Carlo szans (Starczy / Dobieram),
                        typowane tablice, w kawałkach z anulowaniem (licznik epok)
  policies.ts           polityki: próg, próg z szumem, „patrzy na stół”, ewaluator; PolicySpec
  personas.ts           8 postaci = poziomy (od najsłabszej, kolejność z turnieju)
  simulate.ts           boty grające rundy i partie (turniej, statystyki, testy)
  calibration.ts        zmierzona siła postaci (generowane przez turniej)
src/game/               logika gry bez Reacta
  setup.ts              GameSetup: reguły, miejsca (człowiek / bot / zdalny), ziarno, tryb
  GameController.ts     kolejka ruchów, tempo botów, odsłanianie rąk po kolei, zapis po ruchu,
                        „Pokaż wynik”, rewanż (nowe karty), „ta runda jeszcze raz” (Trening)
  TableGame.ts          interfejs stołu + GameSnapshot (tylko widok człowieka)
  pace.ts               tempo: wolne / normalne / szybkie
  useGame.ts            jedyne spoiwo z Reactem (autozapis, statystyki, sprzątanie)
src/table/              stół (makiety 4–8), działa na dowolnym TableGame
  TableScreen.tsx       ściana, rywale za stołem, obrus, talia, podpis „na żywo”, deski,
                        moja ręka (wachlarz + wynik), Dobieram / Starczy / Pokaż wynik, menu ☰
  OpponentSeat.tsx      głowa z miną; na obrusie karty, imię, kreski, status; BANK, rozdający
  banter.ts, Bubble     miny i odzywki rywali (tylko z tego, co widać na stole), dymki
  Hand.tsx              wachlarz z animacją dobrania (lot + obrót)
  Effects.tsx           stempel „Fura!”, „Perskie oczko!” (promienie, asy, konfetti), konfetti
  RoundEnd.tsx          koniec rundy (ręce, kto punktuje, paski punktów), koniec partii (podium)
  texts.ts, layout.ts   czyste funkcje: komunikaty (neutralne płciowo), rozmieszczenie miejsc
  hints.ts              jednorazowe wskazówki (oczko.hints.v1)
src/onboarding/         „Jak grasz u siebie?” (Welcome), samouczek: skryptowana runda z ziarna
                        (tutorialScript, tools/find-tutorial-seed.ts, sprawdzana testem)
src/newgame/            zasady domowe: RulesEditor, HouseRulesScreen, opis zasad słowami
src/info/RulesScreen    zasady: rodzinne, z bankierem, warianty, przykłady rąk, wartości kart
src/home/SettingsSheet  dźwięk, wibracje, trener, tempo rywali, reguły domowe, wskazówki od nowa
src/storage/settings, houseRules, onboarding, newGame   oczko.settings.v2 (język) / rules / onboarding / newgame .v1
src/i18n/               słowniki (pl/…), useStrings, I18nProvider, wybór języka, liczba mnoga
src/trainer/TrainerPanel  trener przy ręce: P(fura), Starczy / Dobieram (%), lepszy przycisk
                        podświetlony; ewaluator w kawałkach; tylko z widoku gracza
src/history/            record (partia = ziarno + reguły + decyzje, powtórka z silnika),
                        analysis (najlepsza / dobra / ryzykowna / błąd: utrata szansy ≤ 3 / ≤ 10 pp),
                        HistoryScreen (lista, eksport JSON), ReplayScreen (rundy, suwak, autoodtwarzanie)
src/storage/history.ts  oczko.history.v2: 50 ostatnich partii (bez Pro widać 10), decyzje spakowane
                        (ok. 15× mniej niż w v1; v1 przenosi się samo)
src/profile/            progress (rangi wg doświadczenia: Dziewiątka → … → As → Perskie oczko;
                        7 odznak), suggest (następny rywal), ProfileScreen (makieta 9)
src/lan/                gra ze znajomymi przez Wi‑Fi (z Pana, dopasowana)
  protocol.ts           JSON w liniach, wersja protokołu, walidacja każdej wiadomości
  host.ts               gospodarz = stół (ten sam GameController); goście jako miejsca zdalne;
                        30 s na ruch (potem „Starczy”), po rozłączeniu 60 s, potem bot pod
                        imieniem gościa, powrót tokenem; reakcje; 4 osoby (8 z Pro gospodarza)
  guest.ts              gość: wysyła tylko Dobieram / Starczy, dostaje swój widok, ponawia połączenie
  discovery.ts, code.ts mDNS `_oczko._tcp`, 4-znakowy kod stołu, QR (`oczko://stol?…`), port 47676
  LanScreen.tsx         menu, lobby gospodarza (kod, QR, miejsca, boty), dołączanie, lobby gościa, stół
src/premium/            z Pana, dopasowane: RevenueCat (`store.ts`, `noStore`), AdMob rewarded + UMP
                        (`ads.ts`, `noAds`), portfel dzienny (`wallet.ts`), PremiumProvider (bez
                        providera: wszystko odblokowane), Paywall, LimitSheet, kody, wygląd
                        (talie, obrusy, rewersy; host Pro narzuca wygląd gościom Wi‑Fi)
src/storage/lan.ts      oczko.lanStats.v1: imię przy stole, wyniki przez Wi‑Fi
src/storage/save.ts     trwająca partia (oczko.save.v1), walidacja całego stanu
src/storage/stats.ts    statystyki (oczko.stats.v1), czyste reduktory, aktualizacje po kolei
src/storage/kv.ts       KV (AsyncStorage / pamięć), readJSON z walidatorem (zły JSON → null), kolejka zapisów,
                        updater: odczyt–zmiana–zapis po kolei; nieudany odczyt nigdy nie nadpisuje danych
src/ui/                 paleta (papier, tusz, pióra, obrus), Paper, Tally, Tiled, Wood, Button3D, BottomSheet, Dialog (useConfirm), Header,
                        Portrait, CardFace/CardBack (cards.tsx + cardArt.ts), haptyka, czcionka, ikony
tools/                  render-art.js (ikona, adaptive icon, splash), render-game-art.js (tapeta, deski,
                        obrusy i hafty, papier w kratkę, kreski, ikony),
                        render-cards.js (figury, asy, kolory, rewersy → assets/cards),
                        render-people.js (postacie × miny → assets/people, WebP)
```

- „Wstecz” na Androidzie: ekran → zakładka, z której go otwarto; zakładka
  Profil/Zasady → Stół; ustawianie nowej partii → niedokończona; lobby → wyjście
  z aplikacji. Otwarte BottomSheety
  obsługują „wstecz” pierwsze.
- Grafiki tylko własne, generowane skryptami z `tools/`. Ikona: dwa asy na
  obrusie, jeden patrzy, drugi mruga (perskie oczko); czytelna w skali szarości
  i przy 48 px. Android: warstwa adaptacyjna w bezpiecznej strefie, tło
  `assets/adaptive-icon-bg.png`. Splash: te same asy i napis „Oczko” na
  kolorze tapety, w okręgu Androida 12+. Grafika promocyjna sklepu składa się
  z rysunków aplikacji (tapeta, obrus, postacie).

## Lobby

- Lobby to stół przed rozdaniem (`LobbyScreen`, układ: `lobbyLayout`). Rywale
  już siedzą: stuknięcie zmienia osobę, puste krzesło dodaje kolejną (do limitu
  talii; miejsca 7–8 bez Pro mają znaczek), „Odsuń krzesło” zabiera miejsce.
- W zeszycie zakreśla się tryb i długość partii; „Zmień” prowadzi do zasad
  domowych. Wszystko zapisuje się od razu (`oczko.newgame.v1`).
- Niedokończona partia leży na stole z kreskami: „Gramy dalej” albo „Od nowa”
  (zapisana zostaje, dopóki nie rozda się nowych kart, z pytaniem).
- Tabliczka włącza Trening, telefon prowadzi do gry ze znajomymi. Po
  uruchomieniu ktoś się wita; wita się też każdy, kto siada.

## Karty

- Własne, w stylu drzeworytu: król z sumiastym wąsem, dama w wianku i koralach,
  walet w rogatywce z pawim piórem; as ma oko i przy „Perskim oczku!” mruga.
- `tools/render-cards.js` rysuje tylko obrazki (każdy w dwóch rozmiarach);
  `src/ui/cards.tsx` składa z nich kartę w jednostkach 200 × 290. Litery to
  tekst (W/D/K, J/Q/K, В/Д/К), a kolory są barwione tuszem talii, więc każda
  talia Pro i każdy język działa na tych samych plikach.
- Rozmiary: xxl (perskie oczko), xl / lg (moja ręka na wysokim / niskim
  ekranie, `handSize`), md (talia), sm (ręce w rzędzie — sam duży indeks),
  xs (zakryte karty rywali).
- Rewersy Pro: oczka, gwiazdy haftem krzyżykowym, cerata w kratkę.

## Postacie

- Osiem postaci, każda z własną głową i pięcioma minami (spokój, myśli, punkt,
  fura, zdziwienie); rysuje je `tools/render-people.js`, w dwóch rozmiarach.
  Ty to oko (po furze zamknięte), a ludzie przy Wi‑Fi — kartka z inicjałem.
- Odzywki: 7 na postać (nowa partia, dobranie, „Starczy”, fura, punkt, cudze
  perskie oczko, czyjś punkt) w słownikach (`personas.*.says`): do 36 znaków,
  bez rodzaju gramatycznego, bez słowa o kartach w ręce.
- `src/table/banter.ts` dostaje tylko `Seen` — liczbę kart, statusy i zdarzenia
  bez kart — więc mina ani dymek nie zdradzą ręki. Ukryta fura daje reakcję
  dopiero po odsłonięciu; test porównuje rundę z ukrytą furą i bez niej.
- Jeden dymek naraz (ok. 1,7 s), nie przy każdym ruchu; nie wydłuża gry.
  „Pokaż wynik” pomija dymki. Na koniec rundy i partii ostatnie słowo ma ktoś
  z punktem albo z gratulacjami. Ustawienie „Odzywki rywali” wyłącza dymki,
  miny zostają. Czytnik ekranu czyta przebieg rundy, dymków nie.

## Stół

- Rywale siedzą za stołem, od pięciu w dwóch rzędach; ich karty, imiona
  i punkty (kreski) leżą na obrusie, karty zakryte do odsłonięcia (ujawniona
  fura od razu).
- Cały układ liczy jedna czysta funkcja `tableLayout` (`layout.ts`) z rozmiaru
  ekranu i belek systemowych. Test sprawdza siedem telefonów od 320×568 do
  412×915 przy 1–7 rywalach: nikt nikogo nie zasłania, trener mieści się nad
  ręką. Gdy brak miejsca na talię pośrodku, leży obok podpisu.
- Na koniec rundy ręce odsłaniają się po kolei, potem kartka z zeszytu:
  czerwone kółko wokół wyniku z punktem, fura przekreślona, punkty kreskami.
- Obrus: tkanina i haftowany brzeg (`Cloth` w `lookStyle.tsx`); cztery obrusy
  Pro (krata, kropki z koronką, len, czarny w kwiaty). Kafelki z
  `tools/render-game-art.js`, układane przez `Tiled` w naturalnym rozmiarze.
- Stemple „Fura!” i „Perskie oczko!” są rysowane w kodzie (`src/table/Effects.tsx`,
  tekst w czcionce nagłówków + `Animated`), więc skalują się bez bitmap.
- „Dobieram” i „Starczy” wyglądają tak samo, dopóki nic nie przemawia za
  jednym z nich (21, trener, samouczek).
- „Furę widać od razu” wyłączone: przy stole z innymi ludźmi ukryta fura
  wygląda jak „Starczy” także w czasie (najpierw karta, po pauzie słowo).
- Błąd ekranu pokazuje komunikat z powrotem do lobby (`src/ui/ErrorBoundary.tsx`).
- Dźwięki (dobranie, Starczy, fura, perskie oczko, wygrana, koniec partii)
  i haptyka; animacje przez `Animated` z native driverem, przy „ogranicz
  ruch” — bez ruchu.
- Dostępność: podpis „na żywo” (`accessibilityLiveRegion`), etykiety kart
  i miejsc, cele ≥ 44 px, nakładki `accessibilityViewIsModal`.

## Papier i pióra

- Każdy ekran poza stołem to strona zeszytu (`Page` z `src/ui/Paper.tsx`):
  papier w kratkę, tusz, czerwone i niebieskie pióro. Kolory: `palette.ts`.
- Wybór zaznacza czerwone kółko (`Ring`), przełącznik to pole z ptaszkiem,
  punkty to kreski (`Tally`), przyciski to drewniane płytki (`Button3D`),
  zakładki leżą na deskach stołu (`Wood`).

## Profil

- Doświadczenie: runda +1, runda z punktem +2, wygrana partia +10, odznaka +15.
- Rangi (nazwy kart, neutralne płciowo): Dziewiątka 0, Dziesiątka 50,
  Walet 150, Dama 350, Król 700, As 1200, Perskie oczko 2000.
- Odznaki: Perskie oczko, Równe 21, Oczko z pięciu kart, Na krawędzi
  (wygrana z 21 po dobraniu przy 17+), Żelazny bank (bank wygrywa wszystkie
  pojedynki, 2+ graczy), Seria (5 rund z rzędu), Weteran (100 partii).
  Trening się nie liczy.

## Wi‑Fi

- Gospodarz zakłada stół: kod (np. „K7 4Q”), QR i ogłoszenie mDNS; dodaje
  miejsca dla znajomych i boty. Goście dołączają z listy, kodem albo QR.
- Gospodarz prowadzi partię (ten sam kontroler co lokalnie); każdy gość
  dostaje wyłącznie swój widok. Trener przy stole Wi‑Fi jest wyłączony.
  Limit miejsc zależy też od talii (24 → 5, 32 → 7); ekran telefonu nie gaśnie
  przy stole (`expo-keep-awake`).
- Uprawnienia: iOS `NSLocalNetworkUsageDescription`, `NSBonjourServices`
  (`_oczko._tcp`), aparat do QR.

## Oczko Pro

- Darmowe: pełna gra 2–6 graczy, oba tryby, wszystkie reguły, profil,
  historia 10 partii, Wi‑Fi do 4 osób.
- Pro: trener i analiza bez limitu, stoły 7–8 osób (lokalnie i Wi‑Fi —
  wystarczy gospodarz z Pro), 50 partii w historii, eksport, rozszerzone
  statystyki, talie, obrusy i rewersy.
- Portfel dzienny bez Pro (`oczko.premium.v1`, reset o północy):
  3 podpowiedzi trenera, 1 analiza, 1 stół 7–8 osób. Reklama z nagrodą:
  +1 do wybranego limitu albo wygląd na 24 h — tylko na żądanie, nigdy
  w trakcie rundy. Podpowiedź trenera zużywa się dopiero po stuknięciu
  „Pokaż podpowiedź”; rewanż przy tym samym dużym stole nie zużywa limitu.
- Plany bez nazw w kodzie: paywall pokazuje pakiety oferty z RevenueCat
  (bieżącej albo `extra.monetization.offering`) w kolejności z panelu.
  Rodzaj planu wg typu pakietu (tygodniowy, miesięczny, 2/3/6 miesięcy,
  roczny, dożywotni; pakiet „Custom” — wg okresu produktu), cena i okres
  próbny ze sklepu (`src/premium/plans.ts`).
- Limity odnawiają się o północy także w otwartej aplikacji i po powrocie
  do niej. Analiza zużywa limit dopiero, gdy jest gotowa.
- Reklama, która wczytuje się po wyjściu z propozycji (zamknięte okno,
  „wstecz”, ekran Pro), jest porzucana (`useRewardedAd.ts`). Zgoda (UMP) jest
  czytana na nowo po zmianie; poza EOG brak zgody nie jest odmową.
- Zakup: płatność oczekująca (np. gotówką) → „sklep potwierdza”, produkt już
  kupiony → przywrócenie; na iPhonie okres próbny tylko dla uprawnionych.
- Konfiguracja właściciela: `store/RELEASE.md` (RevenueCat, AdMob,
  **blokada kategorii „Gambling & Betting” i „Social Casino”**, UMP).
  Treść reklam najwyżej PG (`src/premium/ads.ts`).
  Bez kluczy aplikacja działa: zakupy niedostępne, reklam brak.

## Języki

- Teksty w słownikach `src/i18n/<język>/` (sekcje wg obszarów aplikacji);
  bazowy `pl` wyznacza typ `Strings` — kompilator i test kształtu pilnują,
  że każdy język ma te same klucze i funkcje.
- Komponenty: `useStrings()`; moduły bez Reacta (np. `table/texts.ts`,
  `newgame/rulesText.ts`) dostają słownik parametrem.
- Język: telefonu (`expo-localization`) albo wybrany w Ustawieniach
  (`oczko.settings.v2`, pole `lang`; wiersz „Język” pojawia się przy co
  najmniej dwóch językach). Zapasowy: angielski (gdy dostępny).
- Liczba mnoga: `src/i18n/plural.ts` (pl, cs/sk, uk/ru/BCMS, en/de, hu).
- Postacie: imiona, opisy i odzywki w słowniku; rysunek po id postaci.
- Wi‑Fi: protokół v2 — reakcje jako identyfikatory; każdy telefon pokazuje
  je w swoim języku.
- `noLiterals.test.ts` — żadnych tekstów poza słownikami.
- Języki: polski, angielski, niemiecki, czeski, słowacki, węgierski,
  ukraiński, rosyjski i jedna wersja łacińska dla Bośni, Chorwacji,
  Czarnogóry i Serbii („sh”; telefony bs/hr/sr/cnr).
- Czcionka nagłówków i kart: Brygada 1918 Bold (`@expo-google-fonts/brygada-1918`,
  SIL OFL 1.1) — jeden plik z łacinką i cyrylicą dla wszystkich języków. Tekst
  licencji jest w aplikacji (Zasady → „Licencje czcionek”,
  `src/info/licenses.ts`). Słownik pojęć: `docs/i18n/GLOSSARY.md`
  (Draw / Stay, Bust!, Two aces!; Noch eine / Genug, Überkauft!, Feuer!).
- `App.languages.test.tsx` — cała aplikacja w każdym języku (lobby, partia do
  końca, zakładki, ustawienia): na ekranie i w etykietach dostępności żadnych
  polskich liter.
- Komunikaty uprawnień iOS per język: `locales/*.json` (`app.json` → `locales`).
- Sklep: `store/listing-<język>.md`, `store/feature-graphic[-<język>].png`.
- `storeTexts.test.ts` — dla każdego języka: limity znaków w opisie sklepu
  (nazwa 30, krótki opis 80, tekst promocyjny 170, słowa kluczowe 100,
  pełny opis 4000), komunikaty uprawnień iOS, grafika do Google Play.

## Zestawy zasad

- `src/engine/presets.ts`: Oczko (PL), 17 und 4 (DE/AT), Oko bere/berie
  (CZ/SK), Huszonegyes (HU: karty 17 und 4, research w
  `docs/HUSZONEGYES.md`), Ajnc (Bałkany), Очко (UA/KZ/MD: talia 36, bank dobiera do 17),
  Pontoon (GB/IE/AU/NZ: figury 10, as 1 lub 11, najwyżej 5 kart) — talia,
  wartości figur, as, dwa asy, tryb
  (`PLAN.md` §13). Nazwy w słownikach.
- Dwa asy: „wygrywają” (perskie oczko), „liczą 21” (czeskie „fojer”),
  „bez reguły”.
- Układy Pontoonu (opcje `pontoon`, `fiveCardTrick`): pontoon (as + karta
  za 10) > pięć kart bez fury > 21 > reszta; remis dla banku (`handRank`).
  Bez „kupowania kart” — tylko „Dobieram” i „Starczy”. Wi‑Fi protokół v5.
  Nazwa układu przy wyniku (stół, podsumowanie rundy, powtórka, etykiety
  dostępności) i przykłady na ekranie „Zasady”.
- Stare zapisy (reguła jako `true`/`false`) wczytywane bez
  zmiany przebiegu; Wi‑Fi protokół v3 (36 kart: v4).
- Pierwsze uruchomienie: zestaw kraju telefonu (`regionCode`, potem język);
  edytor reguł z wyborem zestawu i figurami 1 · 1 · 2. Makieta:
  `docs/mockups/oczko-zestawy.html`.
- Pomiary: `docs/STATS.md` (fura, przewaga banku na zestawach),
  `docs/BOTS.md` (postacie i krzywa progów na kartach zestawów).

## Zgodność: zero hazardu

`src/__tests__/forbiddenWords.test.ts` przeszukuje `src/`, `store/`,
`App.tsx` i `app.json` pod kątem słów zakazanych (`PLAN.md` §9): rdzenie
z początkiem słowa, więc „zakładka”, „wstawka” czy „podstawka” przechodzą.
Słowniki i opisy sklepu sprawdzane są też listami pozostałych języków
(`PLAN.md` §12).

## Silnik — zasady w skrócie

- Runda: talia tasowana z `roundSeed(seedBase, roundNo)`, każdy dostaje
  `startCards`, gracze po kolei od lewej rozdającego (bank ostatni).
- Po każdej karcie: perskie oczko (dwa asy) → „Starczy” + ogłoszenie;
  > 21 → fura (karty odkryte przy `bustRevealed`); limit kart → koniec ręki.
  21 nie kończy ruchu. Pusta talia → tylko „Starczy”.
- Rodzinne: perskie > najwyższy wynik ≤ 21; remis wg `familyTie`.
- Z bankierem: każdy gracz vs bank; gracz +1 za wygrany pojedynek, bank +1
  za większość wygranych (`majority`) albo za każdy (`perDuel`).
- Partia: wygrywa jedyny lider z wynikiem ≥ celu po pełnej rundzie. „1 runda”
  to dokładnie jedna runda: remis na szczycie = remis (nie liczy się do
  wygranych partii; rozstrzyga `matchIsOver` w `src/game/setup.ts`).

## Boty

| Poziom | Postać | Polityka |
|---|---|---|
| 1 | Zosia (Początki) | staje przy 15, 25% losowych decyzji |
| 2 | Kuba (Łatwy) | staje przy 14 |
| 3 | Witek (Ryzykant) | staje przy 20 |
| 4 | Hela (Ostrożna) | staje przy 16 |
| 5 | Ola (Średnia) | staje przy 17 |
| 6 | Marek (Trudny) | staje przy 17, patrzy na stół |
| 7 | Profesor (Ekspert) | ewaluator, 40 próbek |
| 8 | Hrabia (Mistrz) | ewaluator, 1500 próbek |

Kolejność i rozróżnialność sąsiednich poziomów zmierzone turniejem
(`docs/BOTS.md`, porównanie parami na tych samych rozdaniach, z > 2).
Ewaluator: ok. 7–11 ms na 1500 próbek w Node (`docs/STATS.md`). Siła
w Oczku ma niski sufit (mało informacji) — najlepsze boty wygrywają
ok. 36% rund rodzinnych przy 4 graczach.

Ewaluator wnioskuje z tego, co widać: liczba kart, ogłoszone perskie oczko,
„Starczy” (ręka zgodna z modelem przeciwnika), ujawnione fury. Rywal, który
nie pasuje do modelu, po kilkunastu próbkach przestaje być wymuszany.

## Testy

- `src/storage/__tests__/kv.test.ts` — brak / zły JSON / odrzucony przez
  walidator → `null`, kolejność zapisów, awaria magazynu.
- `src/ui/__tests__/components.test.tsx` — Button3D, Dialog, BottomSheet,
  Header, karty (etykiety dla czytnika ekranu), Portrait.
- `src/i18n/__tests__/` — liczba mnoga (tabele CLDR), kształt słowników,
  wybór języka, wiersz „Język”; `src/ui/__tests__/haptics.test.ts`.
- `src/engine/__tests__/` — karty, RNG (jednorodność tasowania), reguły
  (walidacja), wartości rąk (tabele), runda (ruchy, niezmienniki na 1500
  losowych rundach, determinizm, brak mutacji), rozliczenia (tabele family
  i bank), partia (koniec, dogrywka, rotacja), widok (tysiące stanów bez
  cudzych zakrytych kart).
- `src/ai/__tests__/` — ewaluator (P(fura) dokładne na ręcznych przykładach,
  zbieżność MC z dokładnym wyliczeniem wszystkich kolejności kart,
  wnioskowanie z „Starczy” i perskiego oczka, kawałki = całość, anulowanie),
  polityki, postacie (kolejność = zmierzona siła), boty widzą tylko swój widok.
- `src/game/__tests__/` — kontroler bez UI (natychmiastowy `sleep`, stałe
  ziarno, mock decyzji botów): pełne partie family i bank, brak cudzych kart
  w snapshotach, odsłanianie po kolei, zapis → odczyt → kontynuacja = ten sam
  wynik, rewanż, „ta runda jeszcze raz”, „Pokaż wynik” w trakcie ruchu banku,
  błędy; `useGame` (autozapis, statystyki, sprzątanie).
- `src/table/__tests__/` — render stołu z zamockowanym kontrolerem (ruch,
  „Pokaż wynik”, koniec rundy i partii, menu z poddaniem, wskazówki),
  komunikaty dla każdego momentu partii (bez form rodzajowych), układ miejsc.
- `src/storage/__tests__/save-stats.test.ts` — walidacja zapisu (zepsute
  dane → `null`), reduktory statystyk, brak utraconych aktualizacji.
- `src/__tests__/App.render.test.tsx` — test dymny: onboarding → nowa gra →
  cała partia („Pokaż wynik”) → lobby → wznowienie; samouczek; ustawienia
  i reguły domowe; zakładki i „wstecz” Androida.
- `src/history/__tests__`, `src/trainer/__tests__` — zapis → odczyt →
  powtórka identyczna (family i bank), inna wersja silnika / zła decyzja,
  tabela klasyfikacji decyzji, limit 50 i zepsute rekordy, ekrany historii
  i powtórki, trener tylko w moim ruchu i z mojego widoku.
- `src/profile/__tests__` — każda odznaka (z rundy i z liczników, także
  „o jeden za mało”), każdy próg rangi, sugestia rywala, ekran profilu.
- `src/lan/__tests__` — protokół na transporcie pamięciowym: host + 3 gości
  (family i bank), żaden gość nie dostaje cudzych zakrytych kart, rozłączenie
  → bot → powrót, wynik = lokalna powtórka tych samych decyzji; odmowy
  (pełny stół, gra trwa, inna wersja), „Starczy” po czasie, parsowanie;
  ekrany: gospodarz z botem, gość po kodzie, obaj przy stole.
- `src/premium/__tests__` — portfel (limity, reklama +1, północ, scalanie,
  walidacja), provider z fałszywym sklepem i reklamami (zakup, kody,
  synchronizacja, nowy dzień, porzucona reklama, bez providera — bez
  ograniczeń), adaptery RevenueCat i AdMob na atrapach SDK (`store.test.ts`,
  `ads.test.ts`); w `App.render.test.tsx`
  limity: duży stół raz dziennie, podpowiedzi trenera.
- `src/onboarding/__tests__`, `src/newgame/__tests__`, `src/storage/__tests__/prefs.test.ts`
  — ziarno samouczka, nowa gra (limity, wybory), opisy reguł, walidatory.

## Konfiguracja właściciela (krok po kroku)

Pełna checklista: `store/RELEASE.md`. W skrócie:

1. **Konta**: Google Play Console, Apple Developer, Expo (EAS).
2. **Podpisywanie Androida**: klucz uploadu (`keytool …`, alias
   `oczko-upload`) i wpisy `OCZKO_UPLOAD_*` w `~/.gradle/gradle.properties`
   (plugin `plugins/withReleaseSigning.js`); Play App Signing włączone.
   Plugin `plugins/withOptionalFeatures.js` oznacza Wi‑Fi, ekran pionowy
   i aparat jako opcjonalne (`android:required="false"`), żeby Google Play
   nie ukrywał aplikacji przed tabletami, ChromeOS, Play Games na PC i XR.
   Plugin `plugins/withNoMinify.js` wyłącza R8 w wersji release (szablon
   Expo go włącza; z R8 aplikacja padała przy starcie — WorkManager z Google
   Mobile Ads nie tworzył bazy `WorkDatabase`): `gradle.properties`,
   `minifyEnabled false` wprost w `app/build.gradle` i reguły `-keep` dla
   Room/WorkManager.
3. **Build**: `node build.js --aab` (lokalnie, wymaga Android SDK i NDK)
   albo `npx eas build -p android|ios --profile production`.
4. **Sklepy i RevenueCat krok po kroku** (Google Cloud, Play Console,
   App Store Connect, produkty i ceny): `docs/SKLEPY-KONFIGURACJA.md`.
5. **RevenueCat**: projekt, uprawnienie `pro`, oferta z dowolnymi pakietami
   (np. roczny z okresem próbnym i dożywotni); klucze w `app.json` →
   `extra.monetization` (`offering` — opcjonalnie inna niż bieżąca).
6. **AdMob**: aplikacje i jednostki „Rewarded” (ID w `app.json`);
   **zablokuj kategorie „Gambling & Betting” i „Social Casino”**; komunikat
   zgód UMP dla EOG/UK/CH.
7. **Kwestionariusze ocen**: `store/rating-answers.md` (Simulated Gambling:
   None / No).
8. **Opis i grafiki**: `store/listing-pl.md`, `store/icon-512.png`,
   `store/feature-graphic.png`; polityka prywatności `store/privacy.md`
   pod publicznym adresem (`privacyUrl`).

## Dokumenty

- `PLAN.md` — plan implementacji, decyzje (§0), specyfikacja silnika, etapy
  (Etapy 12–15 i §12: wiele języków — zaplanowane).
- `docs/RYNKI.md` — raport rynków zagranicznych (ranking, bariery, ASO).
- `CLAUDE.md` — zasady pracy i architektury.
- `docs/BLUEPRINT.md` — opis aplikacji Pan (wzorzec architektury).
- `docs/mockups/oczko-makiety.html` — makiety ekranów (zaakceptowane),
  `docs/mockups/oczko-pro.html` — paywall, limit dzienny, wygląd,
  `docs/mockups/oczko-stol.html` — propozycja nowego wyglądu: własne karty, postacie
  z minami i odzywkami, lobby jako stół (grywalna, czeka na akceptację).
- `docs/MONETYZACJA.md` — przegląd monetyzacji (24.12.2026): sposób zarabiania i kod
- `docs/AUDYT.md` — audyt kodu i interfejsu (23.12.2026): lista problemów z priorytetami
  i stanem napraw.
- `docs/STATS.md`, `docs/BOTS.md` — pomiary (`npm run stats`, `npm run tournament`).
- `store/` — opis w sklepach, polityka prywatności, odpowiedzi do ocen, checklista wydania.

## Wzorzec

Repozytorium Pana (`dawiq/pan`, gałąź `ccr-3c56375b-8hrsv2`) sklonowane obok
w `../pan`, tylko do odczytu.
