// German: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — das polnische 17 und 4",
  settings: "Einstellungen",
  friends: "Mit Freunden",
  friendsA11y: "Mit Freunden über WLAN",
  training: "Training",
  houseRules: "Deine Hausregeln",
  change: "Ändern",
  history: "Verlauf",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Heute spielen wir",
  deal: "Karten austeilen",
  seats: {
    who: "Wer setzt sich?",
    add: "Stuhl dazustellen",
    remove: "Stuhl wegstellen",
  },
  resume: {
    title: "Angefangene Partie",
    button: "Weiterspielen",
    /** Leaves it lying and sets up another one. */
    fresh: "Von vorn",
    scores: (list: { name: string; score: number }[]) => `Punkte: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Tisch",
    profile: "Profil",
    rules: "Regeln",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Einstellungen",
    sound: "Ton",
    haptics: "Vibration",
    trainer: "Trainer am Tisch",
    trainerSub: "Risiko, sich zu überkaufen, und Gewinnchancen bei deinem Zug",
    banter: "Sprüche der Gegner",
    banterSub: "Kurze Kommentare in Sprechblasen am Tisch",
    pace: "Tempo der Gegner",
    slow: "Langsam",
    normal: "Normal",
    fast: "Schnell",
    houseRules: "Deine Hausregeln",
    resetTips: "Tipps erneut zeigen",
    resetTipsSub: "Hinweise, wenn etwas zum ersten Mal passiert",
    language: "Sprache",
    /** "Automatisch (Deutsch)": the phone's language. */
    languageAuto: (current: string) => `Automatisch (${current})`,
  },
};
