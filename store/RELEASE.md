# Wydanie w Google Play i App Store — checklista

`[x]` — zrobione w repozytorium, `[ ]` — do zrobienia przez właściciela
(konta, klucze, panele sklepów). Bez słów z listy zakazanych (`PLAN.md` §9).

## 0. Decyzje i wersja

- [x] Nazwa „Oczko — gra w karty”, bundle id / package `com.dawikk.oczko`
      (`app.json`).
- [x] Expo SDK 58, React Native 0.88 (New Architecture), `expo-dev-client`.
- [x] `version` i Android `versionCode`: aktualne w `app.json` (podbijaj przy każdym
      wydaniu; EAS `autoIncrement` w profilu `production`).
- [x] Uprawnienia: iOS `NSLocalNetworkUsageDescription`,
      `NSBonjourServices` (`_oczko._tcp`), aparat (tylko skan QR stołu);
      Android: zbędne zablokowane (`blockedPermissions`).
- [x] Grafiki z `npm run art`: ikona, adaptive icon, splash,
      `store/icon-512.png`, `store/feature-graphic.png`; dźwięki
      `npm run sounds`.

## 1. Konta

- [ ] Google Play Console (opłata jednorazowa), App Store Connect (Apple
      Developer Program).
- [ ] Konto Expo (EAS) — `npx eas login`.

## 2. Klucze i podpisywanie

- [ ] Android, build lokalny: klucz uploadu
      `keytool -genkeypair -v -keystore oczko-upload.jks -alias oczko-upload -keyalg RSA -keysize 2048 -validity 10000`,
      a w `~/.gradle/gradle.properties`:
      `OCZKO_UPLOAD_STORE_FILE`, `OCZKO_UPLOAD_STORE_PASSWORD`,
      `OCZKO_UPLOAD_KEY_ALIAS`, `OCZKO_UPLOAD_KEY_PASSWORD`
      (plugin `plugins/withReleaseSigning.js`; bez nich — klucz debug).
      Nigdy nie commituj `.jks` (jest w `.gitignore`).
- [ ] Włącz Play App Signing w Play Console.
- [x] Release bez R8 (`plugins/withNoMinify.js`) — z R8 start kończył się
      błędem `Failed to create an instance of androidx.work.impl.WorkDatabase`.
- [x] Funkcje sprzętowe opcjonalne (Wi‑Fi, ekran pionowy, aparat) — plugin
      `plugins/withOptionalFeatures.js`; Play nie ogranicza dostępności.
- [ ] iOS: certyfikaty i profile zarządza EAS (`eas credentials`) albo Xcode
      (`node build.js --ios --team <TEAM_ID>`).

## 3. Budowanie

- [x] `node build.js` — menu: APK / AAB (`--aab`) / iOS (Xcode lub EAS).
- [x] `eas.json`: `development` (dev client), `preview` (APK), `production`.
- [x] Build AAB sprawdzony: `expo prebuild -p android` +
      `./gradlew bundleRelease -PreactNativeArchitectures=arm64-v8a`
      → `app-release.aab` (ok. 33 MB; SDK 37, NDK 27.1, JDK 21; bez klucza
      uploadu podpisany kluczem debug).
- [ ] Wydanie: `node build.js --aab` z kluczem uploadu → `dist/oczko-<wersja>.aab`
      (albo `npx eas build -p android --profile production`).
- [ ] `npx eas build -p ios --profile production` (albo `node build.js --ios --eas`)
      — wymaga konta Apple; build iOS nie był uruchamiany (brak macOS/EAS
      w środowisku deweloperskim).
- [x] Przed buildem: `npm test`, `npm run typecheck`, `npm run lint` na zielono.

## 4. Testy na urządzeniach

- [ ] Partia rodzinna i z bankierem 2–6 graczy do końca; „Pokaż wynik”,
      rewanż, wznowienie po zamknięciu aplikacji.
