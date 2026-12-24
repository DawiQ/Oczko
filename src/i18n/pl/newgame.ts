// Polish: a new game's mode and length (chosen at the lobby's table) and the
// house rules' screen.
export const newgame = {
  trainingSub: "Z podpowiedziami trenera",
  modeA11y: "Tryb gry",
  tooMany: (limit: number) => `Za dużo rywali dla tej talii — najwyżej ${limit}.`,
  length: "Do ilu punktów",
  lengthA11y: "Długość partii",

  houseRules: {
    title: "Jak grasz u siebie",
    reset: "Przywróć domyślne",
    save: "Zapisz",
  },
};
