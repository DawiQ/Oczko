// A button like a thick wooden tile: a face with an ink edge on a darker side
// that sinks when pressed.
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { DISPLAY } from "./fonts";
import { P } from "./palette";

/** "accent": the one to press; "plain": any other; "danger": it destroys
 *  something; "off": not now. */
export type Button3DTone = "accent" | "plain" | "danger" | "off";

export const TONES: Record<Button3DTone, { face: string; base: string; text: string }> = {
  accent: { face: P.ochre, base: "#A8701C", text: P.ink },
  plain: { face: P.cream, base: "#B89B70", text: P.ink },
  danger: { face: P.accent, base: "#7A1F16", text: P.paper },
  off: { face: "#C9B28E", base: "#C9B28E", text: "#5C4B38" },
};

const DEPTH = 5;
const EDGE = 2.5;

export function Button3D({
  label,
  children,
  tone = "accent",
  onPress,
  disabled,
  height = 58,
  big,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: {
  label?: string;
  children?: ReactNode;
  tone?: Button3DTone;
  onPress?: () => void;
  disabled?: boolean;
  height?: number;
  /** Bigger letters (the main call to action). */
  big?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}) {
  const [down, setDown] = useState(false);
  const off = disabled || tone === "off";
  const t = TONES[off ? "off" : tone];
  // Off: pressed in for good.
  const sink = off ? DEPTH : down ? DEPTH - 1 : 0;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={[{ height: height + DEPTH }, style]}
    >
      <View style={[s.tile, { height, top: DEPTH, backgroundColor: t.base }]} />
      <View style={[s.tile, s.face, { height, transform: [{ translateY: sink }], backgroundColor: t.face }]}>
        {label !== undefined ? (
          <Text
            style={[s.text, { color: t.text }, big && s.big]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            maxFontSizeMultiplier={1.3}
          >
            {label}
          </Text>
        ) : (
          children
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tile: { position: "absolute", left: 0, right: 0, borderRadius: 9, borderWidth: EDGE, borderColor: P.ink },
  face: { alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  text: { fontFamily: DISPLAY, fontWeight: "normal", fontSize: 18 },
  big: { fontSize: 23 },
});
