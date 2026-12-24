// A speech bubble: paper with an ink edge, the tail towards whoever speaks.
// Hidden from screen readers (the caption tells the round's course).
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { DISPLAY } from "../ui/fonts";

const INK = "#1E1A18";
const PAPER = "#FCF6E9";
const EDGE = 2.5;
const TAIL = 13;
/** Narrow enough for one word, wide enough for the tail anywhere under it. */
const MIN = 72;

export function Bubble({
  text,
  tail,
  tailAt,
  tailShift = 0,
  within,
  reduceMotion,
  style,
}: {
  text: string;
  tail: "down" | "left" | "right";
  /** "down": where the tail points, px from the left of `within`… */
  tailAt?: number;
  /** …the width the bubble may spread over; it settles over its tail. */
  within?: number;
  /** "down" without `within`: px from the bubble's middle. */
  tailShift?: number;
  reduceMotion: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useState(() => new Animated.Value(reduceMotion ? 1 : 0))[0];
  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(v, { toValue: 1, friction: 7, tension: 140, useNativeDriver: true }).start();
  }, [v, reduceMotion]);
  const [w, setW] = useState(0);
  // Over the tail as well as the room allows.
  const shift = tail === "down" && within !== undefined && tailAt !== undefined ? Math.min(Math.max(0, tailAt - w / 2), Math.max(0, within - w)) : 0;
  const tailLeft = within !== undefined && tailAt !== undefined ? Math.min(Math.max(14, tailAt - shift), Math.max(14, w - 14)) : w / 2 + tailShift;
  const side = tail === "down" ? null : tail === "left" ? { left: -TAIL / 2 - 1, borderLeftWidth: EDGE, borderBottomWidth: EDGE } : { right: -TAIL / 2 - 1, borderRightWidth: EDGE, borderTopWidth: EDGE };
  return (
    <View
      style={[
        s.wrap,
        within !== undefined && { maxWidth: within, alignSelf: tail === "right" ? "flex-end" : "flex-start", left: shift },
        // Not before it is measured: it would jump to its place.
        within !== undefined && tail === "down" && w === 0 && s.unseen,
        style,
      ]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
        <View style={s.paper}>
          <Text style={s.text} maxFontSizeMultiplier={1.2}>
            {text}
          </Text>
        </View>
        <View style={[s.tail, side ? [s.tailSide, side] : { bottom: -TAIL / 2 - 1, left: tailLeft - TAIL / 2, borderRightWidth: EDGE, borderBottomWidth: EDGE }]} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { minWidth: MIN },
  unseen: { opacity: 0 },
  paper: { backgroundColor: PAPER, borderWidth: EDGE, borderColor: INK, borderRadius: 13, paddingHorizontal: 11, paddingTop: 6, paddingBottom: 7 },
  text: { color: INK, fontFamily: DISPLAY, fontWeight: "normal", fontSize: 15.5, lineHeight: 19, textAlign: "center" },
  tail: { position: "absolute", width: TAIL, height: TAIL, backgroundColor: PAPER, borderColor: INK, transform: [{ rotate: "45deg" }] },
  tailSide: { top: "50%", marginTop: -TAIL / 2 },
});