- [ ] Onboarding i samouczek na świeżej instalacji.
- [ ] Wi‑Fi: 2 telefony (Android + iOS) — lista stołów (mDNS), kod, QR,
      wyjście z sieci i powrót, „Starczy” po 30 s.
- [ ] Oczko Pro: zakup w sandboxie (roczny z okresem próbnym, dożywotni),
      „Przywróć zakupy”, kod promocyjny; karta testowa „slow test card”
      (płatność oczekująca: „Sklep jeszcze potwierdza…”, potem Pro samo).
- [ ] Reklama z nagrodą (testowa jednostka w buildzie deweloperskim):
      formularz zgód w EOG, nagroda po obejrzeniu, brak reklam w trakcie rundy;
      „Obejrzyj reklamę” i od razu „Może później” → reklama się nie pojawia;
      zmiana zgody w „Prywatności reklam” działa bez restartu.
- [ ] TalkBack / VoiceOver: komunikaty rundy, etykiety kart, przyciski ≥ 44 px.
- [ ] „Ogranicz ruch” — animacje bez ruchu.

## 5. Zrzuty ekranu

- [x] Telefon, Google Play (1080×1920): `store/screenshots/pl/` (5) i
      `store/screenshots/en/` (5) — `npm run screenshots` z ekranów w
      `store/screenshots/src/` (bez pasków systemu, 1080 px szerokości).
- [ ] Ekrany `*-persian`, `*-lobby`, `*-round-end`, `*-match-end`, `pl-bank`
      i `en-wifi` w `src/` to podgląd aplikacji z przeglądarki. Przed
      wysłaniem zrobić takie same z telefonu i powtórzyć `npm run screenshots`.
- [ ] Wgrać do Play Console: pl-PL ← `pl/`, pozostałe języki ← `en/`.
- [ ] App Store (6,7" i 5,5") i zrzuty pozostałych języków — później.

## 6. Google Play Console

- [ ] Opis per język: `store/listing-{pl,en,de,cs,sk,hu,uk,ru,sh}.md` (nazwa,
      krótki i pełny opis), grafiki (`store/feature-graphic.png`, `-en`, `-de`,
      `-cs`, `-sk`, `-hu`, `-uk`, `-ru`, `-sh`) i zrzuty ekranu w każdym języku.
      `listing-sh.md` → wersje „hr”, „sr” (i „bs”, jeśli konsola ją ma).
- [ ] Kraje dystrybucji: **bez Rosji i Białorusi** (wstrzymane płatności
      Google/Apple, sankcje UE — `docs/RYNKI.md`); rosyjski jest dla
      Kazachstanu, Mołdawii, krajów bałtyckich i diaspory.
- [ ] Kategoria: Gry → Karciane. Grupa docelowa: 13+ (ze względu na
      reklamy) — albo „wszyscy” po zablokowaniu reklam dla dzieci.
- [ ] Ocena treści (IARC): odpowiedzi z `store/rating-answers.md`
      — **Simulated gambling: No**.
- [ ] Bezpieczeństwo danych: identyfikatory urządzenia (AdMob, RevenueCat)
      i historia zakupów — tak, do reklam i zakupów; dane gry — tylko na
      urządzeniu; szyfrowanie w tranzycie — tak; usuwanie danych — przez
      odinstalowanie.
- [ ] Reklamy: „Aplikacja zawiera reklamy” — tak.
- [x] Strona, polityka prywatności i regulamin (repo DawikkApps, `public/Oczko/`):
      https://dawikk-apps.vercel.app/Oczko,
      https://dawikk-apps.vercel.app/Oczko/privacyPolicy.html,
      https://dawikk-apps.vercel.app/Oczko/termsOfUse.html — w `app.json`.
- [ ] Adres polityki prywatności wpisz w Play Console i App Store Connect.
- [ ] Produkty: np. subskrypcja roczna z okresem próbnym i produkt
      jednorazowy (te same w RevenueCat; nazwy dowolne — kod ich nie zna).

