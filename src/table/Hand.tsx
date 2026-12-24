// My hand: a fan of face-up cards with the total and my score beside it. A new card flies
// in from the stock and turns over.
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import type { Card } from "../engine/cards";
import type { HandValue } from "../engine/score";
import { useStrings } from "../i18n";
import { CARD_DIM, CardFace } from "../ui/cards";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { Squares } from "../ui/Paper";
import { Tally } from "../ui/Tally";
import { fanCard, fanShift } from "./layout";
import { ScorePop } from "./OpponentSeat";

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
  score,
  target,
  reduceMotion,
  highlight,
  size = "lg",
  width,
}: {
  cards: Card[];
  value: HandValue;
  /** My points in the match, and to how many it is played. */
  score: number;
  target: number;
  reduceMotion: boolean;
  highlight?: boolean;
  /** The cards' size (`handSize`). */
  size?: "xl" | "lg";
  /** The table's width, px. */
  width: number;
}) {
  // Cards present at the first render (a resumed game) do not fly in.
  const initial = useState(() => new Set(cards))[0];
  const str = useStrings();
  const t = str.table.myHand;
  const n = cards.length;
  const d = CARD_DIM[size];
  return (
    <View style={[s.wrap, { height: d.h + 24 }]} pointerEvents="none">
      <View style={[s.fan, { width: d.w, height: d.h + 12, left: fanShift(n, d.w, width) }]} accessible accessibilityLabel={t.label(value)}>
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
      {/* My total on a scrap of the score notebook, my points under it. */}
      <View style={s.note}>
        <Squares />
        <View accessible accessibilityLabel={str.table.top.myScore(score, target)} style={{ alignItems: "center" }}>
          <Text style={[s.total, value.bust && { color: P.accent }, value.total === 21 && !value.bust && { color: P.ok }]} accessibilityElementsHidden allowFontScaling={false}>
            {value.persian ? str.table.persianShort : value.total}
          </Text>
          <Text style={s.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2}>
            {value.persian ? t.persian : value.special ? str.table.specials[value.special] : value.bust ? t.bust : value.soft ? t.soft : str.common.you}
          </Text>
          <ScorePop value={score} reduceMotion={reduceMotion}>
            <Tally n={score} height={16} maxWidth={52} />
          </ScorePop>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", justifyContent: "flex-end" },
  fan: { alignItems: "center", justifyContent: "flex-end" },
  card: { position: "absolute", bottom: 0 },
  note: {
    position: "absolute",
    right: 12,
    bottom: 16,
    width: 64,
    backgroundColor: P.bg,
    paddingTop: 3,
    paddingBottom: 7,
    paddingHorizontal: 4,
    transform: [{ rotate: "3deg" }],
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  total: { color: P.pen, fontFamily: DISPLAY, fontSize: 34, lineHeight: 40, includeFontPadding: false },
  label: { color: P.text, fontSize: 12, fontWeight: "600", marginBottom: 1 },
});
