// Playing cards. A face is put together from the deck's colours, the letters
// (text: they differ per language) and the drawings of tools/render-cards.js.
// Everything is laid out in units of a 200 × 290 card and scaled to its size.
import { memo } from "react";
import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";

import { rankOf, suitOf, type Card } from "../engine/cards";
import { pl, useStrings, type Strings } from "../i18n";
import type { BackLook, DeckLook } from "../premium/looks";
import { ART_BIG, ART_SMALL, BACK_ART, SUITS, SUITS_BIG } from "./cardArt";
import { DISPLAY } from "./fonts";
import { useLookStyle } from "./lookStyle";

/** The index label: "7", "D", "A" (face letters from the dictionary). */
export const rankLabel = (c: Card, s: Strings = pl) => s.cards.rankLetters[rankOf(c)] ?? String(rankOf(c));
/** "dama pik" */
export const cardSpoken = (c: Card, s: Strings = pl) => s.cards.spoken(s.cards.ranks[rankOf(c)], s.cards.suits[suitOf(c)]);
/** The rank alone, for "Dobrana karta: dama". */
export const rankSpoken = (c: Card, s: Strings = pl) => s.cards.ranks[rankOf(c)];

/** xxl: "Perskie oczko!"; xl / lg: my hand (tall / low felt); md: the stock;
 *  sm: hands in rows (only a big index); xs: the rivals' face-down cards. */
export type CardSize = "xxl" | "xl" | "lg" | "md" | "sm" | "xs";
export const CARD_DIM: Record<CardSize, { w: number; h: number; r: number }> = {
  xxl: { w: 132, h: 191, r: 11 },
  xl: { w: 96, h: 139, r: 9 },
  lg: { w: 66, h: 96, r: 7 },
  md: { w: 46, h: 67, r: 6 },
  sm: { w: 30, h: 43, r: 5 },
  xs: { w: 22, h: 32, r: 4 },
};

/** Units of a card's width. */
const U = 200;
const ACE = 14;

// Pips: middle points [x, y] of the upper half; the lower one is it turned round.
const [LEFT, MIDDLE, RIGHT] = [67, 100, 133];
const HALF: Record<number, [number, number][]> = {
  2: [[MIDDLE, 52]],
  3: [[MIDDLE, 52]],
  4: [[LEFT, 52], [RIGHT, 52]],
  5: [[LEFT, 52], [RIGHT, 52]],
  6: [[LEFT, 52], [RIGHT, 52]],
  7: [[LEFT, 52], [RIGHT, 52]],
  8: [[LEFT, 52], [RIGHT, 52], [MIDDLE, 98]],
  9: [[LEFT, 52], [RIGHT, 52], [LEFT, 114], [RIGHT, 114]],
  10: [[LEFT, 52], [RIGHT, 52], [LEFT, 114], [RIGHT, 114], [MIDDLE, 83]],
};
/** Pips on the middle line, and the seventh one above it. */
const ALONE: Record<number, [number, number][]> = {
  3: [[MIDDLE, 145]],
  5: [[MIDDLE, 145]],
  6: [[LEFT, 145], [RIGHT, 145]],
  7: [[LEFT, 145], [RIGHT, 145], [MIDDLE, 98]],
  8: [[LEFT, 145], [RIGHT, 145]],
  9: [[MIDDLE, 145]],
};

/** Every pip of a number card: its middle, and whether it is upside down. */
export function pipsOf(rank: number): { x: number; y: number; down: boolean }[] {
  const up = HALF[rank] ?? [];
  return [...up.map(([x, y]) => ({ x, y, down: false })), ...(ALONE[rank] ?? []).map(([x, y]) => ({ x, y, down: false })), ...up.map(([x, y]) => ({ x: U - x, y: 290 - y, down: true }))];
}

