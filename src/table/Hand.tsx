// My hand: a fan of face-up cards with the total beside it. A new card flies
// in from the stock and turns over.
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import type { Card } from "../engine/cards";
import type { HandValue } from "../engine/score";
import { useStrings } from "../i18n";
import { CARD_DIM, CardFace } from "../ui/cards";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { fanCard, fanShift } from "./layout";

function FlyIn({ children, reduceMotion, animate }: { children: React.ReactNode; reduceMotion: boolean; animate: boolean }) {
  const v = useState(() => new Animated.Value(animate && !reduceMotion ? 0 : 1))[0];
  useEffect(() => {
    if (!animate || reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration: 340, useNativeDriver: true }).start();
  }, [v, animate, reduceMotion]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-240, 0] });
  const scaleX = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.05, 0.05, 1] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  return <Animated.View style={{ opacity: v, transform: [{ translateY }, { scale }, { scaleX }] }}>{children}</Animated.View>;
}

export function Hand({
  cards,
  value,
  reduceMotion,
  highlight,
  size = "lg",
}: {
  cards: Card[];
  value: HandValue;
  reduceMotion: boolean;
  highlight?: boolean;
  /** The cards' size (`handSize` of the felt). */
  size?: "xl" | "lg";
}) {
  // Cards present at the first render (a resumed game) do not fly in.
  const initial = useState(() => new Set(cards))[0];
  const str = useStrings();
  const t = str.table.myHand;
  const n = cards.length;
  const d = CARD_DIM[size];
  const { width } = useWindowDimensions();
  return (
    <View style={[s.wrap, { height: d.h + 36 }]} pointerEvents="none">
      <View style={[s.fan, { width: d.w, height: d.h + 24, left: fanShift(n, d.w, width) }]} accessible accessibilityLabel={t.label(value)}>
        {cards.map((c, i) => {
          const f = fanCard(i, n, d.w, width);
          return (
            <View key={c} style={[s.card, { transform: [{ translateX: f.dx }, { translateY: f.dy }, { rotate: `${f.rotate}deg` }] }]}>
              <FlyIn reduceMotion={reduceMotion} animate={!initial.has(c)}>
                <CardFace card={c} size={size} highlight={highlight} />
              </FlyIn>
            </View>
          );
        })}
      </View>
      <View style={[s.total, value.bust && s.totalBust, value.persian && s.totalPersian, (value.total === 21 || value.special) && !value.bust && s.total21]}>
        <Text style={[s.totalText, value.persian && { color: P.onAccent, fontSize: 20 }]} accessibilityElementsHidden maxFontSizeMultiplier={1.3}>
          {value.persian ? str.table.persianShort : value.total}
        </Text>
        <Text style={s.totalLabel} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {value.persian ? t.persian : value.special ? str.table.specials[value.special] : value.bust ? t.bust : value.soft ? t.soft : str.common.you}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", justifyContent: "flex-end" },
  fan: { alignItems: "center", justifyContent: "flex-end" },
  card: { position: "absolute", bottom: 6 },
  total: {
    position: "absolute",
    right: 18,
    bottom: 28,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(0,0,0,0.4)",
    borderWidth: 2,
    borderColor: P.feltMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  total21: { borderColor: P.accent },
  totalBust: { borderColor: P.danger, backgroundColor: P.dangerBg },
  totalPersian: { backgroundColor: P.accent, borderColor: P.accentDark },
  totalText: { color: "#fff", fontFamily: DISPLAY, fontSize: 26, lineHeight: 30 },
  totalLabel: { position: "absolute", bottom: -18, color: P.feltMuted, fontSize: 10, fontWeight: "600" },
});
