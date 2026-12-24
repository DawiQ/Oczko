# Przegląd monetyzacji — 24.12.2026

Zakres: sposób zarabiania (ceny, zawartość Pro, limity, reklamy) i kod
(`src/premium/`, wywołania w `App.tsx`, `src/trainer/`, `src/history/`,
`src/lan/`). Wersja aplikacji 1.0.5. Zakupów i reklam nie sprawdzono na
telefonie ani w prawdziwym sklepie.

**Stan napraw (24.12.2026):** punkty 1–7, 9, 10 i 12–16 naprawione,
z testami. Miejsca w kodzie dotyczą wersji sprzed napraw. Otwarte:
- 8 i 11 — razem z nowym ekranem zakupu, po makiecie;
- 17 — adres kontaktowy wpisuje właściciel;
- propozycje A–G — do decyzji.

Dowód: **U** — potwierdzone uruchomieniem (atrapy sklepu i reklam),
**K** — wynika z kodu, **Z** — zasady lub dane zewnętrzne (źródła na końcu).

## Wniosek

Model jest uczciwy i pasuje do gry: pełna gra za darmo, Pro niczego nie
zmienia między ludźmi, reklamy tylko na żądanie. Zarobi jednak mało, bo
najlepszy produkt („na zawsze”) nie jest domyślny, reklama jest ukryta tam,
gdzie jest potrzebna, a wyglądów, które łatwo pokazać, paywall nie pokazuje.
Kod jest dobrze podzielony, ale miał błędy, które blokowały darmowe limity,
gubiły zakupy i psuły reklamy (punkty 1–4).

## Sposób zarabiania

### Skala (szacunek, nie pomiar)

| Źródło | Założenia | Wynik |
|---|---|---|
| Pro | 1000 instalacji w Polsce, kupuje 0,4–1,0% (mediany gier wg RevenueCat), prowizja ok. 15% | 80–415 zł |
| Reklamy | 100 graczy dziennie, 0,3–1 reklamy na osobę, 2–5 USD za 1000 wyświetleń | 2–15 USD miesięcznie |

Dolna granica Pro: 4 plany roczne, górna: 10 zakupów „na zawsze”. Przy małej
liczbie graczy ważniejszy od reklam jest każdy pojedynczy zakup.

### Co zmienić (od najważniejszego)

| # | Obserwacja | Propozycja |
|---|---|---|
| A | Zaznaczony na starcie jest plan roczny z próbą (`defaultPlan`), a „na zawsze” kosztuje 2 × tyle. Mediana pierwszych odnowień rocznych to 23–40% (wszystkie kategorie), więc przeciętny klient roczny da łącznie mniej niż jeden zakup „na zawsze” (ok. 44 zł wobec 48,77 zł netto przy 40%). Gra bez serwera i bez stałej nowej zawartości słabo uzasadnia abonament. | „Na zawsze” pierwsze i zaznaczone, roczny z próbą jako drugi. Ceny zostawić do pierwszych pomiarów. |
| B | Podpowiedzi kończą się w trakcie rundy, a panel trenera prowadzi tylko do paywalla; reklama jest dopiero w ustawieniach. | Po rundzie, w której skończyły się podpowiedzi, wiersz „+1 podpowiedź za reklamę” w zeszycie z wynikami. Zasada „nigdy w trakcie rundy” zostaje. |
| C | Jedna podpowiedź za ok. 30 s reklamy to słaba wymiana (za darmo są 3 dziennie). | Reklama = +3 podpowiedzi. Analiza i duży stół zostają +1. |
| D | Paywall to lista tekstu. Własne talie, obrusy i rewersy — jedyne, co widać na pierwszy rzut oka — są piątym punktem listy. | Pasek z obrusami i kartami nad planami; przy wejściu z „Wyglądu” pokazać oglądany wzór. |
| E | Stół Wi‑Fi do 8 osób, gdy Pro ma tylko gospodarz, to najlepszy powód zakupu: jeden płaci, korzysta cała rodzina. Na liście jest w dopisku. | Osobny, pierwszy punkt: „Jedno Pro na cały stół Wi‑Fi”. |
| F | Nic nie mierzy, ile osób widzi paywall i skąd przyszły, więc cen i układu nie da się ocenić (`CLAUDE.md`: decyzje na pomiarach). | `Purchases.trackCustomPaywallImpression` jest w zainstalowanym SDK; powód otwarcia jako `paywallId`. Bez nowej biblioteki; dopisać w polityce prywatności. |
| G | Limit dużego stołu prawie nie działa: rewanże są bez limitu. | Zostawić (decyzja z audytu, pkt 29). Nie traktować jako źródła sprzedaży. |

