// App root: the onboarding, the main tabs (Graj · Profil · Zasady), new game,
// the table and the screens opened from them. Navigation is a plain `Screen`
// state (no library); Android "back" is handled here.
import { loadAsync as loadFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { chunkedEvaluator } from "./src/ai/evaluate";
import { personaById } from "./src/ai/personas";
import { HistoryScreen } from "./src/history/HistoryScreen";
import type { HistoryRecord } from "./src/history/record";
import { ReplayScreen } from "./src/history/ReplayScreen";
import { FREE_HISTORY, loadHistory, MAX_HISTORY, updateRecord } from "./src/storage/history";
import { TrainerPanel, TRAINER_SAMPLES, useTrainer } from "./src/trainer/TrainerPanel";
import { DEFAULT_RULES, type Rules } from "./src/engine/rules";
import type { SavedGame } from "./src/game/GameController";
import { PACES, type Pace } from "./src/game/pace";
import { freshSeed, localizeSetup, makeSetup } from "./src/game/setup";
import { deviceLang, deviceLocales, I18nProvider, resolveLang, useStrings, type Lang, type Strings } from "./src/i18n";
import { useGame, type GameSource, type UseGameOptions } from "./src/game/useGame";
import { LobbyScreen, type ResumeInfo } from "./src/home/LobbyScreen";
import { FREE_SEATS } from "./src/home/seats";
import { LanScreen, type LanDeps } from "./src/lan/LanScreen";
import { SettingsSheet } from "./src/home/SettingsSheet";
import { TabBar, type Tab } from "./src/home/TabBar";
import { RulesScreen } from "./src/info/RulesScreen";
import { HouseRulesScreen } from "./src/newgame/HouseRulesScreen";
import { TutorialScreen } from "./src/onboarding/TutorialScreen";
import { Welcome } from "./src/onboarding/Welcome";
import { presetForLocales, withPreset } from "./src/engine/presets";
import { loadHouseRulesOrNull, saveHouseRules } from "./src/storage/houseRules";
import { deviceKV, type KV } from "./src/storage/kv";
import { loadChoices, saveChoices, type NewGameChoices } from "./src/storage/newGame";
import { loadOnboardingDone, saveOnboardingDone } from "./src/storage/onboarding";
import { clearSavedGame, isResumable, loadSavedGame } from "./src/storage/save";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from "./src/storage/settings";
import { emptyStats, loadStats, saveStats, type Stats } from "./src/storage/stats";
import { ProfileScreen } from "./src/profile/ProfileScreen";
import { badges, type BadgeId } from "./src/profile/progress";
import type { PersonaId } from "./src/ai/personas";
import { resetHints } from "./src/table/hints";
import { TableScreen } from "./src/table/TableScreen";
import { covered } from "./src/ui/a11y";
import { DialogProvider, useConfirm } from "./src/ui/Dialog";
import { ErrorBoundary } from "./src/ui/ErrorBoundary";
import type { AdsApi } from "./src/premium/ads";
import { LimitSheet } from "./src/premium/LimitSheet";
import { LooksProvider, useLooks } from "./src/premium/LooksProvider";
import { LooksScreen } from "./src/premium/LooksScreen";
import { PremiumProvider, usePremium } from "./src/premium/PremiumProvider";
import type { StoreApi } from "./src/premium/store";
import type { Reward } from "./src/premium/wallet";
import { DISPLAY, DISPLAY_FONT } from "./src/ui/fonts";
import { setHapticsEnabled } from "./src/ui/haptics";
import { P } from "./src/ui/palette";
import { initSounds, setSoundEnabled } from "./src/ui/sound";

// Keep the native splash screen up until the font and stored data are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

export type Screen =
  | { name: "home"; tab: Tab }
  | { name: "game"; source: GameSource; key: number }
  | { name: "tutorial"; key: number }
  | { name: "houseRules"; from: Tab }
  /** The rules opened from the table's menu (back resumes the game). */
  | { name: "rules"; backToGame: boolean; /** The game's own rules (opened from the table). */ rules?: Rules }
  | { name: "history"; from: Tab }
  /** Playing with friends over Wi‑Fi (its own steps and back handling). */
  | { name: "lan"; key: number }
  | { name: "replay"; record: HistoryRecord; from: Tab }
  | { name: "looks"; from: Tab };

export interface AppProps {
  kv?: KV;
  /** Oczko Pro purchases and rewarded ads (tests pass fakes). */
  store?: StoreApi;
  ads?: AdsApi;
  /** Tests: the Wi‑Fi network in memory. */
  lanDeps?: LanDeps;
  /** Tests: the table's pace (otherwise from the settings). */
  pace?: Pace;
  /** Tests: bots' decisions and pauses. */
  decide?: UseGameOptions["decide"];
  sleep?: UseGameOptions["sleep"];
}

interface Stored {
  stats: Stats;
  saved: SavedGame | null;
  rules: Rules;
  choices: NewGameChoices;
  settings: Settings;
  onboarded: boolean;
}

export default function App(props: AppProps) {
  // The phone's language at once; the saved choice once the settings are read.
  const [lang, setLang] = useState<Lang>(() => deviceLang(deviceLocales()));
  return (
    <I18nProvider lang={lang}>
      <SafeAreaProvider style={{ backgroundColor: P.wall }}>
        <StatusBar style="light" />
        <DialogProvider>
          <PremiumProvider kv={props.kv ?? deviceKV} store={props.store} ads={props.ads}>
            <LooksProvider kv={props.kv ?? deviceKV}>
              <ErrorBoundary>
                <Root {...props} kv={props.kv ?? deviceKV} onLang={setLang} />
              </ErrorBoundary>
            </LooksProvider>
          </PremiumProvider>
        </DialogProvider>
      </SafeAreaProvider>
    </I18nProvider>
  );
}

/** A saved game with its names in the language in use. */
const localizeSaved = (saved: SavedGame, str: Strings): SavedGame => ({ ...saved, setup: localizeSetup(saved.setup, str) });

function resumeInfo(savedIn: SavedGame, str: Strings): ResumeInfo {
  const saved = localizeSaved(savedIn, str);
  const m = saved.match;
  const t = str.app.resume;
  const mode = saved.setup.rules.mode === "bank" ? t.bank : t.family;
  const kind = saved.setup.mode === "training" ? t.training : saved.setup.mode === "single" ? t.single : t.target(saved.setup.rules.target);
  return {
    line: t.line(mode, kind, m.roundNo),
    seats: saved.setup.seats.map((s, i) => ({
      name: s.name,
      persona: s.kind === "bot" ? s.persona : null,
      me: s.kind === "human",
      color: s.kind === "bot" ? personaById(s.persona)?.color ?? P.muted : P.accent,
      score: m.scores[i],
    })),
  };
}

function GameScreen({
  source,
  opts,
  trainer,
  banter,
  onExit,
  onRules,
}: {
  source: GameSource;
  opts: UseGameOptions;
  /** The trainer's panel (the setting; always in training). */
  trainer: boolean;
  /** The rivals' remarks (the setting). */
  banter: boolean;
  onExit: () => void;
  onRules: (rules: Rules) => void;
}) {
  // Badges earned in the match with this seed (a rematch has another one).
  const [fresh, setFresh] = useState<{ seed: number; ids: BadgeId[] } | null>(null);
  const [gameOpts] = useState<UseGameOptions>(() => ({
    ...opts,
    onBadges: (ids, seed) => setFresh((old) => ({ seed, ids: old?.seed === seed ? [...old.ids, ...ids] : ids })),
  }));
  const { game, snapshot } = useGame(source, gameOpts);
  const premium = usePremium();
  const str = useStrings();
  const on = trainer || snapshot.mode === "training";
  const { state: hint, ask } = useTrainer(snapshot, on, premium.pro ? {} : { gate: { left: premium.hintsLeft, spend: () => premium.spend("hint") } });
  return (
    <TableScreen
      game={game}
      kv={opts.kv}
      onExit={onExit}
      onRules={() => onRules(snapshot.rules)}
      onGiveUp={() => void clearSavedGame(opts.kv)}
      banter={banter}
      trainer={on ? () => <TrainerPanel evaluation={hint} left={premium.hintsLeft} onAsk={ask} onMore={() => premium.showPaywall("hints")} /> : undefined}
      recommend={hint && typeof hint === "object" ? hint.best : null}
      newBadges={badges(str).filter((b) => fresh?.seed === game.getSetup().seed && fresh.ids.includes(b.id))}
    />
  );
}

/** The analysis' evaluator (one at a time). */
const analysisEvaluator = chunkedEvaluator();
const evaluateForAnalysis = (view: Parameters<typeof analysisEvaluator.evaluate>[0], seed: number) =>
  analysisEvaluator.evaluate(view, { samples: TRAINER_SAMPLES, rng: { state: seed >>> 0 }, opponentModel: { standAt: 17 } });

function applySettings(s: Settings): void {
  setSoundEnabled(s.sound);
  setHapticsEnabled(s.haptics);
}

async function loadAll(kv: KV): Promise<Stored> {
  const [saved, savedRules, choices, settings, done, stats] = await Promise.all([
    loadSavedGame(kv),
    loadHouseRulesOrNull(kv),
    loadChoices(kv),
    loadSettings(kv),
    loadOnboardingDone(kv),
    loadStats(kv),
  ]);
  // Anyone who has played already skips the onboarding.
  const onboarded = done || stats.rounds > 0 || saved !== null;
  // No house rules yet: a fresh install gets the set of the phone's country
  // (PLAN.md §13); someone who played before keeps the app's defaults.
  const rules = savedRules ?? (onboarded ? DEFAULT_RULES : withPreset(DEFAULT_RULES, presetForLocales(deviceLocales())));
  return { stats, saved: isResumable(saved) ? saved : null, rules, choices, settings, onboarded };
}

function Root({ kv, pace, decide, sleep, lanDeps, onLang }: AppProps & { kv: KV; onLang: (l: Lang) => void }) {
  const str = useStrings();
  const confirm = useConfirm();
  const [screen, setScreen] = useState<Screen>({ name: "home", tab: "play" });
  const [stored, setStored] = useState<Stored | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const premium = usePremium();
  const looks = useLooks();
  const [limit, setLimit] = useState<null | "analysis" | "bigTable" | "hints">(null);
  /** The lobby's table. `fresh`: another game is being set up over an unfinished one. */
  const [lobby, setLobby] = useState({ fresh: false, training: false });
  /** Another screen has been opened since the app started. */
  const [played, setPlayed] = useState(false);
  if (!played && screen.name !== "home") setPlayed(true);
  // A missing font must not block the app (it falls back to the system font).
  const [fontsDone, setFontsDone] = useState(false);
  /** A new game is being started (a double tap on "Rozdaj karty"). */
  const starting = useRef(false);
  const ready = !!stored && fontsDone;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    let alive = true;
    loadAll(kv).then((s) => {
      if (!alive) return;
      applySettings(s.settings);
      onLang(resolveLang(s.settings.lang, deviceLocales()));
      setStored(s);
      loadFonts(DISPLAY_FONT)
        .catch(() => {})
        .finally(() => alive && setFontsDone(true));
    });
    void initSounds();
    return () => {
      alive = false;
    };
  }, [kv, onLang]);

  const reload = useCallback(
    () =>
      loadAll(kv).then((s) => {
        setStored((old) => (old ? { ...s, onboarded: true } : s));
      }),
    [kv]
  );

  const home = useCallback(
    /** `keepTable`: the lobby stays as it was being set up (back from a side screen). */
    (tab: Tab = "play", keepTable = false) => {
      setScreen({ name: "home", tab });
      if (!keepTable) setLobby({ fresh: false, training: false });
      // The table saves on every move; storage reads wait for queued writes.
      setTimeout(() => void reload(), 0);
    },
    [reload]
  );

  const finishOnboarding = (rules: Rules) => {
    void saveHouseRules(kv, rules);
    void saveOnboardingDone(kv);
    // The first new game starts in the mode chosen here (a set's usual mode).
    const choices = { ...stored!.choices, mode: rules.mode };
    void saveChoices(kv, choices);
    setStored((s) => (s ? { ...s, rules, choices, onboarded: true } : s));
  };

  const back = useCallback((): boolean => {
    if (stored && !stored.onboarded) return false;
    switch (screen.name) {
      case "houseRules":
      case "history":
      case "looks":
        home(screen.from, true);
        return true;
      case "replay":
        setScreen({ name: "history", from: screen.from });
        return true;
      case "lan":
        return false; // the Wi‑Fi screens go back step by step
      case "tutorial":
      case "game":
        home();
        return true;
      case "rules":
        if (screen.backToGame)
          // The table saved the game on leaving; storage reads wait for queued writes.
          void loadSavedGame(kv).then((s) => (isResumable(s) ? setScreen({ name: "game", source: { saved: localizeSaved(s, str) }, key: Date.now() }) : home()));
        else home();
        return true;
      default:
        if (screen.tab === "play") {
          // The unfinished game again; then the app is left.
          if (!lobby.fresh || !stored?.saved) return false;
          setLobby({ fresh: false, training: false });
          return true;
        }
        setScreen({ name: "home", tab: "play" });
        return true;
    }
  }, [screen, home, stored, kv, str, lobby]);

  // Android back: screens go back to where they came from, other tabs go to
  // "Graj", the lobby leaves the app. Open bottom sheets handle back first.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [back]);

  if (!ready || !stored) return <View style={{ flex: 1, backgroundColor: P.wall }} />;

  const tablePace = pace ?? PACES[stored.settings.pace];
  const gameOpts: UseGameOptions = { kv, pace: tablePace, decide, sleep };

  const changeChoices = (choices: NewGameChoices) => {
    void saveChoices(kv, choices);
    setStored((s) => (s ? { ...s, choices } : s));
  };

  /** The lobby with a table to set up (over an unfinished game too), for these rivals. */
  const newTable = (bots?: PersonaId[]) => {
    if (bots) changeChoices({ ...stored.choices, bots });
    home();
    setLobby({ fresh: true, training: false });
  };

  const start = async (choices: NewGameChoices, house: Rules, training: boolean) => {
    const rules: Rules = { ...house, mode: choices.mode, target: choices.length === "single" ? 1 : choices.length };
    // A table of 7–8: Oczko Pro, or today's free one (a rewarded ad adds one).
    // Spent only when the game really starts (not when the confirm is cancelled).
    const big = choices.bots.length + 1 > FREE_SEATS && !premium.pro;
    if (big && premium.bigTablesLeft <= 0) {
      setLimit("bigTable");
      return;
    }
    const go = () => {
      if (big && !premium.spend("bigTable")) {
        setLimit("bigTable");
        return;
      }
      void saveChoices(kv, choices);
      void clearSavedGame(kv);
      const mode = training ? "training" : choices.length === "single" ? "single" : "match";
      const setup = makeSetup(rules, choices.bots, mode, freshSeed(), str);
      setStored((s) => (s ? { ...s, choices, saved: null } : s));
      setScreen({ name: "game", source: { setup }, key: Date.now() });
    };
    // What is saved right now (the lobby's copy may be from before the last game).
    if (starting.current) return;
    starting.current = true;
    try {
      const replace = {
        title: str.app.replaceSaved.title,
        message: str.app.replaceSaved.message,
        confirmText: str.app.replaceSaved.confirm,
        destructive: true,
      };
      if (!isResumable(await loadSavedGame(kv)) || (await confirm(replace))) go();
    } finally {
      starting.current = false;
    }
  };

  if (!stored.onboarded && screen.name !== "tutorial")
    return (
      <Welcome
        initial={stored.rules}
        onDone={(r) => {
          finishOnboarding(r);
          setScreen({ name: "home", tab: "play" });
        }}
        onTutorial={(r) => {
          finishOnboarding(r);
          setScreen({ name: "tutorial", key: Date.now() });
        }}
      />
    );

  // A daily limit's sheet shows over whatever screen is open.
  const withLimit = (el: React.ReactElement) => (
    <>
      <View style={{ flex: 1 }} {...covered(limit !== null)}>
        {el}
      </View>
      {limit && <Limit kind={limit} onClose={() => setLimit(null)} />}
    </>
  );

  switch (screen.name) {
    case "lan":
      return withLimit(
        <LanScreen key={screen.key} kv={kv} rules={stored.rules} pace={tablePace} pro={premium.pro} looks={looks.effective} banter={stored.settings.banter} onExit={() => home()} deps={lanDeps} />
      );
    case "looks":
      return withLimit(<LooksScreen onBack={back} />);
    case "history":
      return withLimit(
        <HistoryScreen
          records={history.map((r) => ({ ...r, setup: localizeSetup(r.setup, str) }))}
          limit={premium.pro ? MAX_HISTORY : FREE_HISTORY}
          canExport={premium.pro}
          onExportLocked={() => premium.showPaywall("export")}
          onMore={() => premium.showPaywall("history")}
          onBack={back}
          onOpen={(record) => setScreen({ name: "replay", record, from: screen.from })}
        />
      );
    case "replay":
      return withLimit(
        <ReplayScreen
          record={screen.record}
          onBack={back}
          evaluate={evaluateForAnalysis}
          analysesLeft={premium.analysesLeft}
          spendAnalysis={() => void premium.spend("analysis")}
          onAnalyseLocked={() => setLimit("analysis")}
          onAnalysed={(rec) => {
            void updateRecord(kv, rec).then((h) => h && setHistory(h));
          }}
        />
      );
    case "tutorial":
      return withLimit(
        <TutorialScreen
          key={screen.key}
          kv={kv}
          pace={tablePace}
          sleep={sleep}
          onPlay={() => newTable()}
          onExit={() => home()}
        />
      );
    case "houseRules":
      return withLimit(
        <HouseRulesScreen
          initial={stored.rules}
          onBack={back}
          onSave={(rules) => {
            void saveHouseRules(kv, rules);
            // The next new game opens in the mode chosen here.
            const choices = { ...stored.choices, mode: rules.mode };
            void saveChoices(kv, choices);
            setStored((s) => (s ? { ...s, rules, choices } : s));
            home(screen.from, true);
          }}
        />
      );
    case "rules":
      return withLimit(<RulesScreen rules={screen.rules ?? stored.rules} onBack={back} onTutorial={() => setScreen({ name: "tutorial", key: Date.now() })} />);
    case "game":
      return withLimit(
        <GameScreen
          key={screen.key}
          source={screen.source}
          opts={gameOpts}
          trainer={stored.settings.trainer}
          banter={stored.settings.banter}
          onExit={() => home()}
          onRules={(rules) => setScreen({ name: "rules", backToGame: true, rules })}
        />
      );
    default:
      break;
  }

  const tab = screen.tab;
  const changeSettings = (s: Settings) => {
    applySettings(s);
    onLang(resolveLang(s.lang, deviceLocales()));
    void saveSettings(kv, s);
    setStored((old) => (old ? { ...old, settings: s } : old));
  };
  return (
    <View style={{ flex: 1, backgroundColor: P.bg }}>
      <View style={{ flex: 1 }} {...covered(settingsOpen || limit !== null)}>
        {tab === "profile" ? (
          <ProfileScreen
            pro={premium.pro}
            onPro={() => premium.showPaywall("stats")}
            stats={stored.stats}
            onPlay={(persona) => newTable([persona as PersonaId])}
            onHistory={() => {
              void loadHistory(kv).then(setHistory);
              setScreen({ name: "history", from: tab });
            }}
            onReset={() => {
              const fresh = emptyStats();
              void saveStats(kv, fresh);
              setStored((old) => (old ? { ...old, stats: fresh } : old));
            }}
          />
        ) : tab === "rules" ? (
          <RulesScreen rules={stored.rules} onTutorial={() => setScreen({ name: "tutorial", key: Date.now() })} />
        ) : (
          <LobbyScreen
            // A game left or finished: the table as it is now.
            key={stored.saved ? "saved" : "empty"}
            choices={stored.choices}
            rules={stored.rules}
            training={lobby.training}
            resume={stored.saved && !lobby.fresh ? resumeInfo(stored.saved, str) : null}
            pro={premium.pro}
            say={stored.settings.banter}
            greet={!played}
            onChoices={changeChoices}
            onTraining={(training) => setLobby((x) => ({ ...x, training }))}
            onDeal={() => void start(stored.choices, stored.rules, lobby.training)}
            onResume={() => stored.saved && setScreen({ name: "game", source: { saved: localizeSaved(stored.saved, str) }, key: Date.now() })}
            onFresh={() => setLobby({ fresh: true, training: false })}
            onFriends={() => setScreen({ name: "lan", key: Date.now() })}
            onHouseRules={() => setScreen({ name: "houseRules", from: "play" })}
            onHistory={() => {
              void loadHistory(kv).then(setHistory);
              setScreen({ name: "history", from: tab });
            }}
            onSettings={() => setSettingsOpen(true)}
          />
        )}
      </View>
      <View {...covered(settingsOpen || limit !== null)}>
        <TabBar tab={tab} onChange={(t) => setScreen({ name: "home", tab: t })} />
      </View>
      {settingsOpen && (
        <SettingsSheet
          settings={stored.settings ?? DEFAULT_SETTINGS}
          rules={stored.rules ?? DEFAULT_RULES}
          onChange={changeSettings}
          onHouseRules={() => {
            setSettingsOpen(false);
            setScreen({ name: "houseRules", from: tab });
          }}
          onResetTips={() => {
            void resetHints(kv);
            setSettingsOpen(false);
          }}
          onClose={() => setSettingsOpen(false)}
          extra={
            <SettingsExtra
              hintsLeft={premium.hintsLeft}
              onLooks={() => {
                setSettingsOpen(false);
                setScreen({ name: "looks", from: tab });
              }}
              onMoreHints={() => {
                setSettingsOpen(false);
                setLimit("hints");
              }}
            />
          }
        />
      )}
      {limit && <Limit kind={limit} onClose={() => setLimit(null)} />}
    </View>
  );
}

