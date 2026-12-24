// A limit was reached (today's hints, an analysis, a big table...): get more
// for a rewarded ad (when ads are on), go for Oczko Pro, or carry on without.
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { useStrings } from "../i18n";
import { BottomSheet } from "../ui/BottomSheet";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { usePremium, type PaywallReason } from "./PremiumProvider";
import type { Reward } from "./wallet";

export function LimitSheet({
  title,
  text,
  reason,
  proLabel,
  ad,
  dismissLabel,
  onClose,
  onGranted,
}: {
  title: string;
  text: string;
  /** The Oczko Pro screen's headline. */
  reason: PaywallReason;
  proLabel: string;
  /** A rewarded ad's offer (hidden when ads are off). */
  ad?: { label: string; reward: Reward };
  dismissLabel?: string;
  onClose: () => void;
  /** The ad was watched to the end and its reward granted. */
  onGranted?: () => void;
}) {
  const premium = usePremium();
  const str = useStrings();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const watch = async () => {
    if (!ad || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await premium.watchAd(ad.reward);
    setBusy(false);
    if (ok) {
      onClose();
      onGranted?.();
    } else setFailed(true);
  };
  const showAd = !!ad && premium.adsAvailable;
  return (
    <BottomSheet
      snapPoints={[showAd ? 410 : 330]}
      dimFrom={0}
      onClose={onClose}
      accessibilityLabel={title}
      header={<Text style={s.title}>{title}</Text>}
    >
      <Text style={s.text}>{text}</Text>
      {showAd && (
        <Pressable onPress={watch} disabled={busy} style={s.ad} accessibilityRole="button" accessibilityLabel={str.premium.limit.adLabel(ad!.label)}>
          <View style={s.play}>{busy ? <ActivityIndicator color={P.ink} /> : <Text style={s.playText}>▶</Text>}</View>
          <View style={{ flex: 1 }}>
            <Text style={s.adTitle}>{str.premium.limit.adTitle(ad!.label)}</Text>
            <Text style={s.adNote}>{failed ? str.premium.adFailed : str.premium.limit.adLength}</Text>
          </View>
        </Pressable>
      )}
      <Pressable
        onPress={() => {
          onClose();
          premium.showPaywall(reason);
        }}
        style={s.pro}
        accessibilityRole="button"
      >
        <View style={{ flex: 1 }}>
          <Text style={s.proTitle}>{proLabel}</Text>
          <Text style={s.proNote}>{str.premium.pro}</Text>
        </View>
        <View style={s.badge}>
          <Text style={s.badgeText}>{str.premium.tag}</Text>
        </View>
      </Pressable>
      <Pressable onPress={onClose} style={s.dismiss} accessibilityRole="button">
        <Text style={s.dismissText}>{dismissLabel ?? str.premium.limit.later}</Text>
      </Pressable>
    </BottomSheet>
  );
}

/** A small "PRO" tag next to a locked option. */
export function ProTag({ small }: { small?: boolean }) {
  const str = useStrings();
  return (
    <View style={[s.badge, small && { paddingHorizontal: 6, paddingVertical: 1 }]}>
      <Text style={[s.badgeText, small && { fontSize: 9 }]}>{str.premium.tag}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  title: { color: P.text, fontFamily: DISPLAY, fontSize: 22, paddingHorizontal: 18 },
  text: { color: P.textSoft, fontSize: 15, lineHeight: 21, marginBottom: 12 },
  ad: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderRadius: 9, borderWidth: 2, borderColor: P.ink, backgroundColor: P.cream, paddingHorizontal: 14, marginBottom: 10 },
  play: { width: 36, height: 36, borderRadius: 18, backgroundColor: P.ochre, borderWidth: 2, borderColor: P.ink, alignItems: "center", justifyContent: "center" },
  playText: { color: P.ink, fontSize: 14 },
  adTitle: { color: P.text, fontSize: 16, fontWeight: "700" },
  adNote: { color: P.muted, fontSize: 13 },
  pro: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderRadius: 9, borderWidth: 2, borderColor: P.ink, backgroundColor: P.ochre, paddingHorizontal: 16 },
  proTitle: { color: P.ink, fontSize: 16, fontWeight: "800" },
  proNote: { color: P.ink, fontSize: 13, fontWeight: "600" },
  badge: { backgroundColor: P.accent, borderRadius: 4, paddingHorizontal: 9, paddingVertical: 2, transform: [{ rotate: "-3deg" }] },
  badgeText: { color: P.onAccent, fontSize: 12.5, fontWeight: "800", letterSpacing: 1 },
  dismiss: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
  dismissText: { color: P.textSoft, fontSize: 15, fontWeight: "600" },
});
