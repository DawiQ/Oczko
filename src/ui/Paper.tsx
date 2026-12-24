// The score notebook: a page of squared paper (every screen but the table),
// its red margin, and a word circled with the red pen.
import { StatusBar } from "expo-status-bar";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { ART, TILES } from "./art";
import { P } from "./palette";
import { Tiled } from "./Tiled";

/** The squares alone, filling their parent. `margin`: the red line, px from the left. */
export function Squares({ margin, style }: { margin?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <>
      <Tiled tile={TILES.paper} style={style} />
      {margin !== undefined && <View style={[s.margin, { left: margin }]} pointerEvents="none" />}
    </>
  );
}

/** The background of a whole screen of paper (the first thing in it): the
 *  phone's clock and icons turn dark while it is there. */
export function Page({ margin }: { margin?: number }) {
  return (
    <>
      <StatusBar style="dark" />
      <Squares margin={margin} />
    </>
  );
}

/** A red pen ring round its parent. */
export function Ring({ out = 2 }: { /** How far outside the parent, px. */ out?: number }) {
  return <Image source={ART.ring} style={[s.ring, { left: -out, right: -out, top: -out, bottom: -out }]} tintColor={P.accent} resizeMode="stretch" />;
}

const s = StyleSheet.create({
  margin: { position: "absolute", top: 0, bottom: 0, width: 1.5, backgroundColor: "#E08A80" },
  ring: { position: "absolute", width: undefined, height: undefined },
});