## 7. App Store Connect

- [ ] Opis i słowa kluczowe per język: `store/listing-{pl,en,de,cs,sk,hu,uk,ru,sh}.md`
      (App Store: „sh” jako „hr”; Serbia czyta wersję chorwacką lub angielską).
- [ ] Dostępność: bez Rosji i Białorusi.
- [ ] Age Rating: `store/rating-answers.md` — **Simulated Gambling: None**.
- [ ] App Privacy: identyfikatory (reklamy — bez śledzenia między
      aplikacjami, bez ATT), zakupy.
- [ ] Zakupy w aplikacji: subskrypcja (grupa „Oczko Pro”) i zakup
      jednorazowy; regulamin (EULA) i polityka prywatności w opisie.

## 8. Monetyzacja (konfiguracja właściciela)

1. [ ] **RevenueCat**: projekt „Oczko”, uprawnienie (entitlement) `pro`
   (inna nazwa → `extra.monetization.entitlement`), oferta oznaczona jako
   bieżąca (albo jej identyfikator w `extra.monetization.offering`).
   Pakiety dowolne: tygodniowy, miesięczny, 2/3/6 miesięcy, roczny,
   dożywotni lub „Custom” (rodzaj wg okresu produktu; produkt bez okresu =
   na zawsze). Kolejność na ekranie = kolejność w ofercie; domyślnie
   zaznaczony plan z okresem próbnym. Zmiany w panelu działają bez nowego
   wydania. Klucze publiczne SDK w `app.json` → `expo.extra.monetization`
   (`revenueCatAndroidKey`, `revenueCatIosKey`). Bez kluczy zakupy są
   niedostępne, aplikacja działa.
2. [x] **AdMob**: aplikacja Android i iOS, jednostka „Rewarded” („Oczko —
   nagroda”, 1 × bonus). ID aplikacji w pluginie `react-native-google-mobile-ads`
   (`app.json`), ID jednostek w `expo.extra.monetization.rewardedAndroid /
   rewardedIos`; build deweloperski używa testowej jednostki Google.
   Po publikacji: AdMob → aplikacja → Ustawienia → połącz ze sklepem.
3. [x] **AdMob — zablokowane kategorie (obowiązkowo)**: Blocking controls →
   Sensitive categories: zablokuj **„Gambling & Betting”**
   i **„Social Casino”** dla obu aplikacji. Oczko to gra na punkty, bez pieniędzy
   i nagród — reklamy hazardu nie mogą się w niej pojawiać. Ustawione na całym
   koncie: „Gambling & Betting” (kategoria hazardowa 18+), „Alkohol”, „Społecznościowe gry
   hazardowe” zablokowane.
   Ocena treści reklam: najwyżej **PG**, ustawiona w kodzie (`src/premium/ads.ts`).
   Ma pierwszeństwo przed ustawieniem w panelu (tam zostało MA).
4. [x] **Formularz zgód (UMP)**: AdMob → Privacy & messaging, komunikat GDPR
   dla EOG/UK/CH. Bez zgody reklamy są niespersonalizowane; zmiana zgody
   w Ustawieniach → „Prywatność reklam”. Komunikat „Oczko — zgoda RODO”
   opublikowany (Android + iOS; pl, en, cs, de, hr, hu, ru, sk, sr, uk;
   „Zgadzam się” + „Zarządzaj opcjami”). Komunikat stanów USA — pominięty.
5. [x] **Regulamin i polityka prywatności**: `termsUrl` / `privacyUrl`.

## Zasady reklam w aplikacji

- [x] Reklama z nagrodą tylko na żądanie (arkusz limitu, ustawienia), nigdy
      w trakcie rundy i nigdy dla Oczko Pro.
- [x] Nagroda: +1 do wybranego limitu dziennego (podpowiedź trenera,
      analiza partii, stół 7–8 osób) albo wygląd na 24 h.
