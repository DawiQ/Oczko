// A rival at the table: the head against the wall (`SeatHead`) and, on the
// cloth in front of it, the cards (backs, or faces once shown), the name, the
// score in pen strokes and the status (`SeatFront`).
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import type { SeatInfo } from "../game/TableGame";
import { useStrings } from "../i18n";
import { pl, type Strings } from "../i18n/pl";
import { CARD_DIM, CardBack, CardFace } from "../ui/cards";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import type { Face } from "../ui/people";
import { Portrait } from "../ui/Portrait";
import { Tally } from "../ui/Tally";
import { cardMargin, type SeatPlace } from "./layout";
import { statusLabel } from "./texts";

/** A card that flips into view (scaleX 0 → 1) when it appears. */
export function FlipIn({ children, delay = 0, reduceMotion }: { children: React.ReactNode; delay?: number; reduceMotion: boolean }) {
  const v = useState(() => new Animated.Value(reduceMotion ? 1 : 0))[0];
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration: 220, delay, useNativeDriver: true }).start();
  }, [v, delay, reduceMotion]);
  return <Animated.View style={{ transform: [{ scaleX: v }], opacity: v }}>{children}</Animated.View>;
}

/** The score: a "pop" and a "+N" flying up when it grows. */
export function ScorePop({ value, children, reduceMotion }: { value: number; children: React.ReactNode; reduceMotion: boolean }) {
  const s = useState(() => new Animated.Value(1))[0];
  const fly = useState(() => new Animated.Value(1))[0];
  const [prev, setPrev] = useState(value);
  const [gain, setGain] = useState(0);
  if (value !== prev) {
    // Derived during render: remember the gain for the "+N" label.
    setGain(value > prev ? value - prev : 0);
    setPrev(value);
  }
  useEffect(() => {
    if (gain <= 0 || reduceMotion) return;
    s.setValue(1.6);
    fly.setValue(0);
    Animated.parallel([
      Animated.spring(s, { toValue: 1, friction: 4, useNativeDriver: true }),
      Animated.timing(fly, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]).start();
  }, [gain, value, s, fly, reduceMotion]);
  return (
    <View>
      <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>
      {gain > 0 && !reduceMotion && (
        <Animated.Text
          style={[
            ps.plus,
            { opacity: fly.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }] },
          ]}
          accessibilityElementsHidden
        >
          {`+${gain}`}
        </Animated.Text>
      )}
    </View>
  );
}

const ps = StyleSheet.create({
  plus: { position: "absolute", top: -8, left: -10, right: -10, textAlign: "center", color: P.accent, fontFamily: DISPLAY, fontSize: 18 },
});

export function seatA11y(seat: SeatInfo, s: Strings = pl): string {
  const t = s.table.seat;
  const parts = [seat.name, s.common.cards(seat.cards)];
  const st = statusLabel(seat, s);
  if (st) parts.push(st);
  if (seat.value && !seat.value.persian) parts.push(seat.value.bust ? t.bust(seat.value.total) : t.total(seat.value.total));
  if (seat.value?.special) parts.push(s.table.specials[seat.value.special]);
  if (seat.isBank) parts.push(t.bank);
  if (seat.isDealer) parts.push(t.dealer);
  parts.push(s.common.points(seat.score));
  return parts.join(", ");
}

export function SeatHead({ seat, place, face, hidden }: { seat: SeatInfo; place: SeatPlace; face: Face; hidden?: boolean }) {
  const str = useStrings();
  return (
    <View style={[s.head, { left: place.x - place.head / 2, top: place.top, zIndex: place.raised ? 1 : 2 }, hidden && s.hidden]} pointerEvents="none">
      <Portrait name={seat.name} persona={seat.persona} size={place.head} color={seat.color} face={face} live />
      {seat.isBank && (
        // A place card on the table's edge.
        <View style={s.bank}>
          <Text style={s.bankText} allowFontScaling={false}>
            {str.table.seat.bankMark}
          </Text>
        </View>
      )}
    </View>
  );
}

