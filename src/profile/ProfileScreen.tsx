// "Profil": rank and progress, statistics (overall, per mode, per character),
// badges, the next rival, the history, reset. Layout: docs/mockups, screen 9.
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PERSONAS } from "../ai/personas";
import { useStrings } from "../i18n";
import type { Stats } from "../storage/stats";
import { Button3D } from "../ui/Button3D";
import { Label } from "../ui/controls";
import { useConfirm } from "../ui/Dialog";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { Page, Ring } from "../ui/Paper";
import { Portrait } from "../ui/Portrait";
import { badges, earnedBadges, rankOf, ratios } from "./progress";
import { suggestNext } from "./suggest";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const COLORS = [P.accent, P.pen, "#6E4B7E", P.ok, "#B85418", "#8A6410", "#28507C"];

function Tile({ value, label }: { value: string; label: string }) {
  const str = useStrings();
  return (
    <View style={s.tile} accessible accessibilityLabel={str.profile.tileLabel(label, value)}>
      <Text style={s.tileValue}>{value}</Text>
      <Text style={s.tileLabel}>{label}</Text>
    </View>
  );
}

export function ProfileScreen({
  stats,
  onPlay,
  onHistory,
  onReset,
  pro = true,
  onPro,
}: {
  stats: Stats;
  /** Extended statistics (modes, rivals, the next rival) are Oczko Pro. */
  pro?: boolean;
  onPro?: () => void;
  /** Play against a suggested character. */
  onPlay: (persona: string) => void;
  onHistory: () => void;
  onReset: () => void;
}) {
  const insets = useSafeAreaInsets();
  const confirm = useConfirm();
  const str = useStrings();
  const t = str.profile;
  const rank = rankOf(stats, str);
  const all = badges(str);
  const r = ratios(stats);
  const earned = new Set(earnedBadges(stats));
  const next = suggestNext(stats, str);
  const played = PERSONAS.filter((p) => (stats.byPersona[p.id]?.matches ?? 0) > 0);
  return (
    <View style={s.screen}>
    <Page />
    <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 12 }]}>
      <Text style={s.h1} accessibilityRole="header">
        {t.title}
      </Text>
      <View style={s.rankCard} accessible accessibilityLabel={t.rankLabel(rank.name, rank.xp, rank.next && { name: rank.next.name, left: rank.next.at - rank.xp })}>
        <View style={s.rankBadge}>
          <Text style={s.rankBadgeText}>21</Text>
          <Ring />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.small}>{t.rank}</Text>
          <Text style={s.rankName}>{rank.name}</Text>
          <View style={s.track}>
            <View style={[s.fill, { width: `${Math.round(rank.progress * 100)}%` }]} />
          </View>
          <Text style={s.small}>{t.rankProgress(rank.xp, rank.next)}</Text>
        </View>
      </View>

      <View style={s.tiles}>
        <Tile value={String(stats.matches)} label={t.tiles.matches} />
        <Tile value={pct(r.winMatches)} label={t.tiles.won} />
        <Tile value={pct(r.bust)} label={t.tiles.busts} />
      </View>
      <View style={s.tiles}>
        <Tile value={String(stats.rounds)} label={t.tiles.rounds} />
        <Tile value={pct(r.winRounds)} label={t.tiles.roundsWon} />
        <Tile value={stats.stands ? t.average(r.standAvg) : "—"} label={t.tiles.standAvg} />
      </View>

      <Label>{t.badgesHeader(earned.size, all.length)}</Label>
      <View style={s.badges}>
        {all.map((b, i) => {
          const on = earned.has(b.id);
          const c = COLORS[i % COLORS.length];
          return (
            <View key={b.id} style={[s.badge, !on && s.locked]} accessible accessibilityLabel={t.badgeLabel(b.name, b.desc, on)}>
              <View style={[s.badgeIcon, { backgroundColor: on ? `${c}26` : P.surface2 }]}>
                <Text style={[s.badgeIconText, { color: on ? c : P.muted }]}>{b.icon}</Text>
              </View>
              <Text style={s.badgeName} numberOfLines={2}>
                {b.name}
              </Text>
            </View>
          );
        })}
      </View>

      {!pro && (
        <Pressable style={[s.panel, { justifyContent: "space-between" }]} onPress={onPro} accessibilityRole="button" accessibilityLabel={t.moreLabel}>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{t.more}</Text>
            <Text style={s.small}>{t.moreNote}</Text>
          </View>
          <Text style={s.linkText}>{t.morePro}</Text>
        </Pressable>
      )}

      {pro && next && (
        <View style={s.panel}>
          <Portrait name={str.personas[next.persona.id].name} persona={next.persona.id} size={56} color={next.persona.color} />
          <View style={{ flex: 1 }}>
            <Text style={s.small}>{t.nextRival}</Text>
            <Text style={s.name}>{str.personas[next.persona.id].name}</Text>
            <Text style={s.small}>{next.reason}</Text>
          </View>
          <Button3D label={t.play} height={42} style={{ width: 92 }} onPress={() => onPlay(next.persona.id)} />
        </View>
      )}

      {pro && <Label>{t.modes}</Label>}
      {pro && <View style={s.panel2}>
        {(["family", "bank"] as const).map((m) => {
          const x = stats.byMode[m];
          return (
            <View key={m} style={s.line}>
              <Text style={s.lineName}>{m === "family" ? t.family : t.bank}</Text>
              <Text style={s.lineValue}>{t.modeLine(x)}</Text>
            </View>
          );
        })}
      </View>}

      {pro && played.length > 0 && (
        <>
          <Label>{t.rivals}</Label>
          <View style={s.panel2}>
            {played.map((p) => {
              const x = stats.byPersona[p.id];
              return (
                <View key={p.id} style={s.line}>
                  <Portrait name={str.personas[p.id].name} persona={p.id} size={36} color={p.color} />
                  <Text style={[s.lineName, { flex: 1 }]}>{str.personas[p.id].name}</Text>
                  <Text style={s.lineValue}>{t.rivalLine(x.won, x.matches)}</Text>
                </View>
              );
            })}
          </View>
        </>
      )}

      <Pressable style={s.link} onPress={onHistory} accessibilityRole="button" accessibilityLabel={t.history}>
        <Text style={s.linkText}>{t.historyLink}</Text>
      </Pressable>
      <Pressable
        style={s.link}
        accessibilityRole="button"
        accessibilityLabel={t.reset}
        onPress={async () => {
          if (await confirm({ title: t.resetTitle, message: t.resetMessage, confirmText: t.resetConfirm, destructive: true }))
            onReset();
        }}
      >
        <Text style={[s.linkText, { color: P.danger }]}>{t.reset}</Text>
      </Pressable>
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
  h1: { color: P.text, fontFamily: DISPLAY, fontSize: 32, lineHeight: 37 },
  rankCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: P.surface, borderColor: P.ink, borderWidth: 2, borderRadius: 9, padding: 14 },
  rankBadge: { width: 70, height: 56, alignItems: "center", justifyContent: "center" },
  rankBadgeText: { color: P.pen, fontFamily: DISPLAY, fontSize: 34, lineHeight: 40 },
  rankName: { color: P.text, fontFamily: DISPLAY, fontSize: 24, lineHeight: 28 },
  small: { color: P.muted, fontSize: 12.5 },
  track: { height: 6, borderRadius: 3, backgroundColor: P.surface2, overflow: "hidden", marginVertical: 6 },
  fill: { height: 6, backgroundColor: P.accent },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, backgroundColor: P.surface2, borderColor: P.ink, borderWidth: 2, borderRadius: 9, padding: 10 },
  tileValue: { color: P.pen, fontFamily: DISPLAY, fontSize: 25, lineHeight: 29 },
  tileLabel: { color: P.muted, fontSize: 12.5 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: { width: "23%", flexGrow: 1, backgroundColor: P.surface2, borderColor: P.ink, borderWidth: 2, borderRadius: 9, paddingVertical: 10, paddingHorizontal: 4, alignItems: "center", gap: 6 },
  locked: { opacity: 0.45 },
  badgeIcon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  badgeIconText: { fontFamily: DISPLAY, fontSize: 15 },
  badgeName: { color: P.textSoft, fontSize: 12.5, fontWeight: "600", textAlign: "center" },
  panel: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: P.surface, borderColor: P.ink, borderWidth: 2, borderRadius: 9, padding: 12 },
  name: { color: P.text, fontFamily: DISPLAY, fontSize: 18 },
  panel2: { backgroundColor: P.surface, borderColor: P.ink, borderWidth: 2, borderRadius: 9, paddingHorizontal: 12 },
  line: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderBottomWidth: 1, borderBottomColor: P.line },
  lineName: { color: P.text, fontFamily: DISPLAY, fontSize: 16.5, flex: 1 },
  lineValue: { color: P.muted, fontSize: 13 },
  link: { minHeight: 48, justifyContent: "center" },
  linkText: { color: P.accent, fontFamily: DISPLAY, fontSize: 17 },
});
