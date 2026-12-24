// Looks: card decks, tablecloths ("felt" in the ids) and card backs. The classic set is free; the
// rest is Oczko Pro (or a 24 h trial for a rewarded ad). Home tables only:
// cloth and wood, no lettering. Names and notes: the dictionary, by id.
import { pl, type Strings } from "../i18n/pl";
import type { ClothPattern } from "../ui/art";
import type { BackPattern } from "../ui/cardArt";

export type LookKind = "deck" | "felt" | "back";

export interface DeckLook {
  id: string;
  kind: "deck";
  face: string;
  line: string;
  /** Ink per suit: hearts, diamonds, clubs, spades. */
  ink: [string, string, string, string];
  /** Sans-serif indices (easier to read) instead of the display font. */
  sans?: boolean;
  /** Index size factor. */
  scale?: number;
}

export interface FeltLook {
  id: string;
  kind: "felt";
  /** The cloth and its embroidered hem. */
  cloth: ClothPattern;
  /** Its colour (while the drawing loads). */
  color: string;
}

export interface BackLook {
  id: string;
  kind: "back";
  color: string;
  /** The printed pattern (little eyes, cross-stitch stars, a checked tablecloth). */
  pattern: BackPattern;
  /** The paper's edge. */
  frame: string;
}

export type Look = DeckLook | FeltLook | BackLook;

const RED = "#C2392B";
const BLACK = "#1E1A18";
const PAPER = "#FCF6E9";
const EDGE = "#D9CBB0";

export const DECKS: DeckLook[] = [
  { id: "deck.classic", kind: "deck", face: PAPER, line: EDGE, ink: [RED, RED, BLACK, BLACK] },
  { id: "deck.four", kind: "deck", face: PAPER, line: EDGE, ink: [RED, "#2460A7", "#24704A", BLACK] },
  { id: "deck.large", kind: "deck", face: "#FFFFFF", line: "#D9DDE2", ink: [RED, RED, BLACK, BLACK], sans: true, scale: 1.18 },
  { id: "deck.gold", kind: "deck", face: "#F3E4C1", line: "#C08A2A", ink: ["#9E2F26", "#9E2F26", "#3A2A14", "#3A2A14"] },
  { id: "deck.night", kind: "deck", face: "#2E2722", line: "#9A8468", ink: ["#F0806F", "#F0806F", "#F3E7D3", "#F3E7D3"] },
];

export const FELTS: FeltLook[] = [
  { id: "felt.green", kind: "felt", cloth: "weave", color: "#24503F" },
  { id: "felt.burgundy", kind: "felt", cloth: "check", color: "#6B202B" },
  { id: "felt.navy", kind: "felt", cloth: "dots", color: "#20385C" },
  { id: "felt.walnut", kind: "felt", cloth: "linen", color: "#755838" },
  { id: "felt.graphite", kind: "felt", cloth: "flowers", color: "#282220" },
];

export const BACKS: BackLook[] = [
  { id: "back.classic", kind: "back", color: "#28507C", pattern: "eyes", frame: PAPER },
  { id: "back.copper", kind: "back", color: "#A9562C", pattern: "check", frame: PAPER },
  { id: "back.green", kind: "back", color: "#2F6B4C", pattern: "stars", frame: PAPER },
  { id: "back.black", kind: "back", color: BLACK, pattern: "eyes", frame: "#E0A136" },
  { id: "back.gold", kind: "back", color: "#A8761F", pattern: "stars", frame: PAPER },
];

export const FREE_LOOKS: ReadonlySet<string> = new Set(["deck.classic", "felt.green", "back.classic"]);
export const isFreeLook = (id: string) => FREE_LOOKS.has(id);

const ALL: Look[] = [...DECKS, ...FELTS, ...BACKS];
export const lookById = (id: string): Look | undefined => ALL.find((l) => l.id === id);

/** A look's name and note ("dwa kolory"; may be empty). */
export const lookText = (id: string, s: Strings = pl): { name: string; note: string } => s.premium.looks.items[id] ?? { name: id, note: "" };

/** The looks in use (one per kind). */
export interface LookChoice {
  deck: string;
  felt: string;
  back: string;
}

export const CLASSIC: LookChoice = { deck: "deck.classic", felt: "felt.green", back: "back.classic" };

/** Only known ids of the right kind (anything else: the classic one). */
export function cleanChoice(x: unknown): LookChoice {
  const o = (typeof x === "object" && x !== null ? x : {}) as Partial<Record<keyof LookChoice, unknown>>;
  const pick = (kind: LookKind, v: unknown, fallback: string) =>
    typeof v === "string" && lookById(v)?.kind === kind ? v : fallback;
  return {
    deck: pick("deck", o.deck, CLASSIC.deck),
    felt: pick("felt", o.felt, CLASSIC.felt),
    back: pick("back", o.back, CLASSIC.back),
  };
}

/** What may actually be shown: a locked look (trial over, Pro ended) falls back
 *  to the classic one. */
export function effectiveChoice(c: LookChoice, unlocked: (id: string) => boolean): LookChoice {
  return {
    deck: unlocked(c.deck) ? c.deck : CLASSIC.deck,
    felt: unlocked(c.felt) ? c.felt : CLASSIC.felt,
    back: unlocked(c.back) ? c.back : CLASSIC.back,
  };
}
