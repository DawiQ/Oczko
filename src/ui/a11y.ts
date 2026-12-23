// Screen readers: what a sheet or a full-screen panel covers, and speaking
// the table's caption.
import { useEffect } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/** Props of the content under an open sheet or panel. `accessibilityViewIsModal`
 *  works on iOS only; TalkBack needs the content below hidden. */
export const covered = (on: boolean) => ({
  accessibilityElementsHidden: on,
  importantForAccessibility: on ? ("no-hide-descendants" as const) : ("auto" as const),
});

/** Speaks `text` when it changes, on iOS (Android has `accessibilityLiveRegion`,
 *  which iOS ignores). */
export function useAnnounce(text: string): void {
  useEffect(() => {
    if (Platform.OS === "ios" && text) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
}