/** Letters wider than the corner's strip are drawn a little smaller. */
export function rankSize(label: string): { size: number; spacing: number } {
  if (label.length > 1) return { size: 43, spacing: -3.5 };
  return { size: /[WДQ]/.test(label) ? 41 : 52, spacing: 0 };
}

/** The corner letter's size and line. A letter with an accent on top
 *  (Hungarian "Á") gets a taller line, pulled up by as much, so the accent is
 *  not cut off and the letter stays about where the others are. */
export function rankLine(label: string, size: number): { fontSize: number; lineHeight: number; marginTop: number } {
  const accent = /[\u00C0-\u024F]/.test(label);
  const lineHeight = Math.round(size * (accent ? 1.4 : 1.1));
  return { fontSize: size, lineHeight, marginTop: accent ? Math.round(size * 1.1) - lineHeight : 0 };
}

export interface CardFaceProps {
  card: Card;
  size?: CardSize;
  highlight?: boolean;
  style?: StyleProp<ViewStyle>;
  /** A deck to draw instead of the one in use (a preview). */
  deck?: DeckLook;
  /** An ace with its eye shut ("perskie oczko": a wink). */
  wink?: boolean;
  /** Small cards in a row: how much of each the next one leaves visible (px). */
  strip?: number;
}

export const CardFace = memo(function CardFace({ card, size = "lg", highlight, style, deck: deckIn, wink, strip }: CardFaceProps) {
  const d = CARD_DIM[size];
  const str = useStrings();
  const inUse = useLookStyle().deck;
  const deck = deckIn ?? inUse;
  const small = size === "sm" || size === "xs";
  return (
    <View
      style={[s.card, { width: d.w, height: d.h, borderRadius: d.r, backgroundColor: deck.face, borderColor: deck.line }, highlight && s.highlight, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={cardSpoken(card, str)}
    >
      {/* Laid out from the card's edge, whatever its border. */}
      <View style={[s.sheet, highlight && s.sheetHighlight, { width: d.w, height: d.h }]} pointerEvents="none">
        {small ? <SmallFace card={card} w={d.w} deck={deck} strip={strip} /> : <Face card={card} w={d.w} deck={deck} wink={wink} />}
      </View>
    </View>
  );
});

/** An absolutely placed drawing: its middle (or corner) and size in units. */
const at = (k: number, x: number, y: number, w: number, h = w): ImageStyle => ({ position: "absolute", left: (x - w / 2) * k, top: (y - h / 2) * k, width: w * k, height: h * k });

function Face({ card, w, deck, wink }: { card: Card; w: number; deck: DeckLook; wink?: boolean }) {
  const k = w / U;
  const rank = rankOf(card);
  const suit = suitOf(card);
  const ink = deck.ink[suit];
  const art = w > 80 ? ART_BIG : ART_SMALL;
  const court = art.court[rank]?.[suit];
  return (
    <>
      {court !== undefined ? (
        <Image source={court} style={at(k, 100, 145, 108, 266)} />
      ) : rank === ACE ? (
        <>
          <Image source={art.leaves} style={at(k, 100, 145, 200, 290)} />
          <Image source={art.leavesTint} style={at(k, 100, 145, 200, 290)} tintColor={ink} />
          <Image source={SUITS_BIG[suit]} style={at(k, 100, 145, suit === 1 ? 150 : 142)} tintColor={ink} />
          <Image source={wink ? art.eyeShut : art.eye[suit]} style={at(k, 100, EYE_AT[suit], 72, 60)} />
        </>
      ) : (
        pipsOf(rank).map((p, i) => <Image key={i} source={SUITS[suit]} style={[at(k, p.x, p.y, 38), p.down && s.down]} tintColor={ink} />)
      )}
      <Corner card={card} k={k} deck={deck} />
      <Corner card={card} k={k} deck={deck} down />
    </>
  );
}

/** Where the eye sits in each suit (units from the top). */
const EYE_AT = [138, 145, 139, 152];

/** The corner index: the only part visible when cards overlap. */
function Corner({ card, k, deck, down }: { card: Card; k: number; deck: DeckLook; down?: boolean }) {
  const str = useStrings();
  const label = rankLabel(card, str);
  const ink = deck.ink[suitOf(card)];
  const { size, spacing } = rankSize(label);
  const scale = deck.scale ?? 1;
  return (
    <View style={[s.corner, { width: 48 * k, paddingTop: 8 * k }, down ? s.cornerDown : s.cornerUp]}>
      <Text allowFontScaling={false} numberOfLines={1} ellipsizeMode="clip" style={[s.rank, rankLine(label, size * scale * k), { color: ink, letterSpacing: spacing * k, width: 100 * k }, deck.sans && s.sans]}>
        {label}
      </Text>
      <Image source={SUITS[suitOf(card)]} style={{ width: 33 * k, height: 33 * k }} tintColor={ink} />
    </View>
  );
}

/** A small card is all index: read at a glance in a row of hands. */
function SmallFace({ card, w, deck, strip = w }: { card: Card; w: number; deck: DeckLook; strip?: number }) {
  const str = useStrings();
  const label = rankLabel(card, str);
  const ink = deck.ink[suitOf(card)];
  const k = w / 30;
  // Squeezed (a long hand): the old small index, so that it still fits the strip.
  const tight = strip < 17;
  const size = (tight ? 12 : label.length > 1 ? 17 : /[WДQ]/.test(label) ? 17 : 20) * k;
  const width = (tight ? Math.max(strip, 11) : 19) * k;
  return (
    <View style={[s.corner, s.cornerUp, { width, paddingTop: (tight ? 2 : 1) * k, left: (tight ? 0.5 : 0) * k }]}>
      <Text allowFontScaling={false} numberOfLines={1} ellipsizeMode="clip" style={[s.rank, rankLine(label, size), { color: ink, letterSpacing: label.length > 1 ? -1.2 * k : 0, width: 34 * k }, deck.sans && s.sans]}>
        {label}
      </Text>
      <Image source={SUITS[suitOf(card)]} style={{ width: (tight ? 9 : 14) * k, height: (tight ? 9 : 14) * k }} tintColor={ink} />
    </View>
  );
}

export function CardBack({ size = "sm", style, back: backIn }: { size?: CardSize; style?: StyleProp<ViewStyle>; /** A back instead of the one in use (a preview). */ back?: BackLook }) {
  const d = CARD_DIM[size];
  const str = useStrings();
  const inUse = useLookStyle().back;
  const back = backIn ?? inUse;
  const edge = Math.max(1.5, d.w * 0.05);
  const art = BACK_ART[back.pattern];
  return (
    <View
      style={[s.card, { width: d.w, height: d.h, borderRadius: d.r, backgroundColor: back.frame, borderColor: s.edge.borderColor, padding: edge }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={str.cards.faceDown}
    >
      <View style={{ flex: 1, borderRadius: Math.max(2, d.r - edge), overflow: "hidden", backgroundColor: back.color }}>
        <Image source={size === "xs" || size === "sm" ? art.small : art.full} style={s.fill} resizeMode="stretch" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  edge: { borderColor: "#D9CBB0" },
  highlight: { borderWidth: 3, borderColor: "#E0A136" },
  sheet: { position: "absolute", left: -StyleSheet.hairlineWidth, top: -StyleSheet.hairlineWidth },
  sheetHighlight: { left: -3, top: -3 },
  corner: { position: "absolute", alignItems: "center" },
  cornerUp: { left: 0, top: 0 },
  cornerDown: { right: 0, bottom: 0, transform: [{ rotate: "180deg" }] },
  rank: { fontFamily: DISPLAY, fontWeight: "normal", includeFontPadding: false, textAlign: "center" },
  sans: { fontFamily: undefined, fontWeight: "800" },
  down: { transform: [{ rotate: "180deg" }] },
  fill: { width: "100%", height: "100%" },
});
