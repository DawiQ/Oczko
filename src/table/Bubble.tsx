// A speech bubble: paper with an ink edge, the tail towards whoever speaks.
// Hidden from screen readers (the caption tells the round's course).
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";

const EDGE = 2.5;
const TAIL = 13;
/** Narrow enough for one word, wide enough for the tail anywhere under it. */
const MIN = 72;

export function Bubble({
  text,
  tail,
  tailAt,
  within,
  reach,
  reduceMotion,
  style,
}: {
  text: string;
  tail: "down" | "right";
  /** "down": where the tail points, px from the left of `within`… */
  tailAt?: number;
  /** …the width the bubble may spread over; it settles over its tail. */
  within?: number;
  /** "down": a longer tail, px (over the heads in the back row). */
  reach?: number;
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
  const at = within !== undefined && tailAt !== undefined ? Math.min(Math.max(14, tailAt - shift), Math.max(14, w - 14)) : w / 2;
  return (
    <View
      style={[
        s.wrap,
        within !== undefined && { maxWidth: within, alignSelf: "flex-start", left: shift },
        // Not before it is measured: it would jump to its place.
        within !== undefined && w === 0 && s.unseen,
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
        {tail === "right" ? (
          <View style={[s.tail, s.tailRight]} />
        ) : reach !== undefined && reach > TAIL ? (
          // A long one: an ink triangle and a paper one inside it.
          <>
            <View style={[s.spike, { left: at - 9, bottom: -reach, borderLeftWidth: 9, borderRightWidth: 9, borderTopWidth: reach + 2, borderTopColor: P.ink }]} />
            <View style={[s.spike, { left: at - 5.5, bottom: -reach + 8, borderLeftWidth: 5.5, borderRightWidth: 5.5, borderTopWidth: reach - 5, borderTopColor: P.paper }]} />
          </>
        ) : (
          <View style={[s.tail, { bottom: -TAIL / 2 - 1, left: at - TAIL / 2, borderRightWidth: EDGE, borderBottomWidth: EDGE }]} />
        )}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { minWidth: MIN },
  unseen: { opacity: 0 },
  paper: { backgroundColor: P.paper, borderWidth: EDGE, borderColor: P.ink, borderRadius: 13, paddingHorizontal: 11, paddingTop: 6, paddingBottom: 7 },
  text: { color: P.ink, fontFamily: DISPLAY, fontWeight: "normal", fontSize: 16, lineHeight: 19.5, textAlign: "center" },
  tail: { position: "absolute", width: TAIL, height: TAIL, backgroundColor: P.paper, borderColor: P.ink, transform: [{ rotate: "45deg" }] },
  tailRight: { top: "50%", marginTop: -TAIL / 2, right: -TAIL / 2 - 1, borderRightWidth: EDGE, borderTopWidth: EDGE },
  spike: { position: "absolute", width: 0, height: 0, borderLeftColor: "transparent", borderRightColor: "transparent" },
});
