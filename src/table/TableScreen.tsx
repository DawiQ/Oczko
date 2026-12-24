// The table (layout: docs/mockups, screens 4–8): the rivals round the felt,
// my hand as a fan at the bottom, "Dobieram" / "Starczy" on the wooden rail,
// the round's end and the match's end. Works on any `TableGame` (local game,
// Wi‑Fi host or guest) and sees only its snapshot.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BackHandler, Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cardOf, type Card } from "../engine/cards";
import type { RoundEvent } from "../engine/round";
import type { GameSnapshot, TableGame } from "../game/TableGame";
import { useStrings, type Strings } from "../i18n";
import { RulesScreen } from "../info/RulesScreen";
import type { KV } from "../storage/kv";
import { covered, useAnnounce } from "../ui/a11y";
import { ART } from "../ui/art";
import { BottomSheet } from "../ui/BottomSheet";
import { Button3D } from "../ui/Button3D";
import { CardBack } from "../ui/cards";
import { useConfirm } from "../ui/Dialog";
import { Felt } from "../ui/lookStyle";
import { DISPLAY } from "../ui/fonts";
import { haptic } from "../ui/haptics";
import { useReduceMotion } from "../ui/motion";
import { P } from "../ui/palette";
import { playSound } from "../ui/sound";
import { faceOf, lastWord, seenOf } from "./banter";
import { Bubble } from "./Bubble";
import { FuraStamp, PersianOverlay } from "./Effects";
import { Hand } from "./Hand";
import { hintFor, hintText, loadHints, saveHints, type HintId } from "./hints";
import { bubbleSpot, captionWidth, handRoom, handSize, headSize, isLow, middleOf, opponentsOf, seatSize, seatSpots, seatWidth } from "./layout";
import { OpponentSeat, ScorePop } from "./OpponentSeat";
import { MatchEndPanel, RoundEndPanel, ScoreBars } from "./RoundEnd";
import { caption } from "./texts";
import { useBanter } from "./useBanter";

const ACES = [cardOf(14, 0), cardOf(14, 3)];

function modeLine(snap: GameSnapshot, s: Strings): string {
  const t = s.table.top;
  const mode = snap.rules.mode === "bank" ? t.bank : t.family;
  if (snap.mode === "single") return t.single(mode);
  if (snap.mode === "training") return t.training(mode);
  return t.match(mode, snap.target);
}

/** Sounds and haptics for new events. */
function feedback(e: RoundEvent, s: GameSnapshot): void {
  const mine = "seat" in e && e.seat === s.me;
  switch (e.t) {
    case "hit":
      playSound("hit");
      if (mine) haptic.hit();
      break;
    case "stand":
      playSound("stand");
      if (mine) haptic.stand();
      break;
    case "bust":
      playSound("bust");
      if (mine) haptic.bust();
      break;
    case "persian":
      playSound("persian");
      haptic.win();
      break;
    case "reveal":
      playSound("hit");
      break;
    case "result":
      if ((e.result.points[s.me] ?? 0) > 0) {
        playSound("win");
        haptic.win();
      }
      break;
    default:
      break;
  }
}

