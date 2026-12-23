# Audyt kodu i interfejsu — 23.12.2026

Wersja 1.0.5 (`6589e33`). Testy (639), typecheck i lint: zielone.

**Jak sprawdzane:** lektura kodu, symulacje na silniku, cała aplikacja
uruchomiona w przeglądarce (react-native-web, ekrany 360×640 i 360×800).
**Nie sprawdzone:** prawdziwy telefon, zakupy, reklamy, Wi‑Fi między dwoma
urządzeniami, TalkBack / VoiceOver.

**Stan: wszystkie punkty naprawione 23.12.2026**, z testami. Miejsca w kodzie
dotyczą wersji sprzed napraw. Wyjątki:
- 29 — zostaje jako zamierzone: limit dotyczy stołu, rewanż przy nim go nie zużywa.
- 30 — zgłoszenie krytyczne i pakiety Expo załatwione; zostało kilka zgłoszeń
  w narzędziach do budowania i testów (nie trafiają do aplikacji), bez poprawki
  zgodnej z tą wersją Expo.
- 14, 17, 24, 27, 28 — do sprawdzenia na telefonie.

Dowód: **U** — potwierdzone uruchomieniem, **K** — wynika z kodu.

## Wysokie — przed następnym wydaniem

| # | Problem | Miejsce | Dowód | Poprawka |
|---|---|---|---|---|
| 1 | Stół Wi‑Fi z Pro: przy talii 32 i 8 osobach (albo 24 i 6+) „Rozdaj karty” rzuca nieobsłużony wyjątek. Talia 32 jest domyślna w DE, AT, CZ, SK, HU i na Bałkanach. | `src/lan/host.ts:190`, `:235` | U: `8 seats with a deck of 32` | Limit miejsc = `min(maxSeats, MAX_SEATS[deck])`, także przy zmianie zasad |
| 2 | Utrata partii bez pytania: gra → menu → Zasady → „Pokaż na przykładzie” → zagraj → „Graj” nadpisuje trwającą partię. | `App.tsx:339`, `:411` | U: zmienione ziarno zapisu, brak pytania | Odczyt zapisu przed startem zamiast `stored.saved` |
| 3 | Animacja „Perskie oczko!” znika po 0,1–0,4 s zamiast 2,3 s, gdy po niej rusza się bot (następny ruch czyści zdarzenia). | `src/table/TableScreen.tsx:142`, `src/game/GameController.ts:368` | U: 401 / 214 / 79 ms (tempo wolne / normalne / szybkie) | Zapamiętać zdarzenie w stanie stołu do `onDone` |
| 4 | Tryb z „Jak grasz u siebie” nie działa w nowej grze: lobby pokazuje „Z bankierem”, a „Nowa gra” otwiera się jako „Rodzinne”. | `App.tsx:420` | U | Przy zapisie zasad zaktualizować też `choices.mode` |

## Średnie

| # | Problem | Miejsce | Dowód | Poprawka |
|---|---|---|---|---|
| 5 | Pontoon: Profesor i Hrabia zawsze dobierają przy miękkim 18–20 (as + 7, 8, 9), bo „nie grozi fura”. Przy 20 szansa spada z 70% do 48%; takie ręce są rzadkie, więc cała siła rośnie po poprawce tylko o ok. 0,5–0,8 pp. | `src/ai/policies.ts:80` | U | Skrót tylko bez miękkiego asa |
| 6 | Fałszywe „Masz niedokończoną partię”: po dograniu wznowionej partii i „Nowa gra”. | `App.tsx:339`, `:450` | U | Jak w 2 |
| 7 | Stół 8 osób: skrajni rywale nachodzą na sąsiadów (karty i „Starczy” zasłonięte) także na 360×800. | `src/table/layout.ts:19` | U | Większy odstęp w pionie albo dwa rzędy |
| 8 | Małe ekrany (640 dp): koniec rundy przy 8 osobach ucina tytuł; przy 3 nowych odznakach „Do lobby” i „Nowa gra” są poza ekranem. Ręka z 7+ kart zasłania wynik. | `src/table/RoundEnd.tsx:71`, `:214`, `:228` | U | Przewijanie całego panelu, zakładanie kart wg szerokości |
| 9 | „1 runda” z bankierem przy 4 osobach kończy się po jednej rundzie tylko w 31% gier (średnio 2,2; 6 osób: 2,8), bo remis na szczycie gra się dalej. | `src/engine/match.ts` | U: 5000 gier na wariant | Koniec po jednej rundzie z remisem albo zmiana nazwy |
| 10 | „Furę widać od razu” wyłączone: ukrytą furę da się rozpoznać. Karta i „Starczy” przychodzą w jednej paczce, zwykłe „Starczy” osobno. Dotyczy też gości Wi‑Fi. | `src/engine/view.ts:92`, `src/game/GameController.ts:368` | U: 155 na 155 ukrytych fur | Osobne wysłanie „Starczy” po zwykłej pauzie |
| 11 | „Zasady” w menu: przy stole Wi‑Fi nic nie robi, w samouczku wyrzuca do lobby. | `src/lan/LanScreen.tsx:569`, `src/onboarding/TutorialScreen.tsx:53` | U | Zasady jako nakładka albo ukryty wiersz |
| 12 | „Nowa odznaka” pokazuje się znów po rewanżu. „Seria” i „Weteran” nie są ogłaszane nigdy. | `App.tsx:159`, `src/profile/progress.ts:60` | U / K | Czyścić przy rewanżu, dodać odznaki z liczników |
| 13 | Jeden nieudany odczyt pamięci kasuje statystyki (900 rund → 1); tak samo działa historia. | `src/storage/kv.ts:43`, `src/storage/stats.ts:126` | U | Odróżnić „brak danych” od błędu i wtedy nie zapisywać |
| 14 | Historia to jeden wpis: 50 partii 8‑osobowych do 15 pkt to ok. 2,9 MB, a Android zwykle nie odczyta wiersza powyżej ok. 2 MB (skutek jak w 13). Eksport 50 partii 4‑osobowych ma ok. 1,3 MB, a udostępnianie tekstu na Androidzie mieści ok. 1 MB; błąd jest ukrywany. | `src/storage/history.ts`, `src/history/HistoryScreen.tsx:57` | Rozmiar U, skutek na telefonie K | Klucz na partię, krótszy zapis decyzji, eksport jako plik |
| 15 | Trener bez Pro: 3 darmowe podpowiedzi znikają same w pierwszych 3 ruchach, zwykle w 1. rundzie. | `src/trainer/TrainerPanel.tsx` | U | Podpowiedź na stuknięcie |
| 16 | „Bank dobiera do 17”: trener bez końca pokazuje „liczę szanse…”, a analiza ocenia ruchy wymuszone, także jako błąd. | `src/trainer/TrainerPanel.tsx:26`, `src/history/analysis.ts:28` | U: 494 ruchy, 8 „błędów” | Pomijać ruchy z jedną możliwością |
| 17 | Dostępność: na iOS brak komunikatów rundy (`accessibilityLiveRegion` działa tylko na Androidzie); na Androidzie nakładki nie zasłaniają stołu czytnikowi; suwaka powtórki nie da się obsłużyć czytnikiem ani przeciągnąć. | `src/table/`, `src/ui/BottomSheet.tsx`, `src/history/ReplayScreen.tsx:183` | K | `announceForAccessibility`, `importantForAccessibility`, akcje suwaka |
| 18 | Lista stołów Wi‑Fi pokazuje stary tryb po zmianie w lobby gospodarza. | `src/lan/LanScreen.tsx:238` | U | Użyć istniejącego `update()` |
| 19 | Brak `ErrorBoundary`, a goście przyjmują niepełny stan od gospodarza (np. `me: 99`, `lastEvents: [null]`), co wywróci ekran. | `src/lan/protocol.ts:152`, `App.tsx` | Walidacja U, skutek K | Pełna walidacja i ekran błędu |

