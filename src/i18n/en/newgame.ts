// English: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
import type { pl } from "../pl";

export const newgame: typeof pl.newgame = {
  trainingSub: "With coach hints",
  modeA11y: "Game mode",
  tooMany: (limit: number) => `Too many opponents for this deck — ${limit} at most.`,
  length: "Play to",
  lengthA11y: "Match length",

  houseRules: {
    title: "Your house rules",
    reset: "Restore defaults",
    save: "Save",
  },
};
