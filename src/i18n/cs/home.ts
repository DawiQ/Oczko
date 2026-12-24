// Czech: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — polská hra 21 (Oko bere)",
  settings: "Nastavení",
  friends: "S přáteli",
  friendsA11y: "S přáteli přes Wi‑Fi",
  training: "Trénink",
  houseRules: "Tvoje domácí pravidla",
  change: "Změnit",
  history: "Historie",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Dnes hrajeme",
  deal: "Rozdat karty",
  seats: {
    who: "Kdo si sedne?",
    add: "Přistavit židli",
    remove: "Odsunout židli",
  },
  resume: {
    title: "Rozehraná partie",
    button: "Hrajeme dál",
    /** Leaves it lying and sets up another one. */
    fresh: "Od začátku",
    scores: (list: { name: string; score: number }[]) => `Body: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Stůl",
    profile: "Profil",
    rules: "Pravidla",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Nastavení",
    sound: "Zvuk",
    haptics: "Vibrace",
    trainer: "Trenér u stolu",
    trainerSub: "Riziko přetažení a šance na výhru při tvém tahu",
    banter: "Hlášky soupeřů",
    banterSub: "Krátké komentáře v bublinách u stolu",
    pace: "Tempo soupeřů",
    slow: "Pomalé",
    normal: "Normální",
    fast: "Rychlé",
    houseRules: "Tvoje domácí pravidla",
    resetTips: "Znovu ukázat nápovědy",
    resetTipsSub: "Rady při prvních situacích",
    language: "Jazyk",
    /** "Automaticky (Čeština)": the phone's language. */
    languageAuto: (current: string) => `Automaticky (${current})`,
  },
};
