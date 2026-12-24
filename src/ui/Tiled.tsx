// A texture that fills its parent: the same tile side by side at its natural
// size, so squares stay squares on every phone. (React Native's own "repeat"
// scales tiles differently on Android and iOS.)
import { memo, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";

import type { Tile } from "./art";

export const Tiled = memo(function Tiled({ tile, style }: { tile: Tile; style?: StyleProp<ViewStyle> }) {
  const window = useWindowDimensions();
  // Until measured: as much as the screen may need.
  const [size, setSize] = useState({ w: window.width, h: window.height });
  const cols = Math.ceil(size.w / tile.size);
  const rows = Math.ceil(size.h / tile.size);
  return (
    <View
      style={[s.fill, style]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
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
