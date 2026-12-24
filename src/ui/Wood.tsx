// The table's boards, filling their parent (under the buttons and the tabs).
import { Image, StyleSheet, View } from "react-native";

import { ART } from "./art";
import { P } from "./palette";

const [W, H] = [450, 180];

export function Wood() {
  return (
    <View style={s.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1].map((i) => (
        <Image key={i} source={ART.wood} style={{ position: "absolute", left: i * W, top: 0, width: W, height: H }} fadeDuration={0} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({ fill: { ...StyleSheet.absoluteFill, overflow: "hidden", backgroundColor: P.wood } });
