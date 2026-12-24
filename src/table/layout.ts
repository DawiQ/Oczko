// Where the opponents sit on the felt: up to four in an arc over the top, from
// my left to my right; more in a row along the top with one at each side. The
// stock and the caption go under them. Pure; sizes in px where noted.

import { CARD_DIM } from "../ui/cards";

export interface Spot {
  /** Centre of the seat, as a share of the felt's width. */
  x: number;
  /** Top of the seat (its portrait), px. */
  top: number;
}

export type SeatSize = "lg" | "md" | "sm";

export function seatSize(opponents: number): SeatSize {
  return opponents <= 3 ? "lg" : opponents <= 5 ? "md" : "sm";
}

export const PORTRAIT_SIZE: Record<SeatSize, number> = { lg: 50, md: 42, sm: 34 };

/** A seat's height during a round, px: portrait, name, cards, status. */
export const seatHeight = (opponents: number): number => PORTRAIT_SIZE[seatSize(opponents)] + 74;

/** A seat's width, px (a table of 7–8 has five seats side by side). */
export const seatWidth = (opponents: number, w: number): number => Math.min(PORTRAIT_SIZE[seatSize(opponents)] + 56, opponents >= 6 ? w / (opponents - 2) - 2 : Infinity);

/** From five opponents on: a row along the top and one seat at each side. */
const ROWS_FROM = 5;
const ROW: Record<number, number[]> = { 3: [0.2, 0.5, 0.8], 4: [0.125, 0.375, 0.625, 0.875], 5: [0.1, 0.3, 0.5, 0.7, 0.9] };

/** The seats at the sides (from the left edge; mirrored on the right). */
const SIDE: Record<number, number> = { 5: 0.14, 6: 0.125, 7: 0.1 };

const rowTop = (h: number) => Math.max(12, h * 0.03);

/** Places of `n` opponents (n ≥ 1) on a felt `h` px high, from the left. */
export function seatSpots(n: number, h: number): Spot[] {
  if (n <= 0) return [];
  if (n >= ROWS_FROM) {
    const top = rowTop(h);
    const side = Math.max(top + seatHeight(n) + 2, h * 0.3);
    const x = SIDE[n];
    return [{ x, top: side }, ...ROW[n - 2].map((rx) => ({ x: rx, top })), { x: 1 - x, top: side }];
  }
  const half = PORTRAIT_SIZE[seatSize(n)] / 2;
  const at = (y: number) => Math.max(12, y * h - half);
  if (n === 1) return [{ x: 0.5, top: at(0.1) }];
  return Array.from({ length: n }, (_, i) => {
    const a = ((198 + (i * 144) / (n - 1)) * Math.PI) / 180;
    return { x: 0.5 + 0.38 * Math.cos(a), top: at(0.4 + 0.3 * Math.sin(a)) };
  });
}

/** A felt too low for the big stock (phones 640 dp high). */
export const isLow = (h: number): boolean => h < 520;

/** My hand of `n` cards: big ones on a tall felt, smaller ones on a low one or
 *  when there are so many that the big ones would hide their numbers. */
export const handSize = (h: number, n = 1): "xl" | "lg" => (h >= 590 && n <= 7 ? "xl" : "lg");

/** Height kept free at the bottom of the felt for my hand (with the fan's arc), px. */
export const handRoom = (h: number): number => CARD_DIM[handSize(h)].h + 50;

/** Tops of the stock and of the caption under it, px: below whoever sits in
 *  the middle of the top. */
export function middleOf(n: number, h: number): { stock: number; caption: number } {
  const above = n >= ROWS_FROM || n % 2 === 1 ? (n >= ROWS_FROM ? rowTop(h) : seatSpots(n, h)[(n - 1) / 2].top) + seatHeight(n) + 6 : 0;
  const stock = Math.max(above, isLow(h) ? h * 0.3 : h * 0.44 - 40);
  return { stock, caption: stock + (isLow(h) ? 43 : 70) + 6 };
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
