// A texture that fills its parent: the same tile side by side at its natural
// size, so squares stay squares on every phone. (React Native's own "repeat"
// scales tiles differently on Android and iOS.)
import { memo, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";

import type { Tile } from "./art";

export const Tiled = memo(function Tiled({ tile, style }: { tile: Tile; style?: StyleProp<ViewStyle> }) {
  const window = useWindowDimensions();
  const count = (w: number, h: number) => ({ cols: Math.ceil(w / tile.size), rows: Math.ceil(h / tile.size) });
  // Until measured: as much as the screen may need.
  const [{ cols, rows }, setCount] = useState(() => count(window.width, window.height));
  return (
    <View
      style={[s.fill, style]}
      onLayout={(e) => {
        // (A sheet sliding in changes its height with every frame.)
        const next = count(e.nativeEvent.layout.width, e.nativeEvent.layout.height);
        if (next.cols !== cols || next.rows !== rows) setCount(next);
      }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: cols * rows }, (_, i) => (
        <Image
          key={i}
          source={tile.source}
          style={{ position: "absolute", left: (i % cols) * tile.size, top: Math.floor(i / cols) * tile.size, width: tile.size, height: tile.size }}
          fadeDuration={0}
        />
      ))}
    </View>
  );
});

const s = StyleSheet.create({ fill: { ...StyleSheet.absoluteFill, overflow: "hidden" } });
