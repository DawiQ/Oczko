// The main screens' tabs, on the table's boards: Stół · Profil · Zasady.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useStrings } from "../i18n";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { Wood } from "../ui/Wood";

export type Tab = "play" | "profile" | "rules";

const TABS: Tab[] = ["play", "profile", "rules"];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  const str = useStrings();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 6) }]} accessibilityRole="tablist">
      <Wood />
      {TABS.map((id) => {
        const on = id === tab;
        const label = str.home.tabs[id];
        return (
          <Pressable key={id} style={s.tab} onPress={() => onChange(id)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}>
            <Text style={[s.label, on && s.on]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3}>
              {label}
            </Text>
            <View style={[s.line, on && s.lineOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: 4, borderTopColor: P.ink, paddingTop: 4, paddingHorizontal: 8, overflow: "hidden" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 50, paddingHorizontal: 4 },
  label: { color: P.clothSoft, fontFamily: DISPLAY, fontSize: 18, lineHeight: 23 },
  on: { color: P.paper },
  line: { height: 3, width: 44, marginTop: 1, borderRadius: 2 },
  lineOn: { backgroundColor: P.ochre },
});
