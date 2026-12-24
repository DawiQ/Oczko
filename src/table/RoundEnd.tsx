// The end of a round (who scores, every hand, the points so far) and the end
// of the match (podium, confetti, rematch).
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { GameSnapshot, SeatInfo } from "../game/TableGame";
import { useStrings, type Strings } from "../i18n";
import { Button3D } from "../ui/Button3D";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { Page, Ring, Squares } from "../ui/Paper";
import { Portrait } from "../ui/Portrait";
import { Tally } from "../ui/Tally";
import { endFace } from "./banter";
import { Bubble } from "./Bubble";
import { CardRow } from "./CardRow";
import { Confetti } from "./Effects";
import { headline } from "./texts";

type Outcome = { points: number; text: string; tone: "won" | "bust" | "none" };

function outcome(snap: GameSnapshot, seat: SeatInfo, s: Strings): Outcome {
  const points = snap.result?.points[seat.seat] ?? 0;
  if (points > 0) return { points, text: `+${points}`, tone: "won" };
  if (seat.value?.bust) return { points, text: s.table.roundEnd.bust, tone: "bust" };
  const duel = snap.result?.duels?.find((d) => d.seat === seat.seat);
  if (duel?.winner === "none") return { points, text: s.table.roundEnd.draw, tone: "none" };
  return { points, text: "—", tone: "none" };
}

/** The scores of the match as in the notebook: strokes and the number. */
export function ScoreList({ snap }: { snap: GameSnapshot }) {
  const str = useStrings();
  const order = [...snap.seats].sort((a, b) => b.score - a.score);
  return (
    <View accessible accessibilityLabel={str.table.roundEnd.scores(order, snap.target)}>
      {order.map((x) => (
        <View key={x.seat} style={s.scoreRow}>
          <Text style={s.scoreName} numberOfLines={1}>
            {x.name}
          </Text>
          <Tally n={x.score} height={18} maxWidth={130} />
          <Text style={s.score}>{x.score}</Text>
        </View>
      ))}
    </View>
  );
}

/** Who has the last word, in the table's language. */
export interface Quote {
  seat: number;
  text: string;
}

/** The speaker leans over the panel's edge: head size, how much of it hides. */
const SPEAKER = 84;
const SPEAKER_IN = 4;

