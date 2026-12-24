// Who sits at the table: a character with its face of the moment, you (an
// eye), or a person without a drawing (a paper card with the initial).
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { personaById } from "../ai/personas";
import { DISPLAY } from "./fonts";
import { P } from "./palette";
import { FACES, PEOPLE, PEOPLE_SMALL, YOU, YOU_SMALL, type Face } from "./people";

const COPIES = ["II", "III", "IV", "V", "VI", "VII", "VIII"];

/** "Hrabia II" → { base: "Hrabia", copy: "II" }; no number → copy "". */
export function splitCopy(name: string): { base: string; copy: string } {
  const i = name.lastIndexOf(" ");
  if (i > 0 && COPIES.includes(name.slice(i + 1))) return { base: name.slice(0, i), copy: name.slice(i + 1) };
  return { base: name, copy: "" };
}

/** Up to this size (dp) the small drawings are sharp on every phone. */
const SMALL_UP_TO = 44;

export function Portrait({
  name,
  persona,
  me,
  size,
  color = P.accent,
  face = "calm",
  live,
  style,
}: {
  name: string;
  /** A character's id; absent for people. */
  persona?: string | null;
  /** The person holding this phone. */
  me?: boolean;
  size: number;
  /** The seat's colour (the copy's number, a person's card). */
  color?: string;
  face?: Face;
  /** The face changes on the screen: every face is kept ready, so that none
   *  blinks while it is being decoded. */
  live?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  // "Hrabia II": Hrabia with a "II" badge (a copy at the table).
  const { base, copy } = splitCopy(name);
  const small = size <= SMALL_UP_TO;
  const known = persona ? personaById(persona) : undefined;
  const faces = known && !me ? (small ? PEOPLE_SMALL : PEOPLE)[known.id] : null;
  const src = me ? (small ? YOU_SMALL : YOU)[face === "bust" ? "shut" : "open"] : faces ? faces[face] : null;
  const badge = Math.max(16, Math.round(size * 0.34));
  return (
    <View style={[{ width: size, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {live && faces ? (
        FACES.map((f) => <Image key={f} source={faces[f]} style={[StyleSheet.absoluteFill, s.fill, f !== face && s.hidden]} resizeMode="contain" fadeDuration={0} />)
      ) : src !== null ? (
        <Image source={src} style={s.fill} resizeMode="contain" fadeDuration={0} />
      ) : (
        <View style={s.fill}>
          <View style={[s.card, { borderRadius: size * 0.14, borderBottomColor: color, borderBottomWidth: Math.max(3, size * 0.12) }]}>
            <Text style={[s.initial, { fontSize: size * 0.46, lineHeight: size * 0.58 }]} allowFontScaling={false}>
              {base.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        </View>
      )}
      {copy !== "" && !me && (
        <View style={[s.copy, { minWidth: badge, height: badge, borderRadius: badge / 2, borderColor: color }]}>
          <Text style={[s.copyText, { color, fontSize: Math.max(9, badge * 0.45) }]} allowFontScaling={false}>
            {copy}
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
  hidden: { opacity: 0 },
  card: { flex: 1, margin: "7%", backgroundColor: "#FCF6E9", borderWidth: 1.5, borderColor: "#1E1A18", alignItems: "center", justifyContent: "center", transform: [{ rotate: "-4deg" }] },
  initial: { color: "#1E1A18", fontFamily: DISPLAY, fontWeight: "normal", includeFontPadding: false, textAlign: "center" },
  copy: { position: "absolute", left: -4, bottom: -2, backgroundColor: P.bg, borderWidth: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  copyText: { fontWeight: "800" },
});
