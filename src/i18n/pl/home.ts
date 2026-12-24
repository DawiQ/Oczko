// Polish: texts of the "home" area (the lobby, the tab bar, the settings).
import type { Tab } from "../../home/TabBar";

export const home = {
  logoA11y: "Oczko — gra w karty do 21",
  settings: "Ustawienia",
  friends: "Ze znajomymi",
  friendsA11y: "Ze znajomymi przez Wi‑Fi",
  training: "Trening",
  houseRules: "Jak grasz u siebie",
  change: "Zmień",
  history: "Historia",
  /** A row for screen readers: "Ola. Średnia" */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Dziś gramy",
  deal: "Rozdaj karty",
  seats: {
    who: "Kto siada?",
    add: "Dostaw krzesło",
    remove: "Odsuń krzesło",
  },
  resume: {
    title: "Niedokończona partia",
    button: "Gramy dalej",
    /** Leaves it lying and sets up another one. */
    fresh: "Od nowa",
    scores: (list: { name: string; score: number }[]) => `Punkty: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Stół",
    profile: "Profil",
    rules: "Zasady",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Ustawienia",
    sound: "Dźwięk",
    haptics: "Wibracje",
    trainer: "Trener przy stole",
    trainerSub: "Szansa na furę i szanse wygranej podczas ruchu",
    banter: "Odzywki rywali",
    banterSub: "Krótkie komentarze w dymkach przy stole",
    pace: "Tempo rywali",
    slow: "Wolne",
    normal: "Normalne",
    fast: "Szybkie",
    houseRules: "Jak grasz u siebie",
    resetTips: "Pokaż wskazówki od nowa",
    resetTipsSub: "Podpowiedzi przy pierwszych sytuacjach",
    language: "Język",
    /** "Automatycznie (Polski)": the phone's language. */
    languageAuto: (current: string) => `Automatycznie (${current})`,
  },
};
