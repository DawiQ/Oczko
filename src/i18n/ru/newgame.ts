// Russian: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "С подсказками тренера",
  modeA11y: "Режим игры",
  /** "Ты + 3 · макс. 5" */
  tooMany: (limit: number) => `Слишком много соперников для этой колоды — не больше ${limit}.`,
  length: "До скольких баллов",
  lengthA11y: "Длина партии",

  houseRules: {
    title: "Твои домашние правила",
    reset: "Сбросить настройки",
    save: "Сохранить",
  },
};
