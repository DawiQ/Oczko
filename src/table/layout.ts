// Where everything is at the table: the rivals' heads against the wall, the
// table's edge, their cards on the cloth (from five rivals on in two rows, as
// their heads), the stock, the caption with its panel, my hand, the wooden
// rail. One pure function of the screen; px from the screen's top left corner.
import { CARD_DIM } from "../ui/cards";

export interface SeatPlace {
  /** The head: its middle, size and top. */
  x: number;
  head: number;
  top: number;
  /** The second row: it looks over the shoulders of the first. */
  raised: boolean;
  /** Cards, name and score on the cloth. */
  front: { left: number; width: number; top: number };
}

export interface TableLayout {
  w: number;
  h: number;
  /** The bar over the heads: its top. */
  bar: number;
  /** Where the wall ends and the table begins. */
  edge: number;
  /** Where the wooden rail begins, and the height of its buttons. */
  rail: number;
  button: number;
  /** From the edge. */
  hem: { top: number; height: number };
  /** The seats' fronts without a line for the status (it lies on the cards). */
  compact: boolean;
  seats: SeatPlace[];
  /** In the middle, or (little room) left of the caption. */
  stock: { left: number; top: number };
  /** The caption and one panel under it (the trainer, a tip, the coach). */
  middle: { left: number; right: number; top: number; bottom: number };
  /** Room for the caption or a panel, not both (a full table on a low phone). */
  tight: boolean;
  hand: "xl" | "lg";
}

const BAR = 44;
/** Heights of a seat's front: cards, name with the score; the status. */
export const FRONT = { compact: 64, roomy: 97 };
/** Between my hand's cards and the rail; what a leaning card needs above and below. */
export const HAND_BOTTOM = 12;
const LEAN = 10;
const STOCK = CARD_DIM.md;
/** What the caption and the trainer's panel need. */
const PANEL = 92;

/** A head's size on a middling phone (360 × 800). */
const HEAD: Record<number, number> = { 1: 122, 2: 122, 3: 118, 4: 106, 5: 91, 6: 89, 7: 89 };
const BACK_ROW_FROM = 5;
const RAISE = 0.46;
const BACK_SCALE = 0.94;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function tableLayout(n: number, w: number, h: number, insets: { top: number; bottom: number }): TableLayout {
  // −0.8 (tiny) … 0 (360 × 640) … 1 (360 × 800) … 1.6 (big).
  const f = clamp((h - insets.top - insets.bottom - 592) / 160, -0.8, 1.6);
  const two = n >= BACK_ROW_FROM;
  const head = (HEAD[n] ?? 90) * (0.78 + 0.22 * f);
  const bar = insets.top + (f < 0.5 ? 0 : 4);
  const heads = two ? head * (BACK_SCALE + RAISE) : head;
  const edge = bar + BAR - 4 + heads;

  const button = f < 0.5 ? 54 : 62;
  const rail = h - insets.bottom - 10 - (button + 5) - 12;
  const hem = { top: 5, height: Math.round(28 + 12 * clamp(f, 0, 1)) };

  // Heads side by side; with two rows every other one is behind.
  const margin = two ? Math.max(40, head / 2 + 2) : w / n / 2;
  const col = n > 1 ? (w - 2 * margin) / (n - 1) : w;
  const frontTop = edge + hem.top + hem.height + (f < 0.5 ? 6 : 9);
  const seats = Array.from({ length: n }, (_, i): SeatPlace => {
    const raised = two && i % 2 === 1;
    const x = n > 1 ? margin + i * col : w / 2;
    const size = raised ? head * BACK_SCALE : head;
    const width = Math.min(two ? 2 * col - 6 : col - 6, 2 * Math.min(x, w - x) - 6, 150);
    return { x, head: size, raised, top: edge + 4 - size - (raised ? head * RAISE : 0), front: { left: x - width / 2, width, top: frontTop + (raised ? FRONT.compact + 2 : 0) } };
  });
  const under = frontTop + (two ? 2 * FRONT.compact + 2 : FRONT.roomy);

  // The biggest hand that leaves room for the caption and a panel; then the
  // stock in the middle, if it fits above them.
  const bottomOf = (size: "xl" | "lg") => rail - HAND_BOTTOM - CARD_DIM[size].h - LEAN;
  const hand = bottomOf("xl") - under >= PANEL + 4 ? "xl" : "lg";
  const bottom = bottomOf(hand);
  const centred = bottom - under >= PANEL + STOCK.h + 16;
  const top = under + (centred ? STOCK.h + 14 : 3);
  return {
    w,
    h,
    bar,
    edge,
    rail,
    button,
    hem,
    compact: two,
    seats,
    stock: centred ? { left: (w - STOCK.w) / 2, top: under + 6 } : { left: 14, top: under + 5 },
    middle: { left: centred ? 10 : 14 + STOCK.w + 10, right: 10, top, bottom },
    tight: bottom - top < PANEL - 8,
    hand,
  };
}

