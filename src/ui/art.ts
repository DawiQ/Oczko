// The room's art (rendered by tools/render-game-art.js).

/** A texture laid in tiles of `size` dp. */
export interface Tile {
  source: number;
  size: number;
}

export const TILES: Record<"wall" | "paper", Tile> = {
  wall: { source: require("../../assets/game/wall.webp"), size: 336 },
  paper: { source: require("../../assets/game/paper.webp"), size: 336 },
};

/** Tablecloths: the cloth and its embroidered hem (432 × 40 dp, repeating every 72). */
export type ClothPattern = "weave" | "check" | "dots" | "linen" | "flowers";
export const CLOTHS: Record<ClothPattern, { cloth: Tile; hem: number }> = {
  weave: { cloth: { source: require("../../assets/game/cloth-weave.webp"), size: 240 }, hem: require("../../assets/game/hem-weave.webp") },
  check: { cloth: { source: require("../../assets/game/cloth-check.webp"), size: 240 }, hem: require("../../assets/game/hem-check.webp") },
  dots: { cloth: { source: require("../../assets/game/cloth-dots.webp"), size: 240 }, hem: require("../../assets/game/hem-dots.webp") },
  linen: { cloth: { source: require("../../assets/game/cloth-linen.webp"), size: 240 }, hem: require("../../assets/game/hem-linen.webp") },
  flowers: { cloth: { source: require("../../assets/game/cloth-flowers.webp"), size: 240 }, hem: require("../../assets/game/hem-flowers.webp") },
};
export const HEM = { width: 432, height: 40 };

export const ART = {
  lamp: require("../../assets/game/lamp.webp"),
  wood: require("../../assets/game/wood.webp"),
  /** The lobby: the name (262 × 84), an empty chair (120 × 136), a phone and a slate (90 × 70). */
  logo: require("../../assets/game/logo.webp"),
  chair: require("../../assets/game/chair.webp"),
  phone: require("../../assets/game/phone.webp"),
  slate: require("../../assets/game/slate.webp"),
  // White, for tintColor:
  ring: require("../../assets/game/ring.png"),
  iconMenu: require("../../assets/game/icon-menu.png"),
  iconGear: require("../../assets/game/icon-gear.png"),
  iconHistory: require("../../assets/game/icon-history.png"),
  iconChevron: require("../../assets/game/icon-chevron.png"),
  iconBack: require("../../assets/game/icon-back.png"),
};

/** Pen strokes: one to four, and five crossed out ([source, width] at 21 dp high; white). */
export const STROKES: [number, number][] = [
  [require("../../assets/game/tally-1.png"), 7],
  [require("../../assets/game/tally-2.png"), 12],
  [require("../../assets/game/tally-3.png"), 18],
  [require("../../assets/game/tally-4.png"), 23],
  [require("../../assets/game/tally-5.png"), 27],
];
