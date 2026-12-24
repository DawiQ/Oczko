// English: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — the Polish game of 21",
  settings: "Settings",
  friends: "With friends",
  friendsA11y: "With friends over Wi‑Fi",
  training: "Practice",
  houseRules: "Your house rules",
  change: "Change",
  history: "History",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Today we play",
  deal: "Deal the cards",
  seats: {
    who: "Who sits here?",
    add: "Add a chair",
    remove: "Take the chair away",
  },
  resume: {
    title: "Unfinished match",
    button: "Play on",
    /** Leaves it lying and sets up another one. */
    fresh: "Start over",
    scores: (list: { name: string; score: number }[]) => `Points: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Table",
    profile: "Profile",
    rules: "Rules",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Settings",
    sound: "Sound",
    haptics: "Vibration",
    trainer: "Coach at the table",
    trainerSub: "Chance to bust and chances to win during your move",
    banter: "Opponents' remarks",
    banterSub: "Short comments in bubbles at the table",
    pace: "Opponents' pace",
    slow: "Slow",
    normal: "Normal",
    fast: "Fast",
    houseRules: "Your house rules",
    resetTips: "Show tips again",
    resetTipsSub: "Hints the first time something comes up",
    language: "Language",
    /** "Automatic (English)": the phone's language. */
    languageAuto: (current: string) => `Automatic (${current})`,
  },
};