export function RoundEndPanel({
  snap,
  quote,
  onNext,
  onReplay,
  reduceMotion = false,
}: {
  snap: GameSnapshot;
  quote?: Quote | null;
  /** Absent at a Wi‑Fi guest's table: the host deals. */
  onNext?: () => void;
  onReplay?: () => void;
  reduceMotion?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const str = useStrings();
  const t = str.table.roundEnd;
  const h = headline(snap, str);
  const order = snap.view.bank === null ? snap.seats : [...snap.seats.filter((x) => !x.isBank), ...snap.seats.filter((x) => x.isBank)];
  const speaker = quote ? snap.seats[quote.seat] : null;
  const tight = order.length > 5;
  return (
    <View style={[s.panel, { paddingBottom: insets.bottom + 14, maxHeight: window.height - insets.top - (speaker ? SPEAKER : 8) }]} accessibilityViewIsModal>
      {speaker && (
        <View style={s.speaker} pointerEvents="none">
          <Bubble key={snap.roundNo} text={quote!.text} tail="right" reduceMotion={reduceMotion} style={s.speakerBubble} />
          <Portrait name={speaker.name} persona={speaker.persona} size={SPEAKER} color={speaker.color} face="win" />
        </View>
      )}
      {/* A page of the notebook, over the speaker's shoulders. */}
      <View style={s.page}>
        <Squares margin={MARGIN} />
      </View>
      <Text style={s.title} accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
        {h.title}
      </Text>
      <View style={s.subRow}>
        <Text style={[s.sub, { flex: 1 }]}>{h.sub}</Text>
        <Text style={s.sub}>{str.table.pointsTo(snap.target)}</Text>
      </View>
      <ScrollView style={{ flexShrink: 1 }}>
        {order.map((x) => {
          const o = outcome(snap, x, str);
          // Pontoon / five cards: why a lower total wins.
          const special = x.value?.special ? str.table.specials[x.value.special] : null;
          return (
            <View key={x.seat} style={[s.row, tight && s.rowTight]} accessible accessibilityLabel={t.row(x.name, x.isBank, x.value, special ? `${special}, ${o.text}` : o.text)}>
              <Portrait name={x.name} persona={x.persona} me={x.seat === snap.me} size={tight ? 40 : 46} color={x.color} face={endFace(snap, x.seat)} />
              <View style={s.who}>
                <Text style={s.whoText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {t.who(x.name, x.isBank)}
                </Text>
                {special ? (
                  <Text style={s.special} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {special}
                  </Text>
                ) : null}
                <Tally n={x.score} height={15} maxWidth={76} />
              </View>
              <CardRow cards={x.hand ?? []} />
              <View style={s.result}>
                <View style={s.total}>
                  <Text style={[s.totalText, o.tone === "bust" && s.totalBust]} maxFontSizeMultiplier={1.2}>
                    {x.value?.persian ? str.table.persianShort : x.value?.total ?? ""}
                  </Text>
                  {o.tone === "won" && <Ring out={1} />}
                </View>
                {/* One point needs no words: the ring is enough. */}
                {(o.points > 1 || o.text === t.draw || o.tone === "bust") && (
                  <Text style={[s.note, o.points > 1 && s.noteWon]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {o.text}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={{ gap: 10, marginTop: 14 }}>
        {snap.canReplay && onReplay && <Button3D label={t.replay} tone="plain" height={46} onPress={onReplay} />}
        {onNext ? (
          <Button3D label={t.next} big onPress={onNext} testID="next-round" />
        ) : (
          <Text style={s.wait} accessibilityLiveRegion="polite">
            {t.hostDeals}
          </Text>
        )}
      </View>
    </View>
  );
}

export function MatchEndPanel({
  snap,
  onRematch,
  onNewGame,
  onExit,
  onReplay,
  reduceMotion,
  quote,
  newBadges = [],
}: {
  snap: GameSnapshot;
  quote?: Quote | null;
  /** Badges earned in this match (names and descriptions). */
  newBadges?: { name: string; desc: string }[];
  /** Absent at a Wi‑Fi guest's table (the host decides). */
  onRematch?: () => void;
  onNewGame?: () => void;
  onExit: () => void;
  onReplay?: () => void;
  reduceMotion: boolean;
}) {
  const insets = useSafeAreaInsets();
  const str = useStrings();
  const t = str.table.matchEnd;
  const h = headline(snap, str);
  const ranked = [...snap.seats].sort((a, b) => b.score - a.score);
  const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean) as SeatInfo[];
  // "1 runda" can end in a draw: whoever scored has something to celebrate.
  const won = snap.winner === snap.me || (snap.winner === null && (snap.result?.points[snap.me] ?? 0) > 0);
  const speaker = quote ? podium.findIndex((x) => x.seat === quote.seat) : -1;
  /** Equal points share a place. */
  const placeOf = (x: SeatInfo) => 1 + ranked.filter((y) => y.score > x.score).length;
  return (
    <View style={[s.full, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
      <Page margin={MARGIN} />
      {won && <Confetti reduceMotion={reduceMotion} count={34} />}
      <ScrollView style={s.fill1} contentContainerStyle={s.endContent} showsVerticalScrollIndicator={false}>
        <Text style={s.subTop}>{h.sub}</Text>
        <Text style={s.big} accessibilityRole="header" accessibilityLiveRegion="polite">
          {h.title}
        </Text>
        {speaker >= 0 && (
          <View style={[s.endBubble, { width: podium.length * (STEP + STEP_GAP) - STEP_GAP }]}>
            <Bubble text={quote!.text} tail="down" tailAt={speaker * (STEP + STEP_GAP) + STEP / 2} within={podium.length * (STEP + STEP_GAP) - STEP_GAP} reduceMotion={reduceMotion} />
          </View>
        )}
        <View style={[s.podium, speaker >= 0 && { marginTop: 12 }]}>
          {podium.map((x) => {
            const place = placeOf(x);
            const top = place === 1;
            return (
              <View key={x.seat} style={s.step} accessible accessibilityLabel={t.placeA11y(place, x.name, x.score)}>
                {top && <Text style={s.crown}>★</Text>}
                <Portrait name={x.name} persona={x.persona} me={x.seat === snap.me} size={top ? 92 : 72} color={x.color} face={endFace(snap, x.seat)} />
                <Text style={s.stepName} numberOfLines={1}>
                  {x.name}
                </Text>
                <View style={[s.block, { height: top ? 120 : place === 2 ? 88 : 66 }, top && { backgroundColor: P.ochre }]}>
                  <Text style={s.blockScore}>{x.score}</Text>
                  <Text style={s.blockPlace}>{t.place(place)}</Text>
                </View>
              </View>
            );
          })}
        </View>
        {newBadges.map((b) => (
          <View key={b.name} style={s.newBadge} accessible accessibilityLabel={t.badgeA11y(b.name, b.desc)}>
            <Text style={s.newBadgeIcon}>★</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.newBadgeTitle}>{t.badge(b.name)}</Text>
              <Text style={s.newBadgeDesc}>{b.desc}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ gap: 10, width: "100%", paddingTop: 10 }}>
        {snap.canReplay && onReplay && <Button3D label={str.table.roundEnd.replay} tone="plain" height={46} onPress={onReplay} />}
        {onRematch && <Button3D label={t.rematch} big onPress={onRematch} testID="rematch" accessibilityHint={t.rematchHint} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {onNewGame && <Button3D label={t.newGame} tone="plain" height={46} onPress={onNewGame} style={{ flex: 1 }} />}
          <Button3D label={t.lobby} tone="plain" height={46} onPress={onExit} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

/** The podium's steps, px. */
const STEP = 100;
const STEP_GAP = 6;
/** The page's red margin, px from the left. */
const MARGIN = 22;

const s = StyleSheet.create({
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, paddingLeft: MARGIN + 10, paddingRight: 14, paddingTop: 14, zIndex: 40, elevation: 40 },
  page: { ...StyleSheet.absoluteFill, backgroundColor: P.bg, borderTopWidth: 4, borderTopColor: P.ink, overflow: "hidden" },
  /** On the right: the menu button stays in sight over a tall panel. */
  speaker: { position: "absolute", left: 60, right: 16, top: SPEAKER_IN - SPEAKER, height: SPEAKER, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 12 },
  speakerBubble: { flexShrink: 1, marginBottom: 14 },
  title: { color: P.text, fontFamily: DISPLAY, fontSize: 26, lineHeight: 30 },
  subRow: { flexDirection: "row", gap: 10, marginBottom: 4 },
  sub: { color: P.muted, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 58, borderBottomWidth: 1.5, borderBottomColor: "rgba(43,76,155,0.25)" },
  rowTight: { minHeight: 50 },
  who: { width: 78, gap: 1, alignItems: "flex-start" },
  whoText: { color: P.text, fontFamily: DISPLAY, fontSize: 16, lineHeight: 19 },
  special: { color: P.accent, fontSize: 12, fontWeight: "700" },
  result: { width: 56, alignItems: "center" },
  total: { minWidth: 50, paddingHorizontal: 6, paddingVertical: 1, alignItems: "center" },
  totalText: { color: P.pen, fontFamily: DISPLAY, fontSize: 24, lineHeight: 29 },
  totalBust: { color: P.muted, textDecorationLine: "line-through" },
  note: { color: P.muted, fontSize: 12, lineHeight: 14 },
  noteWon: { color: P.accent, fontFamily: DISPLAY, fontSize: 14 },
  wait: { color: P.muted, fontSize: 15, textAlign: "center", paddingVertical: 14 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
  scoreName: { flex: 1, color: P.text, fontFamily: DISPLAY, fontSize: 16 },
  score: { width: 26, textAlign: "right", color: P.pen, fontFamily: DISPLAY, fontSize: 17 },
  full: { ...StyleSheet.absoluteFill, backgroundColor: P.bg, alignItems: "center", paddingLeft: MARGIN + 10, paddingRight: 14, zIndex: 50, elevation: 50 },
  fill1: { flex: 1, alignSelf: "stretch" },
  endContent: { alignItems: "center", paddingBottom: 10 },
  subTop: { color: P.muted, fontSize: 14 },
  big: { color: P.text, fontFamily: DISPLAY, fontSize: 32, lineHeight: 37, textAlign: "center", marginTop: 4 },
  endBubble: { marginTop: 18 },
  podium: { flexDirection: "row", alignItems: "flex-end", gap: STEP_GAP, marginTop: 30 },
  step: { width: STEP, alignItems: "center", gap: 3 },
  crown: { color: P.accent, fontSize: 26, marginBottom: -4 },
  stepName: { color: P.text, fontFamily: DISPLAY, fontSize: 16 },
  block: { width: "100%", backgroundColor: P.cream, borderWidth: 2.5, borderBottomWidth: 0, borderColor: P.ink, alignItems: "center", justifyContent: "center" },
  blockScore: { color: P.ink, fontFamily: DISPLAY, fontSize: 30, lineHeight: 34 },
  blockPlace: { color: P.ink, fontSize: 12.5, fontWeight: "600" },
  newBadge: { flexDirection: "row", alignItems: "center", gap: 10, width: "100%", backgroundColor: P.surface, borderColor: P.ink, borderWidth: 2, borderRadius: 9, padding: 10, marginTop: 14 },
  newBadgeIcon: { color: P.accent, fontSize: 22 },
  newBadgeTitle: { color: P.text, fontFamily: DISPLAY, fontSize: 16 },
  newBadgeDesc: { color: P.muted, fontSize: 13 },
});
