// Form controls, as written in the notebook: a choice circled with a pen, a
// − n + counter, a row with a box to tick, a section's heading. Touch targets ≥ 44 px.
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { useStrings } from "../i18n";
import { DISPLAY } from "./fonts";
import { P } from "./palette";
import { Ring } from "./Paper";

export function Label({ children }: { children: string }) {
  return (
    <Text style={s.label} accessibilityRole="header">
      {children}
    </Text>
  );
}

/** Options per row: one row up to 4, then rows of 4 (the last one filled
 *  with empty cells so every option keeps the same width). */
export const segmentRows = <T,>(options: readonly T[], columns = 4): (T | null)[][] => {
  const per = Math.max(1, Math.min(columns, options.length));
  const rows: (T | null)[][] = [];
  for (let i = 0; i < options.length; i += per) {
    const row: (T | null)[] = options.slice(i, i + per);
    if (rows.length > 0) while (row.length < per) row.push(null);
    rows.push(row);
  }
  return rows;
};

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  style,
  columns,
}: {
  options: { value: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
  /** For screen readers: what is being chosen. */
  label: string;
  style?: StyleProp<ViewStyle>;
  /** Options per row (default 4). */
  columns?: number;
}) {
  // Explicit rows, not flexWrap: with flex: 1 items Yoga mis-measures wrapped
  // lines, and a second row of rule sets covered the next section.
  return (
    <View style={[s.seg, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {segmentRows(options, columns).map((row, r) => (
        <View key={r} style={s.segRow}>
          {row.map((o, i) => {
            if (!o) return <View key={`empty-${i}`} style={s.segEmpty} />;
            const on = o.value === value;
            return (
              <Pressable
                key={String(o.value)}
                style={s.segItem}
                onPress={() => onChange(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={o.sub ? `${o.label}, ${o.sub}` : o.label}
              >
                <View style={s.segWord}>
                  {/* Chosen: circled with the red pen. */}
                  <Text style={[s.segText, on && s.segTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {o.label}
                  </Text>
                  {on && <Ring />}
                </View>
                {o.sub ? <Text style={s.segSub}>{o.sub}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function Counter({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const str = useStrings();
  return (
    <View
      style={[s.counter, value === 0 && s.counterZero]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[
        { name: "increment", label: str.ui.more },
        { name: "decrement", label: str.ui.less },
      ]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "increment" && value < max) onChange(value + 1);
        if (e.nativeEvent.actionName === "decrement" && value > min) onChange(value - 1);
      }}
    >
      <Pressable style={s.counterBtn} onPress={() => value > min && onChange(value - 1)} disabled={value <= min} accessibilityLabel={str.ui.counterLess(label)} hitSlop={4}>
        <Text style={[s.counterSign, value <= min && s.dim]}>−</Text>
      </Pressable>
      <Text style={[s.counterValue, value === 0 && { color: P.muted }]}>{value}</Text>
      <Pressable style={s.counterBtn} onPress={() => value < max && onChange(value + 1)} disabled={value >= max} accessibilityLabel={str.ui.counterMore(label)} hitSlop={4}>
        <Text style={[s.counterSign, value >= max && s.dim]}>+</Text>
      </Pressable>
    </View>
  );
}

export function SwitchRow({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable style={s.switchRow} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} accessibilityHint={sub}>
      <View style={{ flex: 1 }}>
        <Text style={s.switchText}>{label}</Text>
        {sub ? <Text style={s.switchSub}>{sub}</Text> : null}
      </View>
      <View style={s.box}>{value && <Text style={s.tick} allowFontScaling={false}>✓</Text>}</View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  label: { color: P.text, fontFamily: DISPLAY, fontSize: 19, marginTop: 14, marginBottom: 4 },
  seg: { gap: 2 },
  segRow: { flexDirection: "row", gap: 4 },
  segEmpty: { flex: 1, minWidth: 64 },
  segItem: { flex: 1, minWidth: 64, minHeight: 48, alignItems: "center", justifyContent: "center", paddingVertical: 4 },
  segWord: { maxWidth: "100%", minWidth: 46, paddingHorizontal: 8, paddingVertical: 5, alignItems: "center" },
  segText: { color: P.muted, fontFamily: DISPLAY, fontSize: 16.5, lineHeight: 21, textAlign: "center" },
  segTextOn: { color: P.pen },
  segSub: { color: P.muted, fontSize: 12.5, marginTop: 1, textAlign: "center" },
  counter: { flexDirection: "row", alignItems: "center", backgroundColor: P.cream, borderRadius: 9, borderWidth: 2, borderColor: P.ink },
  counterZero: { opacity: 0.85 },
  counterBtn: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  counterSign: { color: P.text, fontSize: 22, fontWeight: "700" },
  counterValue: { width: 22, textAlign: "center", color: P.pen, fontFamily: DISPLAY, fontSize: 19 },
  dim: { opacity: 0.3 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: P.line },
  switchText: { color: P.text, fontFamily: DISPLAY, fontSize: 17 },
  switchSub: { color: P.muted, fontSize: 13, marginTop: 1 },
  box: { width: 28, height: 28, borderWidth: 2.5, borderColor: P.ink, borderRadius: 4, backgroundColor: P.surface, alignItems: "center", justifyContent: "center" },
  tick: { color: P.accent, fontSize: 28, lineHeight: 30, fontWeight: "900", position: "absolute", top: -9, left: 1 },
});
