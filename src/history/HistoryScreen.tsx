// The history of matches: newest first, export as JSON, open a replay.
import { useState } from "react";
import { FlatList, Pressable, Share, StyleSheet, Text, View } from "react-native";

import { pl, useStrings, type Strings } from "../i18n";
import { DISPLAY } from "../ui/fonts";
import { Header } from "../ui/Header";
import { P } from "../ui/palette";
import { Page, Ring } from "../ui/Paper";
import { exportHistory } from "../storage/history";
import type { HistoryRecord } from "./record";

const two = (n: number) => String(n).padStart(2, "0");
/** "17.11, 21:05" (no Intl: Hermes' support is partial). */
export function shortDate(ms: number): string {
  const d = new Date(ms);
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export function recordTitle(r: HistoryRecord, s: Strings = pl): string {
  const t = s.history.list;
  if (r.winner === null) return t.draw;
  return r.winner === r.me ? t.mine : t.wins(r.setup.seats[r.winner].name);
}

export function recordLine(r: HistoryRecord, s: Strings = pl): string {
  const t = s.history.list;
  const mode = r.setup.rules.mode === "bank" ? t.bank : t.family;
  const rivals = r.setup.seats.filter((_, i) => i !== r.me).map((x) => x.name).join(", ");
  return t.line(mode, r.rounds, rivals);
}

export function HistoryScreen({
  records,
  limit,
  onOpen,
  onBack,
  onMore,
  canExport = true,
  onExportLocked,
}: {
  records: HistoryRecord[];
  /** Export (Oczko Pro). */
  canExport?: boolean;
  onExportLocked?: () => void;
  /** How many can be opened (without Oczko Pro: 10). */
  limit: number;
  onOpen: (r: HistoryRecord) => void;
  onBack: () => void;
  /** Shown under the list when some records are locked. */
  onMore?: () => void;
}) {
  const str = useStrings();
  const t = str.history.list;
  const shown = records.slice(0, limit);
  const locked = records.length - shown.length;
  const [failed, setFailed] = useState(false);
  const doExport = () => {
    if (!canExport) return onExportLocked?.();
    setFailed(false);
    void Share.share({ title: t.shareTitle, message: exportHistory(shown) }).catch(() => setFailed(true));
  };
  return (
    <View style={s.screen}>
      <Page />
      <Header
        title={t.title}
        onBack={onBack}
        right={
          shown.length ? (
            <Pressable onPress={doExport} style={s.export} accessibilityRole="button" accessibilityLabel={t.exportLabel}>
              <Text style={s.exportText}>{t.export}</Text>
            </Pressable>
          ) : undefined
        }
      />
      {failed && (
        <Text style={s.failed} accessibilityLiveRegion="polite">
          {t.exportFailed}
        </Text>
      )}
      <FlatList
        data={shown}
        keyExtractor={(r) => r.id}
        contentContainerStyle={s.list}
        ListEmptyComponent={<Text style={s.empty}>{t.empty}</Text>}
        renderItem={({ item }) => {
          const me = item.scores[item.me];
          const won = item.winner === item.me;
          return (
            <Pressable style={s.row} onPress={() => onOpen(item)} accessibilityRole="button" accessibilityLabel={t.rowLabel(recordTitle(item, str), recordLine(item, str), shortDate(item.date))}>
              <View style={s.score}>
                <Text style={s.scoreText}>{me}</Text>
                {won && <Ring />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{recordTitle(item, str)}</Text>
                <Text style={s.line} numberOfLines={1}>
                  {recordLine(item, str)}
                </Text>
              </View>
              <Text style={s.date}>{shortDate(item.date)}</Text>
            </Pressable>
          );
        }}
        ListFooterComponent={
          locked > 0 ? (
            <Pressable style={s.more} onPress={onMore} accessibilityRole="button" accessibilityLabel={t.moreLabel(locked)}>
              <Text style={s.moreText}>{t.more(locked)}</Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  empty: { color: P.muted, fontSize: 14, textAlign: "center", marginTop: 40, paddingHorizontal: 24 },
  failed: { color: P.danger, fontSize: 13, paddingHorizontal: 16, paddingBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: P.surface, borderRadius: 9, borderWidth: 2, borderColor: P.ink, padding: 12, minHeight: 60 },
  score: { width: 46, height: 38, alignItems: "center", justifyContent: "center" },
  scoreText: { color: P.pen, fontFamily: DISPLAY, fontSize: 23 },
  title: { color: P.text, fontFamily: DISPLAY, fontSize: 17 },
  line: { color: P.muted, fontSize: 13, marginTop: 2 },
  date: { color: P.muted, fontSize: 12.5 },
  export: { minHeight: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: 8 },
  exportText: { color: P.accent, fontFamily: DISPLAY, fontSize: 16 },
  more: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  moreText: { color: P.accent, fontFamily: DISPLAY, fontSize: 16 },
});