export function SeatFront({ seat, place, compact, reduceMotion, hidden }: { seat: SeatInfo; place: SeatPlace; compact: boolean; reduceMotion: boolean; hidden?: boolean }) {
  const str = useStrings();
  const { left, width, top } = place.front;
  const shown = seat.hand;
  const bust = seat.status === "bust" && !seat.thinking;
  const count = shown?.length ?? seat.cards;
  const margin = cardMargin(count, CARD_DIM.sm.w, width, shown ? 6 : 14);
  const strip = shown && shown.length > 1 ? CARD_DIM.sm.w + margin : undefined;
  // The total once the cards are shown; until then what the rival says.
  const v = seat.value;
  const status = bust || seat.persian || !v ? statusLabel(seat, str) : v.special ? `${v.total} · ${str.table.specials[v.special]}` : String(v.total);
  const gold = seat.persian || seat.status === "stood" || seat.status === "maxed";
  const dealer = seat.isDealer && !seat.isBank && (
    <View style={s.dealer}>
      <Text style={s.dealerText} allowFontScaling={false}>
        {str.table.seat.dealerMark}
      </Text>
    </View>
  );
  return (
    <View style={[s.front, { left, width, top }, hidden && s.hidden]} accessible accessibilityLabel={seatA11y(seat, str)}>
      <View style={s.cards}>
        {shown
          ? shown.map((c, i) => (
              <View key={c} style={{ marginLeft: i ? margin : 0 }}>
                <FlipIn delay={i * 60} reduceMotion={reduceMotion}>
                  <CardFace card={c} size="sm" strip={strip} />
                </FlipIn>
              </View>
            ))
          : Array.from({ length: seat.cards }, (_, i) => (
              <View key={i} style={{ marginLeft: i ? margin : 0 }}>
                <FlipIn reduceMotion={reduceMotion}>
                  <CardBack size="sm" />
                </FlipIn>
              </View>
            ))}
        {/* Little room for the name: the mark lies by the cards. */}
        {compact && dealer && <View style={[s.dealerAside, { left: (width - CARD_DIM.sm.w - Math.max(0, count - 1) * (CARD_DIM.sm.w + margin)) / 2 - 11 }]}>{dealer}</View>}
        {bust ? (
          <View style={s.stamp}>
            <Text style={s.stampText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2}>
              {status}
            </Text>
          </View>
        ) : compact && status ? (
          <View style={s.chip}>
            <Text style={[s.chipText, gold && { color: P.clothGold }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.2}>
              {status}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={compact ? s.nameLine : s.nameLines}>
        <View style={s.nameRow}>
          {!compact && dealer}
          <Text style={[s.name, compact && s.nameSm]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.2}>
            {seat.name}
          </Text>
        </View>
        <ScorePop value={seat.score} reduceMotion={reduceMotion}>
          <Tally n={seat.score} height={compact ? 13 : 16} maxWidth={compact ? width * 0.42 : width} color={P.clothText} />
        </ScorePop>
      </View>
      {!compact && !bust && status ? (
        <Text style={[s.status, gold && { color: P.clothGold }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>
          {status}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  hidden: { opacity: 0 },
  head: { position: "absolute", alignItems: "center" },
  bank: { position: "absolute", bottom: 5, backgroundColor: P.ochre, borderColor: P.ink, borderWidth: 2, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, transform: [{ rotate: "-3deg" }] },
  bankText: { color: P.ink, fontFamily: DISPLAY, fontSize: 12, lineHeight: 15, includeFontPadding: false },
  front: { position: "absolute", alignItems: "center", zIndex: 4 },
  cards: { flexDirection: "row", height: CARD_DIM.sm.h, alignItems: "center", justifyContent: "center", alignSelf: "stretch" },
  stamp: { position: "absolute", top: 18, maxWidth: "104%", backgroundColor: P.accent, borderColor: P.ink, borderWidth: 2, paddingHorizontal: 7, paddingVertical: 1, transform: [{ rotate: "-9deg" }], elevation: 6, zIndex: 6 },
  stampText: { color: P.paper, fontFamily: DISPLAY, fontSize: 15, lineHeight: 19 },
  chip: { position: "absolute", bottom: -4, maxWidth: "100%", backgroundColor: "rgba(20,14,12,0.86)", borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, elevation: 6, zIndex: 6 },
  chipText: { color: P.clothText, fontSize: 12, fontWeight: "600" },
  nameLines: { alignItems: "center", marginTop: 3, maxWidth: "100%" },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, maxWidth: "100%" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  dealer: { width: 17, height: 17, borderRadius: 9, backgroundColor: P.paper, alignItems: "center", justifyContent: "center" },
  dealerAside: { position: "absolute", bottom: -3, elevation: 7, zIndex: 7 },
  dealerText: { color: P.ink, fontFamily: DISPLAY, fontSize: 11, lineHeight: 14, includeFontPadding: false },
  name: { color: P.clothText, fontFamily: DISPLAY, fontSize: 16, lineHeight: 19, flexShrink: 1 },
  nameSm: { fontSize: 13.5, lineHeight: 17 },
  status: { color: P.clothSoft, fontSize: 12.5, lineHeight: 15, fontWeight: "600" },
});
