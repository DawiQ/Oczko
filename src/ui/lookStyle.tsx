// The looks in use (card deck, tablecloth, card back) for everything that
// draws cards or the table. Without a provider: the classic set.
import { createContext, useContext, type ReactNode } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { BACKS, DECKS, FELTS, lookById, type BackLook, type DeckLook, type FeltLook, type LookChoice } from "../premium/looks";
import { CLOTHS, HEM } from "./art";
import { Tiled } from "./Tiled";

export interface LookStyle {
  deck: DeckLook;
  felt: FeltLook;
  back: BackLook;
}

export const CLASSIC_STYLE: LookStyle = { deck: DECKS[0], felt: FELTS[0], back: BACKS[0] };

export function styleOf(c: LookChoice): LookStyle {
  const deck = lookById(c.deck);
  const felt = lookById(c.felt);
  const back = lookById(c.back);
  return {
    deck: deck?.kind === "deck" ? deck : DECKS[0],
    felt: felt?.kind === "felt" ? felt : FELTS[0],
    back: back?.kind === "back" ? back : BACKS[0],
  };
}

const LookStyleContext = createContext<LookStyle>(CLASSIC_STYLE);

export const useLookStyle = (): LookStyle => useContext(LookStyleContext);

export function LookStyleProvider({ value, children }: { value: LookStyle; children: ReactNode }) {
  return <LookStyleContext.Provider value={value}>{children}</LookStyleContext.Provider>;
}

/** The tablecloth, filling its parent, with an embroidered hem along the top. */
export function Cloth({
  hem,
  look,
  style,
}: {
  /** The hem's top and height, px; none without it. */
  hem?: { top: number; height: number };
  /** A cloth to show instead of the one in use (a preview). */
  look?: FeltLook;
  style?: StyleProp<ViewStyle>;
}) {
  const inUse = useLookStyle().felt;
  const felt = look ?? inUse;
  const art = CLOTHS[felt.cloth];
  const width = hem ? (HEM.width * hem.height) / HEM.height : 0;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: felt.color, overflow: "hidden" }, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Tiled tile={art.cloth} />
      {hem &&
        // Enough of it for a tablet.
        [0, 1, 2, 3].map((i) => <Image key={i} source={art.hem} style={{ position: "absolute", left: i * width, top: hem.top, width, height: hem.height }} fadeDuration={0} />)}
    </View>
  );
}