type LimitKind = "analysis" | "bigTable" | "hints";
/** What each daily limit's ad gives (the texts: `str.app.limits`). */
const LIMIT_REWARDS: Record<LimitKind, Reward> = {
  analysis: { kind: "analysis" },
  bigTable: { kind: "bigTable" },
  hints: { kind: "hints" },
};

/** A daily limit reached: a rewarded ad (only on request) or Oczko Pro. */
function Limit({ kind, onClose }: { kind: LimitKind; onClose: () => void }) {
  const l = useStrings().app.limits[kind];
  return <LimitSheet title={l.title} text={l.text} reason={kind} proLabel={l.proLabel} ad={{ label: l.adLabel, reward: LIMIT_REWARDS[kind] }} onClose={onClose} />;
}

/** Settings rows of Oczko Pro, looks, ads' privacy and codes. */
function SettingsExtra({ hintsLeft, onLooks, onMoreHints }: { hintsLeft: number; onLooks: () => void; onMoreHints: () => void }) {
  const premium = usePremium();
  const str = useStrings();
  const t = str.app.extra;
  // What came of a tap that opened nothing (shown instead of the row's note).
  const [note, setNote] = useState<{ row: "pro" | "ads"; text: string } | null>(null);
  const noteOf = (r: "pro" | "ads") => (note?.row === r ? note.text : null);
  const manage = async () => {
    setNote(null);
    const r = await premium.manage().catch(() => "failed" as const);
    if (r !== "opened") setNote({ row: "pro", text: r === "none" ? t.proNoSub : str.premium.redeem.openFailed });
  };
  const adsPrivacy = async () => {
    setNote(null);
    const r = await premium.privacyOptions().catch(() => "failed" as const);
    if (r !== "shown") setNote({ row: "ads", text: r === "notRequired" ? t.adsPrivacyNone : t.adsPrivacyFailed });
  };
  const row = (label: string, sub: string, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={sub}
      style={{ minHeight: 56, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: P.line }}
    >
      <Text style={{ color: P.text, fontFamily: DISPLAY, fontSize: 17 }}>{label}</Text>
      <Text style={{ color: P.muted, fontSize: 13, marginTop: 1 }} accessibilityLiveRegion={note?.text === sub ? "polite" : "none"}>
        {sub}
      </Text>
    </Pressable>
  );
  return (
    <>
      {row(t.looks, t.looksSub, onLooks)}
      {!premium.pro && Number.isFinite(hintsLeft) && row(t.hints, t.hintsSub(hintsLeft), onMoreHints)}
      {premium.pro ? row(t.pro, noteOf("pro") ?? t.proActive, () => void manage()) : row(t.pro, t.proSub, () => premium.showPaywall("profile"))}
      {premium.codeFlow !== "none" && row(t.code, t.codeSub, () => premium.showRedeem())}
      {premium.adsAvailable && row(t.adsPrivacy, noteOf("ads") ?? t.adsPrivacySub, () => void adsPrivacy())}
    </>
  );
}
