// Hungarian: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — a lengyel huszonegy",
  settings: "Beállítások",
  friends: "Barátokkal",
  friendsA11y: "Barátokkal, Wi‑Fi-n",
  training: "Gyakorlás",
  houseRules: "Házi szabályaid",
  change: "Módosítás",
  history: "Előzmények",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Ma ezt játsszuk",
  deal: "Osztás",
  seats: {
    who: "Ki ül ide?",
    add: "Még egy szék",
    remove: "Szék elvétele",
  },
  resume: {
    title: "Félbehagyott parti",
    button: "Folytatjuk",
    /** Leaves it lying and sets up another one. */
    fresh: "Elölről",
    scores: (list: { name: string; score: number }[]) => `Pontok: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Asztal",
    profile: "Profil",
    rules: "Szabályok",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Beállítások",
    sound: "Hang",
    haptics: "Rezgés",
    trainer: "Edző az asztalnál",
    trainerSub: "A túllépés esélye és a nyerési esélyek a lépésednél",
    banter: "Az ellenfelek beszólásai",
    banterSub: "Rövid megjegyzések buborékokban az asztalnál",
    pace: "Ellenfelek tempója",
    slow: "Lassú",
    normal: "Normál",
    fast: "Gyors",
    houseRules: "Házi szabályaid",
    resetTips: "Útmutatók újbóli megjelenítése",
    resetTipsSub: "Útmutatás, amikor valami először történik",
    language: "Nyelv",
    /** "Automatikus (Magyar)": the phone's language. */
    languageAuto: (current: string) => `Automatikus (${current})`,
  },
};
