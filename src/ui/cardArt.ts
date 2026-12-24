// The cards' drawings (rendered by tools/render-cards.js), each in two sizes:
// for big cards (my hand, "Perskie oczko!") and for the small ones, so that no
// phone shrinks a drawing much. The suits and `leavesTint` are white shapes,
// tinted with the deck's ink.
export interface CardArt {
  /** Court panels by rank (11 jack, 12 queen, 13 king) and suit. */
  court: Record<number, number[]>;
  /** The ace: leaves at both ends (their own colours; the suit's colour). */
  leaves: number;
  leavesTint: number;
  /** The ace's eye by suit, and winking. */
  eye: number[];
  eyeShut: number;
}

const blue = require("../../assets/cards/eye-blue.png");
const green = require("../../assets/cards/eye-green.png");
const blueSm = require("../../assets/cards/eye-blue-sm.png");
const greenSm = require("../../assets/cards/eye-green-sm.png");

export const ART_BIG: CardArt = {
  court: {
    11: [require("../../assets/cards/jack-0.png"), require("../../assets/cards/jack-1.png"), require("../../assets/cards/jack-2.png"), require("../../assets/cards/jack-3.png")],
    12: [require("../../assets/cards/queen-0.png"), require("../../assets/cards/queen-1.png"), require("../../assets/cards/queen-2.png"), require("../../assets/cards/queen-3.png")],
    13: [require("../../assets/cards/king-0.png"), require("../../assets/cards/king-1.png"), require("../../assets/cards/king-2.png"), require("../../assets/cards/king-3.png")],
  },
  leaves: require("../../assets/cards/ace-leaves.png"),
  leavesTint: require("../../assets/cards/ace-leaves-tint.png"),
  eye: [blue, blue, green, green],
  eyeShut: require("../../assets/cards/eye-shut.png"),
};

export const ART_SMALL: CardArt = {
  court: {
    11: [require("../../assets/cards/jack-0-sm.png"), require("../../assets/cards/jack-1-sm.png"), require("../../assets/cards/jack-2-sm.png"), require("../../assets/cards/jack-3-sm.png")],
    12: [require("../../assets/cards/queen-0-sm.png"), require("../../assets/cards/queen-1-sm.png"), require("../../assets/cards/queen-2-sm.png"), require("../../assets/cards/queen-3-sm.png")],
    13: [require("../../assets/cards/king-0-sm.png"), require("../../assets/cards/king-1-sm.png"), require("../../assets/cards/king-2-sm.png"), require("../../assets/cards/king-3-sm.png")],
  },
  leaves: require("../../assets/cards/ace-leaves-sm.png"),
  leavesTint: require("../../assets/cards/ace-leaves-tint-sm.png"),
  eye: [blueSm, blueSm, greenSm, greenSm],
  eyeShut: require("../../assets/cards/eye-shut-sm.png"),
};

/** The suits: big (an ace's middle) and small (pips, corners). */
export const SUITS_BIG = [require("../../assets/cards/suit-0.png"), require("../../assets/cards/suit-1.png"), require("../../assets/cards/suit-2.png"), require("../../assets/cards/suit-3.png")];
export const SUITS = [require("../../assets/cards/suit-0-sm.png"), require("../../assets/cards/suit-1-sm.png"), require("../../assets/cards/suit-2-sm.png"), require("../../assets/cards/suit-3-sm.png")];

/** The backs' patterns (over the back's colour); `small`: a coarser one for tiny cards. */
export type BackPattern = "eyes" | "stars" | "check";
export const BACK_ART: Record<BackPattern, { full: number; small: number }> = {
  eyes: { full: require("../../assets/cards/back-eyes.png"), small: require("../../assets/cards/back-eyes-sm.png") },
  stars: { full: require("../../assets/cards/back-stars.png"), small: require("../../assets/cards/back-stars-sm.png") },
  check: { full: require("../../assets/cards/back-check.png"), small: require("../../assets/cards/back-check-sm.png") },
};
