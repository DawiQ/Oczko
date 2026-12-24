// Ukrainian: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "З підказками тренера",
  modeA11y: "Режим гри",
  /** "Ти + 3 · макс. 5" */
  tooMany: (limit: number) => `Забагато суперників для цієї колоди — щонайбільше ${limit}.`,
  length: "До скількох балів",
  lengthA11y: "Тривалість партії",

  houseRules: {
    title: "Твої домашні правила",
    reset: "Відновити типові",
    save: "Зберегти",
  },
};
