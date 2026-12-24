// The table (docs/mockups/oczko-stol.html): the rivals behind it, their cards
// on the cloth, my hand as a fan, "Dobieram" / "Starczy" on the wooden rail,
// the round's end and the match's end. Works on any `TableGame` (local game,
// Wi‑Fi host or guest) and sees only its snapshot.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BackHandler, Image, Pressable, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cardOf, type Card } from "../engine/cards";
import type { RoundEvent } from "../engine/round";
import type { GameSnapshot, TableGame } from "../game/TableGame";
import { useStrings, type Strings } from "../i18n";
import { RulesScreen } from "../info/RulesScreen";
import type { KV } from "../storage/kv";
import { covered, useAnnounce } from "../ui/a11y";
import { ART, TILES } from "../ui/art";
import { BottomSheet } from "../ui/BottomSheet";
import { Button3D } from "../ui/Button3D";
import { CARD_DIM, CardBack } from "../ui/cards";
import { useConfirm } from "../ui/Dialog";
import { Cloth } from "../ui/lookStyle";
import { DISPLAY } from "../ui/fonts";
import { haptic } from "../ui/haptics";
import { useReduceMotion } from "../ui/motion";
import { P } from "../ui/palette";
import { Squares } from "../ui/Paper";
import { playSound } from "../ui/sound";
import { Tiled } from "../ui/Tiled";
import { Wood } from "../ui/Wood";
import { faceOf, lastWord, seenOf } from "./banter";
import { Bubble } from "./Bubble";
import { FuraStamp, PersianOverlay } from "./Effects";
import { Hand } from "./Hand";
import { hintFor, hintText, loadHints, saveHints, type HintId } from "./hints";
import { bubbleSpot, HAND_BOTTOM, handSize, opponentsOf, tableLayout } from "./layout";
import { SeatFront, SeatHead } from "./OpponentSeat";
import { MatchEndPanel, RoundEndPanel, ScoreList } from "./RoundEnd";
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
  const window = useWindowDimensions();
  // Measured (the system bars count differently from phone to phone).
  const [size, setSize] = useState({ w: window.width, h: window.height });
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
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w !== size.w || h !== size.h) setSize({ w, h });
  };

  const me = snap.seats[snap.me];
  const opp = opponentsOf(snap.seats.length, snap.me);
  const l = tableLayout(opp.length, size.w, size.h, insets);
  const said = talk.said;
  // (A guest back over Wi‑Fi may take the seat over from a bot in mid-sentence.)
  const speaker = said ? snap.seats[said.seat]?.persona : null;
  const bubble = said && speaker ? bubbleSpot(opp.indexOf(said.seat), l) : null;
  const myTurn = snap.phase === "myTurn";
  const canHit = myTurn && snap.view.legal.includes("hit") && (!allowed || allowed.includes("hit"));
  const canStand = myTurn && snap.view.legal.includes("stand") && (!allowed || allowed.includes("stand"));
  const at21 = myTurn && snap.view.myValue.total === 21;
  // Without a suggestion (21, the trainer, the tutorial) both moves look the same.
  const advice = recommend ?? (at21 ? "stand" : null);
  const tone = (move: "hit" | "stand") => (advice === null ? "plain" : advice === move ? "accent" : "plain");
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
    <View style={s.screen} onLayout={onLayout}>
      <View style={s.table} {...covered(menu || rulesOpen || persian !== null || snap.phase === "matchEnd")}>
        {/* The room: the wallpaper, the lamp, whoever sits behind the table. */}
        <View style={[s.wall, { height: l.edge }]} pointerEvents="none">
          <Tiled tile={TILES.wall} />
          <Image source={ART.lamp} style={StyleSheet.absoluteFill} resizeMode="stretch" />
        </View>
        <View style={[s.top, { top: l.bar }]}>
          <Pressable style={s.barBtn} onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel={t.top.menu} hitSlop={4}>
            <Image source={ART.iconMenu} style={s.barIcon} tintColor={P.paper} />
          </Pressable>
          <View style={s.titleBox}>
            <Text style={s.title} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
              {t.top.round(snap.roundNo)}
            </Text>
            <Text style={s.subtitle} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {modeLine(snap, str)}
            </Text>
          </View>
          <View style={s.barBtn} />
        </View>

        {/* The round's end covers the table and the buttons; the menu above it stays in reach. */}
        <View style={s.stage} pointerEvents="box-none" {...covered(ended)}>
          {opp.map((seat, i) => (
            // Whoever has the last word leans over the round's end instead.
            <SeatHead key={seat} seat={snap.seats[seat]} place={l.seats[i]} face={faceOf(table.seats[seat], talk)} hidden={ended && quote?.seat === seat} />
          ))}
          <View style={[s.cloth, { top: l.edge, height: l.rail - l.edge }]} pointerEvents="none">
            <Cloth hem={l.hem} />
          </View>
          {opp.map((seat, i) => (
            <SeatFront key={seat} seat={snap.seats[seat]} place={l.seats[i]} compact={l.compact} reduceMotion={reduceMotion} />
          ))}

          <View style={[s.stock, l.stock]} accessible accessibilityLabel={t.stock(snap.view.stockLeft)}>
            {STOCK.map((x, i) => (
              <CardBack key={i} size="md" style={[s.stockCard, { transform: x }]} />
            ))}
          </View>

          {/* What is going on, and one panel under it (never over one another). */}
          <View style={[s.middle, { left: l.middle.left, right: l.middle.right, top: l.middle.top, height: l.middle.bottom - l.middle.top }]} pointerEvents="box-none">
            <Text style={[s.caption, l.tight && (coach || hint || trainerPanel) ? s.unseen : null]} accessibilityLiveRegion="polite" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3}>
              {line}
            </Text>
            {coach ? (
              <View style={[s.tip, s.coach]} accessibilityLiveRegion="polite">
                <Squares />
                <Text style={s.tipText}>{coach}</Text>
              </View>
            ) : hint ? (
              <View style={s.tip} accessibilityLiveRegion="polite">
                <Squares />
                <Text style={s.tipText}>{hintText(hint, str)}</Text>
                <Button3D label={t.hintOk} height={40} onPress={dismissHint} style={s.tipBtn} accessibilityLabel={t.hintOkLabel} />
              </View>
            ) : trainerPanel ? (
              <View style={s.trainer}>{trainerPanel}</View>
            ) : null}
          </View>

          <View style={[s.handBox, { bottom: l.h - l.rail + HAND_BOTTOM }]} pointerEvents="none">
            <Hand
              cards={me.hand ?? []}
              value={snap.view.myValue}
              score={me.score}
              target={snap.target}
              reduceMotion={reduceMotion}
              highlight={at21}
              size={handSize(l, me.hand?.length ?? 0)}
              width={l.w}
            />
            {me.status === "bust" && <FuraStamp key={`bust-${snap.roundNo}`} reduceMotion={reduceMotion} />}
          </View>
          {ended && <View style={s.shade} pointerEvents="none" />}

          <View style={[s.rail, { top: l.rail }]}>
            <Wood />
            {myTurn ? (
              <>
                <Button3D
                  label={t.actions.hit}
                  tone={tone("hit")}
                  disabled={!canHit}
                  onPress={() => game.hit()}
                  style={s.btn}
                  height={l.button}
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
                  height={l.button}
                  big
                  testID="stand"
                  accessibilityHint={t.actions.standHint}
                />
              </>
            ) : (
              <>
                <Button3D label={t.actions.hit} disabled style={s.btn} height={l.button} big />
                {snap.canSkip ? (
                  <Button3D
                    label={t.actions.skip}
                    tone="plain"
                    onPress={() => (banter.mute(), game.skipToEnd())}
                    style={s.btn}
                    height={l.button}
                    big
                    testID="skip"
                    accessibilityHint={t.actions.skipHint}
                  />
                ) : (
                  <Button3D label={t.actions.stand} disabled style={s.btn} height={l.button} big />
                )}
              </>
            )}
          </View>
        </View>

        {banner ? <View style={[s.banner, { top: l.edge + 6 }]}>{banner}</View> : null}

        {/* One remark at a time, over the heads. Not read out: the caption
            already tells what happens. */}
        {said && speaker && bubble && (
          <View key={said.id} style={[s.bubble, { left: bubble.left, width: bubble.width, top: bubble.bottom - 200 }]} pointerEvents="none">
            <Bubble text={str.personas[speaker].says[said.line]} tail="down" tailAt={bubble.tail} reach={bubble.reach} within={bubble.width} reduceMotion={reduceMotion} />
          </View>
        )}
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
            <ScoreList snap={snap} />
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

