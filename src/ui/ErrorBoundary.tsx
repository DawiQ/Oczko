// The last line of defence: an error while drawing a screen shows a plain
// message with a way back instead of closing the app. "Back" mounts the
// children afresh (they start in the lobby; games and statistics are saved).
import { Component, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useStrings } from "../i18n";
import { Button3D } from "./Button3D";
import { DISPLAY } from "./fonts";
import { P } from "./palette";
import { Page } from "./Paper";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(e: unknown) {
    console.warn("oczko: a screen failed", e);
  }

  render() {
    return this.state.failed ? <Crash onBack={() => this.setState({ failed: false })} /> : this.props.children;
  }
}

function Crash({ onBack }: { onBack: () => void }) {
  const str = useStrings();
  return (
    <View style={s.screen} accessibilityRole="alert">
      <Page />
      <Text style={s.title} accessibilityRole="header">
        {str.ui.crash.title}
      </Text>
      <Text style={s.text}>{str.ui.crash.text}</Text>
      <Button3D label={str.table.matchEnd.lobby} big onPress={onBack} testID="crash-back" />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.bg, justifyContent: "center", padding: 24, gap: 14 },
  title: { color: P.text, fontFamily: DISPLAY, fontSize: 28 },
  text: { color: P.textSoft, fontSize: 15, lineHeight: 22, marginBottom: 10 },
});