/** My hand of `n` cards: smaller ones when the big ones would hide their numbers. */
export const handSize = (l: TableLayout, n: number): "xl" | "lg" => (n <= 7 ? l.hand : "lg");

export interface BubbleSpot {
  /** Where it may spread. */
  left: number;
  width: number;
  /** Its bottom edge. */
  bottom: number;
  /** The tail: px from `left`, and how far down it reaches. */
  tail: number;
  reach: number;
}

/** Where rival `i` speaks: over the heads, the tail pointing at its own. */
export function bubbleSpot(i: number, l: TableLayout): BubbleSpot {
  const seat = l.seats[i];
  const width = Math.min(210, l.w - 16);
  const left = clamp(seat.x - width / 2, 8, l.w - 8 - width);
  const highest = Math.min(...l.seats.map((s) => s.top));
  const bottom = highest + 4;
  return { left, width, bottom, tail: seat.x - left, reach: Math.max(9, seat.top + seat.head * 0.1 - bottom) };
}

/** The opponents in seating order after me (they sit from my left round to my right). */
export function opponentsOf(seats: number, me: number): number[] {
  return Array.from({ length: seats - 1 }, (_, i) => (me + 1 + i) % seats);
}

/** Left margin of every card but the first, so that `n` cards `card` px wide
 *  fit in `width` px (`overlap`: how much they cover each other at least). */
export function cardMargin(n: number, card: number, width: number, overlap: number): number {
  if (n < 2) return 0;
  return -Math.max(overlap, card - Math.max(4, (width - card) / (n - 1)));
}

/** Room at the right of my hand for its total, px. */
const TOTAL = 84;

/** Rotation (degrees) and offset (px) of card `i` of `n` in my fan, for cards
 *  `card` px wide on a table `w` px wide. The more cards, the closer they lie;
 *  the whole fan leaves room for the total beside it. */
export function fanCard(i: number, n: number, card: number, w: number): { rotate: number; dx: number; dy: number } {
  if (n < 2) return { rotate: 0, dx: 0, dy: 0 };
  // The outer cards lean, so they need a little more than their width.
  const step = Math.min(card * 0.42, (w - TOTAL - card * 1.3 - 12) / (n - 1));
  const spread = Math.min(6, 13 / (n - 1));
  const k = i - (n - 1) / 2;
  const rotate = k * spread;
  // An arc: the further out, the lower.
  return { rotate, dx: k * step, dy: Math.abs(k * step * Math.tan((rotate * Math.PI) / 180)) * 0.6 };
}

/** How far the fan moves left of the middle so as not to cover the total. */
export function fanShift(n: number, card: number, w: number): number {
  const half = fanCard(n - 1, n, card, w).dx + card * 0.65;
  return Math.min(0, w / 2 - TOTAL - half);
}