/** The stock: three cards, not quite straight. */
const STOCK: ViewStyle["transform"][] = [
  [{ translateX: -2.5 }, { translateY: 3 }, { rotate: "-3deg" }],
  [{ translateX: -1 }, { translateY: 1 }],
  [{ translateX: 1 }, { translateY: -1.5 }, { rotate: "1.5deg" }],
];

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.wall },
  table: { flex: 1 },
  stage: { ...StyleSheet.absoluteFill },
  wall: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden", backgroundColor: P.wall },
  top: { position: "absolute", left: 6, right: 6, height: 44, flexDirection: "row", alignItems: "center", zIndex: 3 },
  barBtn: { width: 48, height: 44, alignItems: "center", justifyContent: "center" },
  barIcon: { width: 24, height: 24 },
  titleBox: { alignItems: "center", flex: 1 },
  title: { color: P.paper, fontFamily: DISPLAY, fontSize: 21, lineHeight: 24 },
  subtitle: { color: P.clothSoft, fontSize: 12.5, lineHeight: 16 },
  cloth: { position: "absolute", left: 0, right: 0, borderTopWidth: 4, borderTopColor: P.ink, zIndex: 3 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: P.veil, zIndex: 34, elevation: 34 },
  stock: { position: "absolute", width: CARD_DIM.md.w, height: CARD_DIM.md.h, zIndex: 4 },
  stockCard: { position: "absolute" },
  middle: { position: "absolute", alignItems: "center", gap: 4, zIndex: 30, elevation: 30 },
  caption: { color: P.clothText, fontFamily: DISPLAY, fontSize: 17, lineHeight: 21, textAlign: "center" },
  /** Still read out. */
  unseen: { position: "absolute", opacity: 0 },
  trainer: { alignSelf: "stretch" },
  tip: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: P.bg, borderColor: P.ink, borderWidth: 2, padding: 10, overflow: "hidden" },
  tipText: { flex: 1, color: P.text, fontSize: 14, lineHeight: 19 },
  tipBtn: { minWidth: 64 },
  coach: { minHeight: 56 },
  panels: { ...StyleSheet.absoluteFill, zIndex: 40, elevation: 40 },
  rules: { ...StyleSheet.absoluteFill, zIndex: 70, elevation: 70, backgroundColor: P.bg },
  banner: { position: "absolute", left: 10, right: 10, zIndex: 35, elevation: 35, gap: 6 },
  bubble: { position: "absolute", height: 200, justifyContent: "flex-end", zIndex: 38, elevation: 38 },
  handBox: { position: "absolute", left: 0, right: 0, zIndex: 5 },
  rail: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 12, paddingHorizontal: 12, paddingTop: 12, borderTopWidth: 4, borderTopColor: P.ink, zIndex: 6 },
  btn: { flex: 1 },
  menuTitle: { color: P.text, fontFamily: DISPLAY, fontSize: 25, marginBottom: 2 },
  menuItem: { minHeight: 52, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: P.line },
  menuText: { color: P.text, fontFamily: DISPLAY, fontSize: 18 },
  menuHint: { color: P.muted, fontSize: 13 },
  menuScores: { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: P.line },
  menuLabel: { color: P.muted, fontSize: 13, marginBottom: 4 },
});
