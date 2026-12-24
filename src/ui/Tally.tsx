// A score as pen strokes in fives (the number is read out by whoever draws it).
import { Image, View, type StyleProp, type ViewStyle } from "react-native";

import { STROKES } from "./art";
import { P } from "./palette";

const HEIGHT = 21;
const GAP = 5;

/** The groups of a score: 12 → [5, 5, 2]. */
export function strokesOf(n: number): number[] {
  const fives = Math.floor(Math.max(0, n) / 5);
  const rest = Math.max(0, n) % 5;
  return [...Array.from({ length: fives }, () => 5), ...(rest ? [rest] : [])];
}

/** Width of a score's strokes at full size, dp. */
export const tallyWidth = (n: number): number => {
  const groups = strokesOf(n);
  return groups.reduce((sum, g) => sum + STROKES[g - 1][1], 0) + GAP * Math.max(0, groups.length - 1);
};

export function Tally({
  n,
  height = HEIGHT,
  maxWidth,
  color = P.pen,
  style,
}: {
  n: number;
  height?: number;
  /** A long score is drawn smaller to fit, dp. */
  maxWidth?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const k = Math.min(height / HEIGHT, maxWidth !== undefined && n > 0 ? maxWidth / tallyWidth(n) : Infinity);
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: GAP * k, height }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {strokesOf(n).map((g, i) => (
        <Image key={i} source={STROKES[g - 1][0]} style={{ width: STROKES[g - 1][1] * k, height: HEIGHT * k }} tintColor={color} fadeDuration={0} />
      ))}
      {/* No points yet: a dash. */}
      {n <= 0 && <View style={{ width: 9 * k, height: 2, borderRadius: 1, backgroundColor: color, opacity: 0.55 }} />}
    </View>
  );
}
