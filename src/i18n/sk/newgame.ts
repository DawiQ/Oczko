// Slovak: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "S radami trénera",
  modeA11y: "Režim hry",
  tooMany: (limit: number) => `Priveľa súperov pre tento balíček — najviac ${limit}.`,
  length: "Do koľkých bodov",
  lengthA11y: "Dĺžka partie",

  houseRules: {
    title: "Tvoje domáce pravidlá",
    reset: "Obnoviť predvolené",
    save: "Uložiť",
  },
};
