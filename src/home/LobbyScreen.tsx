// The lobby is the table before the deal (docs/mockups/oczko-stol.html): the
// rivals already sit behind it, a tap on one changes who sits there, a tap on
// the empty chair adds one. What is played is circled on a page of the
// notebook. An unfinished match lies on the table until it is played on.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { personaById, PERSONAS, seatNames, type PersonaId } from "../ai/personas";
import type { Rules } from "../engine/rules";
import { useStrings } from "../i18n";
import { summaryLines } from "../newgame/rulesText";
import { ProTag } from "../premium/LimitSheet";
import type { Length, NewGameChoices } from "../storage/newGame";
import { Bubble } from "../table/Bubble";
import { bubbleSpot, lobbyLayout } from "../table/layout";
import { covered } from "../ui/a11y";
import { ART, TILES } from "../ui/art";
import { BottomSheet } from "../ui/BottomSheet";
import { Button3D } from "../ui/Button3D";
import { CARD_DIM, CardBack } from "../ui/cards";
import { DISPLAY } from "../ui/fonts";
import { Cloth } from "../ui/lookStyle";
import { useReduceMotion } from "../ui/motion";
import { P } from "../ui/palette";
import { Ring, Squares } from "../ui/Paper";
import { Portrait } from "../ui/Portrait";
import { Tally } from "../ui/Tally";
import { Tiled } from "../ui/Tiled";
import { Wood } from "../ui/Wood";
import { FREE_SEATS, maxRivals, seated } from "./seats";

/** The unfinished match lying on the table. */
export interface ResumeInfo {
  /** "Rodzinne · do 10 pkt · runda 7". */
  line: string;
  /** `persona`: a bot's character (its drawing whatever the name's language). */
  seats: { name: string; persona?: string | null; me?: boolean; color: string; score: number }[];
}

/** When somebody says hello, and for how long (ms). */
const HELLO_AFTER = 900;
const HELLO_FOR = 2400;

