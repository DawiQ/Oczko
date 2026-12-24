// German: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "Mit Tipps vom Trainer",
  modeA11y: "Spielmodus",
  tooMany: (limit: number) => `Zu viele Gegner für diesen Stapel — höchstens ${limit}.`,
  length: "Spielen bis",
  lengthA11y: "Länge der Partie",

  houseRules: {
    title: "Deine Hausregeln",
    reset: "Zurücksetzen",
    save: "Speichern",
  },
};