## Niskie

| # | Problem | Miejsce | Dowód |
|---|---|---|---|
| 20 | Polszczyzna: „Najbliżej 21: Ty z perskie oczko”, „1 dobrych, 0 błędów”, bez odmiany. | `src/i18n/pl/table.ts:83`, `src/i18n/pl/history.ts:56` | K / U |
| 21 | „Starczy” jest wyróżnione zawsze, także przy 5 punktach — sugeruje zły ruch. | `src/table/TableScreen.tsx:283` | U |
| 22 | Na małym ekranie trener zasłania podpis „Twój ruch”, a wskazówka zasłania trenera. | `src/table/TableScreen.tsx:371` | U |
| 23 | Ekran „Zasady → Warianty” we wszystkich językach pomija talię 36. Wskazówka o banku mówi „wygrywa remisy” także przy innej regule. | `src/i18n/*/rules.ts`, `src/i18n/pl/table.ts` | K |
| 24 | Ikona na Androidzie ma ciemnozielone tło (plakietka „21” się zlewa), a README i sklep pokazują miedziane; `adaptive-icon-bg.png` nie jest podpięty. | `app.json` | U |
| 25 | Oczko Pro: na 360×800 plan „Na zawsze” jest schowany pod stopką. | `src/premium/PaywallScreen.tsx` | U |
| 26 | Po zmianie języka na ukraiński lub rosyjski nagłówki mają zastępczą czcionkę do restartu. | `src/ui/fonts.ts` | U |
| 27 | Duża czcionka systemowa (150%): ucięte „Ze znajomymi”, łamane „Dobieram” i „28%” u trenera. | `src/home/HomeScreen.tsx`, `src/trainer/TrainerPanel.tsx` | U |
| 28 | Wi‑Fi: ekran telefonu może zgasnąć w trakcie gry (brak blokady wygaszania). | `src/lan/` | K |
| 29 | Rewanż przy stole 7–8 osób omija dzienny limit. Do decyzji: błąd czy zamierzone. | `src/game/GameController.ts` | K |
| 30 | Zależności: 6 zgłoszeń `npm audit` (1 krytyczne: `cross-spawn`, tylko budowanie na Windows); 8 pakietów Expo do aktualizacji. | `package.json` | U |
| 31 | `store/RELEASE.md` podaje wersję 1.0.0 (1), a `app.json` 1.0.5 (6). | `store/RELEASE.md` | K |

Na przyszłość: po podniesieniu `targetSdk` do 37 (teraz 36) gra przez Wi‑Fi
będzie wymagać zgody `ACCESS_LOCAL_NETWORK` —
[dokumentacja Androida](https://developer.android.com/privacy-and-security/local-network-permission).

## Co jest w porządku

- Silnik: determinizm, rozliczenia i ukrywanie kart. Goście Wi‑Fi nie dostają
  cudzych kart, talii ani ziarna (poza śladem z punktu 10).
- Ruchy i wiadomości gości są sprawdzane przez gospodarza.
- Żadnych słów ani mechanik hazardowych; reklamy tylko na żądanie.
- Teksty DE, UK i HU mieszczą się na sprawdzonych ekranach.

## Luki w testach

- `ads.ts` 14%, `store.ts` 28%, `tcp.ts` 4% pokrycia (moduły natywne —
  sprawdza je dopiero telefon).
