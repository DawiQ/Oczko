// Bosnian-Croatian-Serbian: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "Sa savjetima trenera",
  modeA11y: "Način igre",
  tooMany: (limit: number) => `Previše protivnika za ovaj špil — najviše ${limit}.`,
  length: "Do koliko bodova",
  lengthA11y: "Trajanje partije",

  houseRules: {
    title: "Tvoja kućna pravila",
    reset: "Vrati početna pravila",
    save: "Sačuvaj",
  },
};