Czego nie dodawać: reklam pełnoekranowych między rundami, banerów, waluty,
skrzynek i planu tygodniowego. Zysk przy tej skali byłby znikomy, a gra
straciłaby główną zaletę wobec konkurencji.

## Kod

### Wysokie — przed następnym wydaniem

| # | Problem | Miejsce | Dowód | Poprawka |
|---|---|---|---|---|
| 1 | Po północy limity się nie odnawiają, jeśli aplikacja została w pamięci. Gracz widzi „0 podpowiedzi”, a duży stół jest zablokowany, choć portfel by go wydał. Trwa do restartu albo innej zmiany portfela. | `src/premium/PremiumProvider.tsx` (`useMemo` bez czasu), `App.tsx:345` | U: następnego dnia `hintsLeft` 0, a `spend` zwraca `true` | Odświeżenie przy powrocie do aplikacji (`AppState`) i o północy; w `App.tsx` pytać portfel, nie zapamiętaną liczbę |
| 2 | Reklama pojawia się po zamknięciu okna. „Obejrzyj reklamę” → „Może później” → reklama się wczytuje (do 15 s) i wyskakuje, także w trakcie rundy. | `src/premium/ads.ts` (`LOADED` → `show`), `LimitSheet.tsx`, `LooksScreen.tsx` | U: pokazana po zamknięciu | Anulowanie wczytywania (sygnał z ekranu); po anulowaniu nie wywoływać `show()` |
| 3 | Płatność oczekująca (np. gotówką) kończy się tekstem „Zakup się nie udał”. RevenueCat zgłasza ją jako błąd `20`, a kod czeka na nią w odpowiedzi poprawnej. Gracz może zapłacić drugi raz. | `src/premium/store.ts` (`purchase`) | U: `20` → `error`; Z | Kod `20` → `pending` |
| 4 | Brak zgody jest pamiętany do restartu. Po udzieleniu jej w „Prywatności reklam” reklamy nadal nie działają; po wycofaniu zostaje stary znacznik personalizacji. | `src/premium/ads.ts` (`ready ??=`) | U: zgoda dana, reklama odrzucona | Czyścić `ready` po formularzu i gdy `allowed` jest `false` |
| 5 | Reklamy z oceną do **MA** (dla dorosłych) w grze rodzinnej z dziećmi i babcią. Google Play wymaga reklam odpowiednich do oceny wiekowej aplikacji. To Twoja wcześniejsza decyzja — proponuję ją zmienić. | AdMob (`store/RELEASE.md` §8), brak `setRequestConfiguration` w `ads.ts` | K, Z | Najwyżej PG w kodzie — [ma pierwszeństwo przed panelem AdMob](https://support.google.com/admob/answer/10477886) |

### Średnie

| # | Problem | Miejsce | Dowód | Poprawka |
|---|---|---|---|---|
| 6 | Poza EOG, Wielką Brytanią i Szwajcarią reklamy są zawsze niespersonalizowane, bo brak zapisu zgody jest czytany jak odmowa. Dotyczy m.in. Ukrainy, Serbii i Kazachstanu; zwykle oznacza to niższe stawki. | `src/premium/ads.ts` (`getUserChoices`) | U: `requestNonPersonalizedAdsOnly: true` | Znacznik tylko tam, gdzie zgoda jest wymagana; w EOG wybór przekazuje SDK Google |
| 7 | „Produkt już kupiony” (błąd `6`) pokazuje „Zakup się nie udał” zamiast przywrócić Pro. | `src/premium/store.ts` | U: `6` → `error`; Z | Po błędzie `6` od razu `restore()` |
| 8 | Z planu rocznego nie da się przejść na „na zawsze”: z Pro paywall sam się zamyka, a w ustawieniach jest tylko zarządzanie subskrypcją. | `PaywallScreen.tsx`, `App.tsx:604` | K | Wiersz „Kup na zawsze” dla subskrybentów, z informacją, że subskrypcję trzeba anulować osobno |
| 9 | iPhone: „7 dni za darmo” widzi też osoba, która próbę już wykorzystała. | `src/premium/store.ts` (`planOf`) | U; Z | `checkTrialOrIntroductoryPriceEligibility`; bez potwierdzenia pokazać zwykłą cenę |
| 10 | Gdy ceny się nie wczytają, nie ma przycisku „Spróbuj ponownie” — trzeba zamknąć i otworzyć ekran. | `PaywallScreen.tsx` | K | Przycisk ponowienia |
| 11 | Po zakupie paywall znika bez słowa; potwierdzenie jest tylko przy kodzie. | `PaywallScreen.tsx` | K | „Oczko Pro aktywne” z listą nowości i wejściem do „Wyglądu” |
| 12 | `revenueCatStore()` i `adMobAds()` nie mają żadnych testów — testowany jest tylko provider z atrapami. Stąd punkty 2–4, 6 i 7. | `src/premium/__tests__/` | K | Testy obu adapterów na atrapach SDK |

### Niskie

| # | Problem | Miejsce | Dowód |
|---|---|---|---|
| 13 | Analiza pobiera limit na początku. Rozpoczęcie drugiej przerywa pierwszą, która przepada. | `src/history/ReplayScreen.tsx:89` | K |
| 14 | „Prywatność reklam” poza EOG nic nie robi po stuknięciu i nic nie mówi. | `App.tsx:606` | K |
| 15 | „Zarządzaj” otwiera subskrypcje także kupującym „na zawsze”; błąd otwarcia nie jest obsłużony. | `App.tsx:604` | K |
| 16 | Ceny w `PLAN.md` §10 (6,99 € / 13,99 €) nie zgadzają się z `docs/SKLEPY-KONFIGURACJA.md` (6,49 € / 12,99 €). | dokumenty | K |
| 17 | W `store/privacy.md` brakuje adresu kontaktowego. | `store/privacy.md` | K |

Zakupy na iPhonie są wyłączone, bo `revenueCatIosKey` jest pusty (App Store
jeszcze nieskonfigurowany).

### Co jest dobrze

- Uprawnienie potwierdza sklep; stan zapamiętany służy tylko do startu bez sieci.
- Sklep i reklamy za interfejsami z wariantem „brak”; brak kluczy nie psuje gry.
- W kodzie nie ma nazw produktów ani tajnych kluczy; kolejność i ofertę zmienia się w RevenueCat.
- Cena, okres i odnowienie są opisane przy przycisku; są „Przywróć zakupy”, regulamin i prywatność.
- Nagroda tylko za reklamę obejrzaną do końca.
- Przestawianie zegara odnawia limity — przy grze bez serwera i tej skali nie warto tego zwalczać.

## Proponowana kolejność

1. ~~Błędy 1–4, 6 i 7 razem z testami adapterów (12)~~ — zrobione, razem
   z 5, 9, 10 i 13–16.
2. Paywall: A, D, E oraz 8, 10 i 11 — po akceptacji makiety HTML.
3. Reklamy: B i C; pomiar paywalla (F).
4. Przed App Store: klucz RevenueCat dla iOS.

## Źródła

- RevenueCat, State of Subscription Apps 2026: [gry](https://www.revenuecat.com/state-of-subscription-apps-2026-gaming) (mediana kupujących w 35 dni: 1,0%, na Google Play ok. 0,4%), [wszystkie kategorie](https://www.revenuecat.com/state-of-subscription-apps) (odnowienia roczne). Liczby odczytane ze streszczeń stron, nie z pełnych tabel; odnowienia nie dotyczą samych gier.
- [RevenueCat: kody błędów](https://www.revenuecat.com/docs/test-and-launch/errors), [okresy próbne na iOS](https://www.revenuecat.com/docs/subscription-guidance/subscription-offers/ios-subscription-offers).
- Google Play: [prowizje](https://support.google.com/googleplay/android-developer/answer/112622) (subskrypcje: 10% + 5% za płatność przez Google; dla zakupu jednorazowego przy małych obrotach przyjęto tyle samo — do sprawdzenia w Play Console), [zasady reklam](https://support.google.com/googleplay/android-developer/answer/9857753).
- Stawki reklam: `docs/RYNKI.md`; zakres 2–5 USD to szacunek.