export function TableScreen({
  game,
  kv,
  onExit,
  onNewGame,
  onRules,
  onGiveUp,
  trainer,
  recommend,
  allowed,
  coach,
  endPanel,
  newBadges,
  guest,
  banner,
  menuExtra,
  banter: say = true,
}: {
  game: TableGame;
  kv: KV;
  /** Back to the lobby (the game stays saved). */
  onExit: () => void;
  onNewGame: () => void;
  /** The rules on their own screen; absent (Wi‑Fi, the tutorial): over the table. */
  onRules?: () => void;
  /** The match is given up (the save is removed); then `onExit`. */
  onGiveUp?: () => void;
  /** The trainer's panel above the hand (Etap 7). */
  trainer?: (s: GameSnapshot) => ReactNode;
  /** The button the trainer recommends. */
  recommend?: "hit" | "stand" | null;
  /** Tutorial: only these moves are allowed, with a coach's line. */
  allowed?: ("hit" | "stand")[];
  coach?: string | null;
  /** Replaces the match-end panel (tutorial). */
  endPanel?: ReactNode;
  /** Badges earned in this match (shown at its end). */
  newBadges?: { name: string; desc: string }[];
  /** A Wi‑Fi guest: the host deals the next round and decides on a rematch. */
  guest?: boolean;
  /** Shown over the top of the felt (Wi‑Fi: connection, away players, time). */
  banner?: ReactNode;
  /** More menu rows (Wi‑Fi: quick reactions). */
  menuExtra?: ReactNode;
  /** The rivals' remarks in bubbles (the setting; their faces always react). */
  banter?: boolean;
}) {
  const snap = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const str = useStrings();
  const t = str.table;
  const insets = useSafeAreaInsets();
  const confirm = useConfirm();
  const reduceMotion = useReduceMotion();
  const [felt, setFelt] = useState({ w: 360, h: 460, y: 90 });
  const [menu, setMenu] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [seen, setSeen] = useState<HintId[] | null>(null);

  // --- feedback for new events -------------------------------------------------
  // Events already there when the table opens (a resumed game) are not replayed.
  const [mountId] = useState(() => (snap.lastEvents.length ? snap.lastEvents[snap.lastEvents.length - 1].id : 0));
  const lastId = useRef(mountId);
  useEffect(() => {
    for (const { id, event } of snap.lastEvents) {
      if (id <= lastId.current) continue;
      lastId.current = id;
      feedback(event, snap);
    }
  }, [snap]);
  // "Perskie oczko!" stays up until it is over, whatever happens at the table
  // meanwhile (the next move replaces `lastEvents`).
  const [persian, setPersian] = useState<{ name: string | null; aces: Card[] } | null>(null);
  const [persianId, setPersianId] = useState(mountId);
  const persianEv = [...snap.lastEvents].reverse().find((e) => e.event.t === "persian");
  if (persianEv && persianEv.event.t === "persian" && persianEv.id > persianId) {
    const { seat } = persianEv.event;
    const mine = seat === snap.me;
    setPersianId(persianEv.id);
    setPersian({ name: mine ? null : snap.seats[seat].name, aces: mine && snap.view.myHand.length === 2 ? snap.view.myHand : ACES });
  }
  // The rivals' faces and remarks, from what this table shows.
  const table = useMemo(() => seenOf(snap), [snap]);
  const { banter, talk, salt } = useBanter(table, say);
  const closePersian = useCallback(() => {
    setPersian(null);
    banter.persianShown();
  }, [banter]);
  const word = say && snap.result ? lastWord(snap, salt) : null;
  const quote = word ? { seat: word.seat, text: str.personas[snap.seats[word.seat].persona!].says[word.line] } : null;
  const prevPhase = useRef(snap.phase);
  const prevRound = useRef(snap.roundNo);
  useEffect(() => {
    if (snap.phase === "myTurn" && prevPhase.current !== "myTurn") {
      playSound("turn");
      haptic.turn();
    }
    if (snap.phase === "matchEnd" && prevPhase.current !== "matchEnd") playSound("end");
    if (snap.roundNo !== prevRound.current || (snap.phase === "dealing" && prevPhase.current !== "dealing")) playSound("deal");
    prevPhase.current = snap.phase;
    prevRound.current = snap.roundNo;
  }, [snap.phase, snap.roundNo]);

  // --- one-time tips --------------------------------------------------------------
  useEffect(() => {
    let alive = true;
    loadHints(kv).then((h) => alive && setSeen(h));
    return () => {
      alive = false;
    };
  }, [kv]);
  const hint = seen && !persian && !coach ? hintFor(snap, seen) : null;
  const dismissHint = useCallback(() => {
    if (!hint || !seen) return;
    const next = [...seen, hint];
    setSeen(next);
    void saveHints(kv, next);
  }, [hint, seen, kv]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height, y } = e.nativeEvent.layout;
    if (width !== felt.w || height !== felt.h || y !== felt.y) setFelt({ w: width, h: height, y });
  };

  const me = snap.seats[snap.me];
  const opp = opponentsOf(snap.seats.length, snap.me);
  const spots = seatSpots(opp.length, felt.h);
  const size = seatSize(opp.length);
  const seatW = seatWidth(opp.length, felt.w);
  const head = headSize(opp.length, felt.h);
  const said = talk.said;
  // (A guest back over Wi‑Fi may take the seat over from a bot in mid-sentence.)
  const speaker = said ? snap.seats[said.seat]?.persona : null;
  const bubble = said && speaker ? bubbleSpot(opp.indexOf(said.seat), opp.length, felt.w, felt.h) : null;
  const middle = middleOf(opp.length, felt.h);
  const myTurn = snap.phase === "myTurn";
  const canHit = myTurn && snap.view.legal.includes("hit") && (!allowed || allowed.includes("hit"));
  const canStand = myTurn && snap.view.legal.includes("stand") && (!allowed || allowed.includes("stand"));
  const at21 = myTurn && snap.view.myValue.total === 21;
  // Without a suggestion (21, the trainer, the tutorial) both moves look the same.
  const advice = recommend ?? (at21 ? "stand" : null);
  const tone = (move: "hit" | "stand") => (advice === null ? "plain" : advice === move ? "accent" : "dark");
  // A panel for one thing at a time: the coach, a tip, the trainer.
  const trainerPanel = !coach && !hint && myTurn && snap.view.legal.length > 1 ? trainer?.(snap) : null;
  const line = caption(snap, str);
  useAnnounce(line);
  const ended = snap.phase === "roundEnd" || snap.phase === "matchEnd";

  // Android back closes the rules lying over the table first.
  useEffect(() => {
    if (!rulesOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setRulesOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [rulesOpen]);

  const giveUp = async () => {
    setMenu(false);
    if (await confirm({ title: t.menu.giveUpTitle, message: t.menu.giveUpMessage, confirmText: t.menu.giveUpConfirm, destructive: true })) {
      game.abandon();
      onGiveUp?.();
      onExit();
    }
  };

  return (
    <View style={s.screen}>
      <View style={s.table} {...covered(menu || rulesOpen || persian !== null || snap.phase === "matchEnd")}>
        <View style={[s.top, { paddingTop: insets.top + 6 }]}>
          <Image source={ART.woodTop} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Pressable style={s.bandBtn} onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel={t.top.menu} hitSlop={4}>
            <Image source={ART.iconMenu} style={s.bandIcon} />
          </Pressable>
          <View style={s.titleBox}>
            <Text style={s.title} accessibilityRole="header">
              {t.top.round(snap.roundNo)}
            </Text>
            <Text style={s.subtitle}>{modeLine(snap, str)}</Text>
          </View>
          <View style={s.bandBtn} accessible accessibilityLabel={t.top.myScore(me.score, snap.target)}>
            <ScorePop value={me.score} reduceMotion={reduceMotion}>
              <Text style={s.myScore}>{me.score}</Text>
            </ScorePop>
          </View>
        </View>

        {/* The round's end covers the felt and the buttons; the menu above it stays in reach. */}
        <View style={s.felt} onLayout={onLayout} {...covered(ended)}>
          <Felt resizeMode="cover" />
          {banner ? <View style={s.banner}>{banner}</View> : null}
          {opp.map((seat, i) => (
            <View
              key={seat}
              // Whoever has the last word leans over the round's end instead.
              style={[s.seatSpot, { width: seatW, left: spots[i].x * felt.w - seatW / 2, top: spots[i].top }, ended && quote?.seat === seat && s.away]}
            >
              <OpponentSeat seat={snap.seats[seat]} size={size} head={head} width={seatW} face={faceOf(table.seats[seat], talk)} reduceMotion={reduceMotion} />
            </View>
          ))}

          <View style={[s.stock, isLow(felt.h) && s.stockLow, { top: middle.stock }]} accessible accessibilityLabel={t.stock(snap.view.stockLeft)}>
            {[0, 1, 2].map((i) => (
              <CardBack key={i} size={isLow(felt.h) ? "sm" : "md"} style={[s.stockCard, { left: i * 1.5, top: -i * 1.5 }]} />
            ))}
          </View>

          {/* Under the stock: what is going on, and one panel (never over one another). */}
          <View style={[s.middle, { top: middle.caption, bottom: handRoom(felt.h) }]} pointerEvents="box-none">
            <Text style={[s.caption, { maxWidth: captionWidth(opp.length, felt.w, felt.h) }]} accessibilityLiveRegion="polite" numberOfLines={2} maxFontSizeMultiplier={1.4}>
              {line}
            </Text>
            {coach ? (
              <View style={[s.tip, s.coach]} accessibilityLiveRegion="polite">
                <Text style={s.tipText}>{coach}</Text>
              </View>
            ) : hint ? (
              <View style={s.tip} accessibilityLiveRegion="polite">
                <Text style={s.tipText}>{hintText(hint, str)}</Text>
                <Pressable onPress={dismissHint} style={s.tipBtn} accessibilityRole="button" accessibilityLabel={t.hintOkLabel}>
                  <Text style={s.tipBtnText}>{t.hintOk}</Text>
                </Pressable>
              </View>
            ) : trainerPanel ? (
              <View style={s.trainer}>{trainerPanel}</View>
            ) : null}
          </View>

          {ended && <View style={s.shade} pointerEvents="none" />}

          <View style={s.handBox}>
            <Hand cards={me.hand ?? []} value={snap.view.myValue} reduceMotion={reduceMotion} highlight={at21} size={handSize(felt.h, me.hand?.length)} />
            {me.status === "bust" && <FuraStamp key={`bust-${snap.roundNo}`} reduceMotion={reduceMotion} />}
          </View>
        </View>

        {/* One remark at a time, over the felt and the rail above it. Not read out:
            the caption already tells what happens. */}
        {said && speaker && bubble && (
          <View
            key={said.id}
            style={[s.bubble, { left: bubble.left, width: bubble.width }, bubble.place === "above" ? { top: felt.y + bubble.y - 200, height: 200, justifyContent: "flex-end" } : { top: felt.y + bubble.y }]}
            pointerEvents="none"
          >
            <Bubble
              text={str.personas[speaker].says[said.line]}
              tail={typeof bubble.tail === "number" ? "down" : bubble.tail}
              tailAt={typeof bubble.tail === "number" ? bubble.tail : undefined}
              within={bubble.width}
              reduceMotion={reduceMotion}
            />
          </View>
        )}

        <View style={[s.bottom, { paddingBottom: insets.bottom + 10 }]} {...covered(ended)}>
          <Image source={ART.woodBottom} style={StyleSheet.absoluteFill} resizeMode="cover" />
          {myTurn ? (
            <>
              <Button3D
                label={t.actions.hit}
                tone={tone("hit")}
                disabled={!canHit}
                onPress={() => game.hit()}
                style={s.btn}
                big
                testID="hit"
                accessibilityHint={t.actions.hitHint}
              />
              <Button3D
                label={t.actions.stand}
                tone={tone("stand")}
                disabled={!canStand}
                onPress={() => game.stand()}
                style={s.btn}
                big
                testID="stand"
                accessibilityHint={t.actions.standHint}
              />
            </>
          ) : (
            <>
              <Button3D label={t.actions.hit} tone="off" disabled style={s.btn} big />
              {snap.canSkip ? (
                <Button3D label={t.actions.skip} tone="dark" onPress={() => (banter.mute(), game.skipToEnd())} style={s.btn} big testID="skip" accessibilityHint={t.actions.skipHint} />
              ) : (
                <Button3D label={t.actions.stand} tone="off" disabled style={s.btn} big />
              )}
            </>
          )}
        </View>
      </View>

      <View style={s.panels} pointerEvents="box-none" {...covered(menu || rulesOpen || persian !== null)}>
        {snap.phase === "roundEnd" && <RoundEndPanel snap={snap} quote={quote} reduceMotion={reduceMotion} onNext={guest ? undefined : () => game.nextRound()} onReplay={() => game.replayRound()} />}
        {snap.phase === "matchEnd" && endPanel}
        {snap.phase === "matchEnd" && !endPanel && (
          <MatchEndPanel
            snap={snap}
            quote={quote}
            newBadges={newBadges}
            onRematch={guest ? undefined : () => game.rematch()}
            onNewGame={guest ? undefined : onNewGame}
            onExit={onExit}
            onReplay={() => game.replayRound()}
            reduceMotion={reduceMotion}
          />
        )}
      </View>

      {persian && <PersianOverlay key={persianId} name={persian.name} aces={persian.aces} onDone={closePersian} reduceMotion={reduceMotion} />}

      {rulesOpen && (
        <View style={s.rules} accessibilityViewIsModal>
          <RulesScreen rules={snap.rules} onBack={() => setRulesOpen(false)} />
        </View>
      )}

      {menu && (
        <BottomSheet snapPoints={[420]} onClose={() => setMenu(false)} accessibilityLabel={t.menu.label} dimFrom={0}>
          <Text style={s.menuTitle}>{t.menu.title}</Text>
          <MenuItem label={t.menu.rules} onPress={() => (setMenu(false), onRules ? onRules() : setRulesOpen(true))} />
          <View style={s.menuScores}>
            <Text style={s.menuLabel}>{t.pointsTo(snap.target)}</Text>
            <ScoreBars snap={snap} />
          </View>
          {menuExtra}
          {onGiveUp ? (
            <>
              <MenuItem label={t.menu.exit} hint={t.menu.exitHint} onPress={() => (setMenu(false), onExit())} />
              <MenuItem label={t.menu.giveUp} danger onPress={() => void giveUp()} />
            </>
          ) : (
            <MenuItem label={t.menu.leave} danger onPress={() => (setMenu(false), onExit())} />
          )}
        </BottomSheet>
      )}
    </View>
  );
}

function MenuItem({ label, hint, danger, onPress }: { label: string; hint?: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable style={s.menuItem} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}>
      <Text style={[s.menuText, danger && { color: P.danger }]}>{label}</Text>
      {hint ? <Text style={s.menuHint}>{hint}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg },
  top: { overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: 3, borderBottomColor: "#2B190B" },
  bandBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.25)", alignItems: "center", justifyContent: "center" },
  bandIcon: { width: 20, height: 20, tintColor: "#F3E3CF" },
  titleBox: { alignItems: "center", flex: 1 },
  title: { color: "#F3E3CF", fontFamily: DISPLAY, fontSize: 17 },
  subtitle: { color: "#F3E3CF", opacity: 0.75, fontSize: 11 },
  myScore: { color: "#F3E3CF", fontFamily: DISPLAY, fontSize: 17 },
  felt: { flex: 1, overflow: "hidden", backgroundColor: P.felt },
  seatSpot: { position: "absolute", alignItems: "center" },
  away: { opacity: 0 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(10,18,14,0.5)", zIndex: 34, elevation: 34 },
  stock: { position: "absolute", alignSelf: "center", width: 50, height: 72 },
  stockLow: { width: 34, height: 46 },
  stockCard: { position: "absolute" },
  middle: { position: "absolute", left: 10, right: 10, alignItems: "center", justifyContent: "space-between", gap: 6, zIndex: 30, elevation: 30 },
  caption: { color: P.feltText, fontSize: 13, fontWeight: "600", backgroundColor: "rgba(0,0,0,0.32)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, overflow: "hidden", textAlign: "center" },
  trainer: { alignSelf: "stretch" },
  tip: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(15,23,32,0.94)",
    borderColor: P.accent,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
  },
  tipText: { flex: 1, color: P.text, fontSize: 13, lineHeight: 18 },
  coach: { minHeight: 56 },
  table: { flex: 1 },
  panels: { ...StyleSheet.absoluteFill, zIndex: 40, elevation: 40 },
  rules: { ...StyleSheet.absoluteFill, zIndex: 70, elevation: 70, backgroundColor: P.bg },
  tipBtn: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: P.accent },
  tipBtnText: { color: P.onAccent, fontWeight: "800" },
  banner: { position: "absolute", top: 6, left: 10, right: 10, zIndex: 35, elevation: 35, gap: 6 },
  bubble: { position: "absolute", zIndex: 38, elevation: 38 },
  handBox: { position: "absolute", left: 0, right: 0, bottom: 10 },
  bottom: { overflow: "hidden", flexDirection: "row", gap: 10, paddingHorizontal: 12, paddingTop: 14, borderTopWidth: 3, borderTopColor: "#2B190B" },
  btn: { flex: 1 },
  menuTitle: { color: P.text, fontFamily: DISPLAY, fontSize: 22, marginBottom: 4 },
  menuItem: { minHeight: 52, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: P.line },
  menuText: { color: P.text, fontSize: 16, fontWeight: "700" },
  menuHint: { color: P.muted, fontSize: 12 },
  menuScores: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: P.line },
  menuLabel: { color: P.muted, fontSize: 12, fontWeight: "700", marginBottom: 6, letterSpacing: 0.6, textTransform: "uppercase" },
});
