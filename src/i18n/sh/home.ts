// Bosnian-Croatian-Serbian: texts of the "home" area (the lobby, the tab bar,
// the settings).
import type { Tab } from "../../home/TabBar";
import type { pl } from "../pl";

export const home: typeof pl.home = {
  logoA11y: "Oczko — poljska igra 21, ajnc",
  settings: "Opcije",
  friends: "S prijateljima",
  friendsA11y: "S prijateljima preko Wi‑Fi mreže",
  training: "Trening",
  houseRules: "Tvoja kućna pravila",
  change: "Promijeni",
  history: "Odigrane partije",
  /** A row for screen readers: a name and what a tap does */
  rowA11y: (title: string, subtitle: string) => `${title}. ${subtitle}`,
  /** The page of the notebook on the table: what is played. */
  today: "Danas igramo",
  deal: "Podijeli karte",
  seats: {
    who: "Ko sjeda?",
    add: "Dodaj stolicu",
    remove: "Skloni stolicu",
  },
  resume: {
    title: "Nedovršena partija",
    button: "Igramo dalje",
    /** Leaves it lying and sets up another one. */
    fresh: "Ispočetka",
    scores: (list: { name: string; score: number }[]) => `Bodovi: ${list.map((x) => `${x.name} ${x.score}`).join(", ")}`,
  },
  tabs: {
    play: "Stol",
    profile: "Profil",
    rules: "Pravila",
  } as Record<Tab, string>,
  settingsSheet: {
    title: "Opcije",
    sound: "Zvuk",
    haptics: "Vibracija",
    trainer: "Trener za stolom",
    trainerSub: "Rizik trope i šanse za pobjedu dok si na potezu",
    banter: "Dobacivanja protivnika",
    banterSub: "Kratki komentari u oblačićima za stolom",
    pace: "Tempo protivnika",
    slow: "Sporo",
    normal: "Normalno",
    fast: "Brzo",
    houseRules: "Tvoja kućna pravila",
    resetTips: "Opet prikaži savjete",
    resetTipsSub: "Savjeti kad se nešto dogodi prvi put",
    language: "Jezik",
    /** "Automatski (Bosanski · Hrvatski · Srpski)": the phone's language. */
    languageAuto: (current: string) => `Automatski (${current})`,
  },
};
