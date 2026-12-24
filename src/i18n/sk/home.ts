// Slovak: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — poľská hra 21 (Oko berie)",
  settings: "Nastavenia",
  friends: "S priateľmi",
  friendsA11y: "S priateľmi cez Wi‑Fi",
  training: "Tréning",
  houseRules: "Tvoje domáce pravidlá",
  change: "Zmeniť",
  history: "História",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Dnes hráme",
  deal: "Rozdať karty",
  seats: {
    who: "Kto si sadne?",
    add: "Pristaviť stoličku",
    remove: "Odsunúť stoličku",
  },
  resume: {
    title: "Rozohraná partia",
    button: "Hráme ďalej",
    /** Leaves it lying and sets up another one. */
    fresh: "Od začiatku",
    scores: (list: { name: string; score: number }[]) => `Body: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Stôl",
    profile: "Profil",
    rules: "Pravidlá",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Nastavenia",
    sound: "Zvuk",
    haptics: "Vibrácie",
    trainer: "Tréner pri stole",
    trainerSub: "Šanca prekročiť 21 a šance na výhru pri tvojom ťahu",
    banter: "Hlášky súperov",
    banterSub: "Krátke komentáre v bublinách pri stole",
    pace: "Tempo súperov",
    slow: "Pomalé",
    normal: "Normálne",
    fast: "Rýchle",
    houseRules: "Tvoje domáce pravidlá",
    resetTips: "Znova zobraziť rady",
    resetTipsSub: "Krátke rady pri prvých situáciách v hre",
    language: "Jazyk",
    /** "Automaticky (Slovenčina)": the phone's language. */
    languageAuto: (current: string) => `Automaticky (${current})`,
  },
};
