// A hand as a row of small face-up cards that always fits its column: the more
// cards, the more they overlap (the corner index stays visible).
import { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import type { Card } from "../engine/cards";
import { CARD_DIM, CardFace } from "../ui/cards";
import { cardMargin } from "./layout";

export function CardRow({ cards, style }: { cards: readonly Card[]; style?: StyleProp<ViewStyle> }) {
  // Until measured: the narrowest phone's column.
  const [width, setWidth] = useState(104);
  const margin = cardMargin(cards.length, CARD_DIM.sm.w, width, 12);
  return (
    <View style={[{ flex: 1, flexDirection: "row" }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {cards.map((c, i) => (
        <CardFace key={c} card={c} size="sm" style={{ marginLeft: i ? margin : 0 }} />
      ))}
    </View>
  );
}
