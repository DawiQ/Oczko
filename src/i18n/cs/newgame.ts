// Czech: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "S radami trenéra",
  modeA11y: "Režim hry",
  tooMany: (limit: number) => `Na tento balíček je příliš mnoho soupeřů — nejvýš ${limit}.`,
  length: "Do kolika bodů",
  lengthA11y: "Délka partie",

  houseRules: {
    title: "Tvoje domácí pravidla",
    reset: "Obnovit výchozí",
    save: "Uložit",
  },
};
