// Hungarian: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "Edzői tanácsokkal",
  modeA11y: "Játékmód",
  tooMany: (limit: number) => `Túl sok ellenfél ehhez a paklihoz — legfeljebb ${limit}.`,
  length: "Hány pontig",
  lengthA11y: "A parti hossza",

  houseRules: {
    title: "Házi szabályaid",
    reset: "Alapértelmezés",
    save: "Mentés",
  },
};
