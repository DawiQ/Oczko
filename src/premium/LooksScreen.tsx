// "Wygląd": card decks, felts and card backs with a live preview. The classic
// set is free; any other look can be tried for 24 h for a rewarded ad, or all
// of them with Oczko Pro.
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cardOf } from "../engine/cards";
import { useStrings } from "../i18n";
import { Button3D } from "../ui/Button3D";
import { CardBack, CardFace } from "../ui/cards";
import { Segmented } from "../ui/controls";
import { Header } from "../ui/Header";
import { Cloth, styleOf } from "../ui/lookStyle";
import { P } from "../ui/palette";
import { Page } from "../ui/Paper";
import { ProTag } from "./LimitSheet";
import { BACKS, DECKS, FELTS, isFreeLook, lookById, lookText, type Look, type LookChoice, type LookKind } from "./looks";
import { useLooks } from "./LooksProvider";
import { usePremium } from "./PremiumProvider";
import { useRewardedAd } from "./useRewardedAd";

const TABS: { kind: LookKind; items: Look[] }[] = [
  { kind: "deck", items: DECKS },
  { kind: "felt", items: FELTS },
  { kind: "back", items: BACKS },
];

const clock = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function LooksScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const premium = usePremium();
  const str = useStrings();
  const t = str.premium.looks;
  const name = (id: string) => lookText(id, str).name;
  const { effective, setChoice } = useLooks();
  const [tab, setTab] = useState<LookKind>("deck");
  // What the preview shows: the looks in use, plus the one being looked at.
  const [preview, setPreview] = useState<LookChoice>(effective);
  // Going back or looking at another one drops an ad that is still loading.
  const { busy, failed, watch, cancel } = useRewardedAd();
  const shown = styleOf(preview);
  const current = preview[tab];
  const currentLook = lookById(current);
  const locked = !premium.lookUnlocked(current);

  const pick = (l: Look) => {
    cancel();
    const next = { ...preview, [l.kind]: l.id };
    setPreview(next);
    if (premium.lookUnlocked(l.id)) setChoice({ ...effective, [l.kind]: l.id });
  };
  const tryIt = async () => {
    if (await watch({ kind: "look", id: current })) setChoice({ ...effective, [tab]: current });
  };

  return (
    <View style={s.screen}>
      <Page />
      <Header title={t.title} onBack={onBack} />
      <View style={s.preview} accessible accessibilityLabel={t.previewLabel(name(preview.deck), name(preview.felt), name(preview.back))}>
        <Cloth look={shown.felt} hem={{ top: 4, height: 32 }} />
        <CardBack size="lg" back={shown.back} style={{ transform: [{ rotate: "-10deg" }], marginRight: -14 }} />
        <CardFace card={cardOf(14, 3)} size="lg" deck={shown.deck} />
        <CardFace card={cardOf(12, 0)} size="lg" deck={shown.deck} style={{ transform: [{ rotate: "8deg" }], marginLeft: -14 }} />
        <CardFace card={cardOf(10, 1)} size="lg" deck={shown.deck} style={{ transform: [{ rotate: "14deg" }], marginLeft: -18, marginTop: 10 }} />
      </View>

      <Segmented style={s.tabs} label={t.title} value={tab} onChange={setTab} options={TABS.map((x) => ({ value: x.kind, label: t.tabs[x.kind] }))} />

      <ScrollView contentContainerStyle={s.grid}>
        {TABS.find((x) => x.kind === tab)!.items.map((l) => {
          const on = preview[l.kind] === l.id;
          const inUse = effective[l.kind] === l.id;
          const free = isFreeLook(l.id);
          const trial = premium.pro ? null : premium.lookTrialEnds(l.id);
          const st = styleOf({ ...preview, [l.kind]: l.id });
          const text = lookText(l.id, str);
          return (
            <Pressable
              key={l.id}
              onPress={() => pick(l)}
              style={[s.item, on && s.itemOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.itemLabel(text.name, inUse, !free && !premium.pro)}
            >
              <View style={s.thumb}>
                {l.kind === "felt" ? (
                  <View style={s.feltThumb}>
                    <Cloth look={st.felt} hem={{ top: 3, height: 26 }} />
                  </View>
                ) : l.kind === "back" ? (
                  <CardBack size="md" back={st.back} />
                ) : (
                  <CardFace card={cardOf(12, 1)} size="md" deck={st.deck} />
                )}
              </View>
              <Text style={s.itemName} numberOfLines={1}>
                {text.name}
              </Text>
              <Text style={s.itemNote} numberOfLines={1}>
                {inUse ? t.inUse : trial ? t.trialUntil(clock(trial)) : text.note || " "}
              </Text>
              {!free && !premium.pro && (
                <View style={s.tag}>
                  <ProTag small />
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {locked && currentLook && (
        <View style={[s.footer, { paddingBottom: insets.bottom + 14 }]}>
          <Text style={s.footerNote}>{failed ? str.premium.adFailed : t.previewOf(name(currentLook.id))}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {premium.adsAvailable && (
              <Button3D tone="plain" style={{ flex: 1 }} label={busy ? str.premium.wait : t.tryIt} disabled={busy} onPress={tryIt} />
            )}
            <Button3D
              style={{ flex: 1 }}
              label={t.allInPro}
              onPress={() => {
                cancel();
                premium.showPaywall("looks");
              }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg },
  preview: { marginHorizontal: 16, height: 190, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", paddingTop: 34, borderWidth: 3, borderColor: P.ink },
  tabs: { marginHorizontal: 16, marginTop: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, padding: 16 },
  item: { width: "31%", flexGrow: 1, maxWidth: "33%", alignItems: "center", gap: 6, borderRadius: 9, borderWidth: 2, borderColor: P.ink, backgroundColor: P.surface, paddingVertical: 12, paddingHorizontal: 6 },
  itemOn: { backgroundColor: "#F9E3B4" },
  thumb: { height: 72, alignItems: "center", justifyContent: "center" },
  feltThumb: { width: 84, height: 68, borderWidth: 2, borderColor: P.ink, overflow: "hidden" },
  itemName: { color: P.text, fontSize: 13, fontWeight: "700" },
  itemNote: { color: P.muted, fontSize: 12.5 },
  tag: { position: "absolute", right: 6, top: 6 },
  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 8, borderTopWidth: 1, borderTopColor: P.line },
  footerNote: { color: P.textSoft, fontSize: 13, textAlign: "center" },
});
