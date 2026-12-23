// The trainer at the table: P(fura) and the chances of "Starczy" vs
// "Dobieram" for the current hand, computed in chunks from my view only.
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { chunkedEvaluator, type ChunkedEvaluator, type Evaluation } from "../ai/evaluate";
import { splitmix32 } from "../engine/rng";
import type { GameSnapshot } from "../game/TableGame";
import { useStrings } from "../i18n";
import { P } from "../ui/palette";

export const TRAINER_SAMPLES = 1500;

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** What the trainer shows for my current decision: the chances, "ask" (a free
 *  player: a hint waits for a tap), "locked" (today's hints are used up), or
 *  null (computing, not my turn, or nothing to decide). */
export type TrainerState = Evaluation | "ask" | "locked" | null;

/** A free player's daily hints: one is spent per decision, only when asked for. */
export interface HintGate {
  left: number;
  spend: () => boolean;
}

export function useTrainer(
  snap: GameSnapshot,
  enabled: boolean,
  { evaluatorFactory = chunkedEvaluator, gate }: { evaluatorFactory?: () => ChunkedEvaluator; gate?: HintGate } = {}
): { state: TrainerState; ask: () => void } {
  // Only real decisions (not a forced move, e.g. the bank drawing to 17).
  const key = enabled && snap.phase === "myTurn" && snap.view.legal.length > 1 ? `${snap.roundNo}:${snap.view.myHand.join(",")}` : null;
  const view = snap.view;
  const [ev, setEv] = useState<{ key: string; e: Evaluation } | null>(null);
  const evaluator = useRef<ChunkedEvaluator | null>(null);
  // The decision whose hint was asked for (and paid).
  const [asked, setAsked] = useState<string | null>(null);
  const open = key !== null && (!gate || asked === key);
  useEffect(() => {
    if (!key || !open) return;
    const e = (evaluator.current ??= evaluatorFactory());
    e.cancel();
    let seed = 0;
    for (const ch of key) seed = splitmix32(seed ^ ch.charCodeAt(0));
    void e
      .evaluate(view, { samples: TRAINER_SAMPLES, rng: { state: seed }, opponentModel: { standAt: 17 } }, (p) => setEv({ key, e: p }))
      .then((r) => r && setEv({ key, e: r }));
    return () => e.cancel();
    // `view` belongs to `key` (the same hand in the same round).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);
  // Two quick taps must not pay twice.
  const paid = useRef<string | null>(null);
  const ask = () => {
    if (!key || open || paid.current === key || !gate?.spend()) return;
    paid.current = key;
    setAsked(key);
  };
  const state: TrainerState = !key ? null : open ? (ev?.key === key ? ev.e : null) : gate!.left > 0 ? "ask" : "locked";
  return { state, ask };
}

function Bar({ label, value, best }: { label: string; value: number; best: boolean }) {
  return (
    <View style={s.barRow}>
      <Text style={[s.barLabel, best && { color: P.text, fontWeight: "800" }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{label}</Text>
      <View style={s.track}>
        <View style={[s.fill, { width: `${Math.round(value * 100)}%`, backgroundColor: best ? P.accent : P.feltMuted }]} />
      </View>
      <Text style={[s.barValue, best && { color: P.text }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{pct(value)}</Text>
    </View>
  );
}

export function TrainerPanel({
  evaluation,
  left = 0,
  onAsk,
  onMore,
}: {
  evaluation: TrainerState;
  /** Hints left today ("ask"). */
  left?: number;
  onAsk?: () => void;
  /** Locked: more hints (Oczko Pro). */
  onMore?: () => void;
}) {
  const str = useStrings();
  const t = str.table.trainer;
  if (evaluation === "ask")
    return (
      <Pressable style={[s.panel, s.ask]} onPress={onAsk} accessibilityRole="button" accessibilityLabel={`${t.ask}. ${t.askLeft(left)}`} testID="trainer-ask">
        <Text style={s.title}>{t.askLeft(left)}</Text>
        <Text style={s.askText}>{t.ask}</Text>
      </Pressable>
    );
  if (evaluation === "locked")
    return (
      <Pressable style={s.panel} onPress={onMore} accessibilityRole="button" accessibilityLabel={t.lockedLabel}>
        <Text style={s.title}>{t.lockedTitle}</Text>
        <Text style={s.bust}>{t.lockedMore}</Text>
      </Pressable>
    );
  if (!evaluation)
    return (
      <View style={s.panel} accessible accessibilityLabel={t.computingLabel}>
        <Text style={s.title}>{t.computing}</Text>
      </View>
    );
  const e = evaluation;
  const hitBest = e.best === "hit";
  return (
    <View
      style={s.panel}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={t.label(pct(e.bustIfHit), pct(e.winIfStand), pct(e.winIfHit), hitBest)}
    >
      <View style={s.head}>
        <Text style={s.title}>{t.title}</Text>
        <Text style={s.bust}>
          {t.bustChance}
          <Text style={{ color: P.danger, fontWeight: "800" }}>{pct(e.bustIfHit)}</Text>
        </Text>
      </View>
      <Bar label={str.table.actions.stand} value={e.winIfStand} best={!hitBest} />
      <Bar label={str.table.actions.hit} value={e.winIfHit} best={hitBest} />
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: "rgba(8,20,16,0.78)", borderColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, gap: 4 },
  ask: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 44 },
  askText: { color: P.accent, fontSize: 13, fontWeight: "800" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: P.feltText, fontSize: 12, fontWeight: "800" },
  bust: { color: P.feltText, fontSize: 11.5 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  barLabel: { width: 84, color: P.feltText, fontSize: 12 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  barValue: { width: 44, textAlign: "right", color: P.feltText, fontSize: 12, fontWeight: "700" },
});