/** A word that can be circled with the red pen. */
function Choice({ label, on, onPress, a11y }: { label: string; on: boolean; onPress: () => void; a11y?: string }) {
  return (
    <Pressable style={s.choice} onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a11y ?? label}>
      <Text style={[s.choiceText, on && { color: P.pen }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      {on && <Ring out={-2} />}
    </Pressable>
  );
}

/** Something lying on the table beside the notebook. */
function Thing({ source, height, label, onPress, checked, a11y }: { source: number; /** px */ height: number; label: string; onPress: () => void; /** A thing to switch on and off. */ checked?: boolean; a11y?: string }) {
  return (
    <Pressable
      style={s.thing}
      onPress={onPress}
      accessibilityRole={checked === undefined ? "button" : "switch"}
      accessibilityState={checked === undefined ? undefined : { checked }}
      accessibilityLabel={a11y ?? label}
    >
      <Image source={source} style={{ height, width: (height * 90) / 70 }} resizeMode="contain" fadeDuration={0} />
      <View style={s.thingWord}>
        <Text style={s.thingText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.2}>
          {label}
        </Text>
        {checked && <Ring />}
      </View>
    </Pressable>
  );
}

export function LobbyScreen({
  choices,
  rules,
  training,
  resume,
  pro = true,
  say = true,
  greet = false,
  height,
  onChoices,
  onTraining,
  onDeal,
  onResume,
  onFresh,
  onFriends,
  onHouseRules,
  onHistory,
  onSettings,
}: {
  choices: NewGameChoices;
  /** The house rules (the mode and the length come from the choices). */
  rules: Rules;
  training: boolean;
  /** An unfinished match, unless another one is being set up. */
  resume?: ResumeInfo | null;
  /** Without Oczko Pro the chairs beyond FREE_SEATS carry a "PRO" tag. */
  pro?: boolean;
  /** Whoever sits down says hello (the setting "Odzywki rywali"). */
  say?: boolean;
  /** Somebody greets by themselves: the app has just been opened. */
  greet?: boolean;
  /** The screen's height with the tabs, px (tests; by default the window's). */
  height?: number;
  onChoices: (c: NewGameChoices) => void;
  onTraining: (on: boolean) => void;
  onDeal: () => void;
  onResume: () => void;
  /** Leaves the unfinished match lying and sets up another one. */
  onFresh: () => void;
  onFriends: () => void;
  onHouseRules: () => void;
  onHistory: () => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const str = useStrings();
  const t = str.home;
  const n = str.newgame;
  const reduceMotion = useReduceMotion();
  const [size, setSize] = useState({ w: window.width, h: window.height - 82 });
  /** The chair whose person is being chosen. */
  const [picking, setPicking] = useState<number | null>(null);
  const [hello, setHello] = useState<number | null>(null);

  const setup = !resume;
  const names = useMemo(() => seatNames(choices.bots, (id) => str.personas[id].name), [choices.bots, str]);
  const people = resume
    ? resume.seats.filter((x) => !x.me).map((x) => ({ name: x.name, persona: (x.persona ?? null) as PersonaId | null, color: x.color }))
    : choices.bots.map((id, i) => ({ name: names[i], persona: id as PersonaId | null, color: personaById(id)?.color ?? P.muted }));
  const limit = maxRivals(rules);
  const over = setup && choices.bots.length > limit;
  const chair = setup && choices.bots.length < limit;
  const l = lobbyLayout(people.length + (chair ? 1 : 0), size.w, size.h, insets.top, (height ?? window.height) - size.h);

  // Once the lobby is there, somebody greets (over the logo, so not every time).
  const count = people.length;
  useEffect(() => {
    if (!say || !greet) return;
    const timer = setTimeout(() => setHello(Math.floor(Math.random() * count)), HELLO_AFTER);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (hello === null) return;
    const timer = setTimeout(() => setHello(null), HELLO_FOR);
    return () => clearTimeout(timer);
  }, [hello]);
  const greeter = hello === null ? null : people[hello]?.persona ?? null;
  const spot = greeter ? bubbleSpot(hello!, l.heads, size.w) : null;

  const sit = (persona: PersonaId | null) => {
    const i = picking!;
    setPicking(null);
    onChoices({ ...choices, bots: seated(choices.bots, i, persona) });
    setHello(say && persona ? i : null);
  };

  const summary = summaryLines({ ...rules, mode: choices.mode }, str);
  // The mode is circled above: here only the rest.
  const [values, specials] = [summary[0].split(" · ").slice(1).join(" · "), summary[1]];
  const change = t.rowA11y(t.houseRules, `${values} · ${specials}`);

  let page: ReactNode;
  if (resume)
    page = (
      <>
        <Text style={s.h} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {t.resume.title}
        </Text>
        <View accessible accessibilityLabel={t.resume.scores(resume.seats)}>
          {resume.seats.map((x) => (
            <View key={x.name} style={[s.score, resume.seats.length > 5 && s.scoreTight]}>
              <Text style={s.scoreName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {x.name}
              </Text>
              <Tally n={x.score} height={17} maxWidth={90} />
            </View>
          ))}
        </View>
        <Text style={s.foot}>{resume.line}</Text>
      </>
    );
  else
    page = (
      <>
        <Text style={s.h} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {training ? t.training : t.today}
        </Text>
        {training && <Text style={s.foot}>{n.trainingSub}</Text>}
        <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={n.modeA11y}>
          {(["family", "bank"] as const).map((mode) => (
            <Choice key={mode} label={str.rules.modes[mode]} on={choices.mode === mode} onPress={() => onChoices({ ...choices, mode })} />
          ))}
        </View>
        {!training && (
          <>
            <Text style={s.label}>{n.length}</Text>
            <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={n.lengthA11y}>
              {([5, 10, 15, "single"] as Length[]).map((x) => (
                <Choice key={x} label={x === "single" ? str.common.rounds(1) : String(x)} on={choices.length === x} onPress={() => onChoices({ ...choices, length: x })} />
              ))}
            </View>
          </>
        )}
        <Pressable onPress={onHouseRules} style={s.house} accessibilityRole="button" accessibilityLabel={change} accessibilityHint={t.change}>
          <Text style={s.label}>{t.houseRules}</Text>
          <Text style={s.foot}>
            {values} · {specials}{" "}
            <Text style={s.change}>{t.change}</Text>
          </Text>
        </Pressable>
        {over && (
          <Text style={s.warn} accessibilityLiveRegion="polite">
            {n.tooMany(limit)}
          </Text>
        )}
      </>
    );

  const stock = CARD_DIM[l.stock];
  return (
    <View
      style={s.screen}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        if (w !== size.w || h !== size.h) setSize({ w, h });
      }}
    >
      <View style={s.fill} {...covered(picking !== null)}>
        <View style={[s.wall, { height: l.edge }]} pointerEvents="none">
          <Tiled tile={TILES.wall} />
          <Image source={ART.lamp} style={StyleSheet.absoluteFill} resizeMode="stretch" />
        </View>
        <View style={[s.bar, { top: l.bar }]}>
          <Pressable style={s.barBtn} onPress={onSettings} accessibilityRole="button" accessibilityLabel={t.settings} hitSlop={4}>
            <Image source={ART.iconGear} style={s.barIcon} tintColor={P.paper} />
          </Pressable>
          <View style={s.logoBox} accessible accessibilityRole="header" accessibilityLabel={t.logoA11y}>
            <Image source={ART.logo} style={s.logo} resizeMode="contain" fadeDuration={0} />
          </View>
          <Pressable style={s.barBtn} onPress={onHistory} accessibilityRole="button" accessibilityLabel={t.history} hitSlop={4}>
            <Image source={ART.iconHistory} style={s.barIcon} tintColor={P.paper} />
          </Pressable>
        </View>

        {people.map((x, i) => {
          const place = l.heads[i];
          const at = [s.head, { left: place.x - place.head / 2, top: place.top, zIndex: place.raised ? 1 : 2 }];
          const head = <Portrait name={x.name} persona={x.persona} size={place.head} color={x.color} face={hello === i ? "win" : "calm"} live />;
          return setup ? (
            <Pressable
              key={i}
              style={at}
              onPress={() => setPicking(i)}
              accessibilityRole="button"
              accessibilityLabel={t.rowA11y(x.name, str.personas[x.persona!].label)}
              accessibilityHint={t.change}
              testID={`seat-${i}`}
            >
              {head}
            </Pressable>
          ) : (
            <View key={i} style={at} accessible accessibilityLabel={x.name}>
              {head}
            </View>
          );
        })}
        {chair &&
          (() => {
            const place = l.heads[people.length];
            const h = place.head * 0.86;
            return (
              <Pressable
                style={[s.head, { left: place.x - (h * 0.88) / 2, top: place.top + place.head - h, zIndex: place.raised ? 1 : 2 }]}
                onPress={() => setPicking(people.length)}
                accessibilityRole="button"
                accessibilityLabel={t.seats.add}
                testID="add-chair"
              >
                <Image source={ART.chair} style={{ width: h * 0.88, height: h }} resizeMode="contain" fadeDuration={0} />
                {!pro && choices.bots.length + 2 > FREE_SEATS && (
                  <View style={s.pro}>
                    <ProTag small />
                  </View>
                )}
              </Pressable>
            );
          })()}

        <View style={[s.cloth, { top: l.edge, height: l.rail - l.edge }]} pointerEvents="none">
          <Cloth hem={l.hem} />
        </View>
        {people.map((x, i) => (
          <View key={i} style={[s.name, { left: l.heads[i].x - l.names[i].width / 2, ...l.names[i] }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={[s.nameText, !l.levels && s.nameSm]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>
              {x.name}
            </Text>
            {l.levels && setup && x.persona && (
              <Text style={s.level} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>
                {str.personas[x.persona].label}
              </Text>
            )}
          </View>
        ))}

        <View style={[s.page, l.page]}>
          <Squares margin={20} />
          <ScrollView contentContainerStyle={s.pageBody} showsVerticalScrollIndicator={false}>
            {page}
          </ScrollView>
        </View>

        <View style={[s.side, l.side]}>
          {/* The stock deals too; screen readers have the button for it. */}
          <Pressable
            onPress={resume ? onResume : onDeal}
            disabled={over}
            style={{ width: stock.w + 18, height: stock.h + 12 }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {[-7, -1, 5].map((a, i) => (
              <CardBack key={a} size={l.stock} style={{ position: "absolute", left: 2 + i * 7, top: 8 - i * 3, transform: [{ rotate: `${a}deg` }] }} />
            ))}
          </Pressable>
          <Thing source={ART.phone} height={l.thing} label={t.friends} a11y={t.friendsA11y} onPress={onFriends} />
          {setup && <Thing source={ART.slate} height={l.thing} label={t.training} checked={training} onPress={() => onTraining(!training)} />}
        </View>

        <View style={[s.rail, { top: l.rail }]}>
          <Wood />
          {resume ? (
            <>
              <Button3D label={t.resume.button} height={l.button} big onPress={onResume} style={{ flex: 1.7 }} testID="home-resume" />
              <Button3D label={t.resume.fresh} tone="plain" height={l.button} big onPress={onFresh} style={{ flex: 1 }} testID="home-fresh" />
            </>
          ) : (
            <Button3D label={t.deal} height={l.button} big disabled={over} onPress={onDeal} style={{ flex: 1 }} testID="deal" />
          )}
        </View>

        {greeter && spot && (
          <View key={`${hello}-${greeter}`} style={[s.bubble, { left: spot.left, width: spot.width, top: spot.bottom - 200 }]} pointerEvents="none">
            <Bubble text={str.personas[greeter].says.hello} tail="down" tailAt={spot.tail} reach={spot.reach} within={spot.width} reduceMotion={reduceMotion} />
          </View>
        )}
      </View>

      {picking !== null && (
        <BottomSheet snapPoints={[410]} onClose={() => setPicking(null)} accessibilityLabel={t.seats.who} dimFrom={0} header={<Text style={s.sheetTitle}>{t.seats.who}</Text>}>
          <View style={s.grid}>
            {PERSONAS.map((p) => {
              const on = choices.bots[picking] === p.id;
              const x = str.personas[p.id];
              return (
                <Pressable key={p.id} style={s.pick} onPress={() => sit(p.id)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t.rowA11y(x.name, x.label)} accessibilityHint={x.blurb}>
                  <Portrait name={x.name} persona={p.id} size={74} color={p.color} />
                  <View style={s.pickName}>
                    <Text style={s.pickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                      {x.name}
                    </Text>
                    {on && <Ring />}
                  </View>
                  <Text style={s.pickLevel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {x.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {picking < choices.bots.length && choices.bots.length > 1 && <Button3D label={t.seats.remove} tone="plain" height={48} onPress={() => sit(null)} style={{ marginTop: 10 }} testID="remove-chair" />}
        </BottomSheet>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.wall },
  fill: { flex: 1 },
  wall: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden", backgroundColor: P.wall },
  bar: { position: "absolute", left: 6, right: 6, height: 44, flexDirection: "row", alignItems: "center", zIndex: 3 },
  barBtn: { width: 48, height: 44, alignItems: "center", justifyContent: "center" },
  barIcon: { width: 25, height: 25 },
  logoBox: { flex: 1, alignItems: "center" },
  logo: { width: 137, height: 44 },
  head: { position: "absolute" },
  pro: { position: "absolute", top: -4, alignSelf: "center" },
  cloth: { position: "absolute", left: 0, right: 0, borderTopWidth: 4, borderTopColor: P.ink, zIndex: 3 },
  name: { position: "absolute", alignItems: "center", zIndex: 4 },
  nameText: { color: P.clothText, fontFamily: DISPLAY, fontSize: 16, lineHeight: 19 },
  nameSm: { fontSize: 14, lineHeight: 17 },
  level: { color: P.clothSoft, fontSize: 12.5, lineHeight: 15 },
  page: {
    position: "absolute",
    backgroundColor: P.bg,
    transform: [{ rotate: "-2deg" }],
    zIndex: 5,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  pageBody: { paddingLeft: 27, paddingRight: 4, paddingTop: 10, paddingBottom: 8 },
  h: { color: P.text, fontFamily: DISPLAY, fontSize: 21, lineHeight: 25 },
  row: { flexDirection: "row", marginLeft: -6 },
  choice: { flexGrow: 1, flexShrink: 1, minWidth: 38, minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  choiceText: { color: P.muted, fontFamily: DISPLAY, fontSize: 16.5, lineHeight: 21 },
  label: { color: P.textSoft, fontSize: 14, marginTop: 3 },
  house: { minHeight: 44, justifyContent: "center" },
  foot: { color: P.textSoft, fontSize: 13.5, lineHeight: 18 },
  change: { color: P.accent, textDecorationLine: "underline", fontWeight: "600" },
  warn: { color: P.danger, fontSize: 13.5, lineHeight: 18, marginTop: 4, fontWeight: "600" },
  score: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, height: 34, paddingRight: 12 },
  scoreTight: { height: 22.5 },
  scoreName: { flex: 1, color: P.text, fontFamily: DISPLAY, fontSize: 17, lineHeight: 21 },
  side: { position: "absolute", alignItems: "center", justifyContent: "space-evenly", zIndex: 5 },
  thing: { alignItems: "center", alignSelf: "stretch", minHeight: 48 },
  thingWord: { maxWidth: "100%", paddingHorizontal: 7, paddingVertical: 1 },
  thingText: { color: P.clothText, fontFamily: DISPLAY, fontSize: 15.5, lineHeight: 19, textAlign: "center" },
  rail: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 12, paddingHorizontal: 12, paddingTop: 12, borderTopWidth: 4, borderTopColor: P.ink, zIndex: 6, elevation: 6, overflow: "hidden" },
  bubble: { position: "absolute", height: 200, justifyContent: "flex-end", zIndex: 38, elevation: 38 },
  sheetTitle: { color: P.text, fontFamily: DISPLAY, fontSize: 27, paddingHorizontal: 18, paddingBottom: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 10 },
  pick: { width: "25%", alignItems: "center" },
  pickName: { paddingHorizontal: 8, maxWidth: "100%" },
  pickText: { color: P.text, fontFamily: DISPLAY, fontSize: 16, lineHeight: 20 },
  pickLevel: { color: P.muted, fontSize: 12.5 },
});
