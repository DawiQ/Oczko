// First run: "Jak grasz u siebie?" — five questions, the rules in one
// sentence, "Gotowe" or "Pokaż mi zasady na przykładzie" (the tutorial).
// Layout: docs/mockups, screen 2.
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Rules } from "../engine/rules";
import { useStrings } from "../i18n";
import { RulesEditor } from "../newgame/RulesEditor";
import { preview } from "../newgame/rulesText";
import { Button3D } from "../ui/Button3D";
import { DISPLAY } from "../ui/fonts";
import { P } from "../ui/palette";
import { Page } from "../ui/Paper";

export function Welcome({ initial, onDone, onTutorial }: { initial: Rules; onDone: (r: Rules) => void; onTutorial: (r: Rules) => void }) {
  const insets = useSafeAreaInsets();
  const str = useStrings();
  const t = str.onboarding.welcome;
  const [rules, setRules] = useState(initial);
  const short = preview(rules, str);
  return (
    <View style={[s.screen, { paddingTop: insets.top + 8 }]}>
      <Page />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title} accessibilityRole="header">
          {t.title}
        </Text>
        <Text style={s.sub}>{t.sub}</Text>
        <RulesEditor rules={rules} onChange={setRules} basic />
        <View style={s.preview} accessible accessibilityLabel={t.inShortA11y(short)}>
          <Text style={s.previewText}>
            <Text style={{ color: P.text, fontWeight: "700" }}>{t.inShort}</Text>
            {short}
          </Text>
        </View>
      </ScrollView>
      <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button3D label={t.done} big onPress={() => onDone(rules)} testID="welcome-done" />
        <Pressable onPress={() => onTutorial(rules)} style={s.link} accessibilityRole="button" accessibilityLabel={t.tutorial}>
          <Text style={s.linkText}>{t.tutorial}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg },
  content: { paddingHorizontal: 16, paddingBottom: 16 },
  title: { color: P.text, fontFamily: DISPLAY, fontSize: 32, lineHeight: 37, marginTop: 6 },
  sub: { color: P.muted, fontSize: 14, marginTop: 6, lineHeight: 20 },
  preview: { marginTop: 18, backgroundColor: P.surface2, borderRadius: 9, borderWidth: 2, borderColor: P.ink, padding: 14 },
  previewText: { color: P.textSoft, fontSize: 14, lineHeight: 20 },
  footer: { paddingHorizontal: 16, paddingTop: 8, gap: 6, borderTopWidth: 1, borderTopColor: P.line },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  linkText: { color: P.accent, fontFamily: DISPLAY, fontSize: 17 },
});
