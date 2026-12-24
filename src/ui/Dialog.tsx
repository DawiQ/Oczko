// In-app confirmation dialogs in the app's own look (the system Alert is a
// box that clashes with it).
//
//   const confirm = useConfirm();
//   if (await confirm({ title, message, confirmText, destructive: true })) ...
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { useStrings } from "../i18n";
import { Button3D } from "./Button3D";
import { DISPLAY } from "./fonts";
import { P } from "./palette";
import { Squares } from "./Paper";

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText: string;
  cancelText?: string;
  /** The action destroys something (red confirm button). */
  destructive?: boolean;
}

type Confirm = (o: ConfirmOptions) => Promise<boolean>;

const DialogContext = createContext<Confirm | null>(null);

export function useConfirm(): Confirm {
  const confirm = useContext(DialogContext);
  if (!confirm) throw new Error("useConfirm must be used inside <DialogProvider>");
  return confirm;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<ConfirmOptions | null>(null);
  const str = useStrings();
  const { width } = useWindowDimensions();
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>(
    (o) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false); // a newer dialog replaces an open one
        resolver.current = resolve;
        setOpen(o);
      }),
    []
  );

  const close = (ok: boolean) => {
    const r = resolver.current;
    resolver.current = null;
    setOpen(null);
    r?.(ok);
  };

  return (
    <DialogContext.Provider value={confirm}>
      {children}
      <Modal
        visible={open !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => close(false)}
      >
        {open && (
          <View style={s.backdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => close(false)} accessibilityLabel={str.common.close} />
            <View
              style={[s.panel, { width: Math.min(380, width - 2 * PADDING) }]}
              accessibilityViewIsModal
              accessibilityRole="alert"
            >
              <Squares />
              <Text style={s.title}>{open.title}</Text>
              {open.message ? <Text style={s.message}>{open.message}</Text> : null}
              <View style={s.actions}>
                <Button3D label={open.cancelText ?? str.common.cancel} tone="plain" height={48} onPress={() => close(false)} style={s.btn} />
                <Button3D label={open.confirmText} tone={open.destructive ? "danger" : "accent"} height={48} onPress={() => close(true)} style={s.btn} />
              </View>
            </View>
          </View>
        )}
      </Modal>
    </DialogContext.Provider>
  );
}

// Explicit panel width (not "100%"): never wider than the screen minus margins.
const PADDING = 24;

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: P.veil, alignItems: "center", justifyContent: "center", padding: PADDING },
  panel: { backgroundColor: P.bg, borderColor: P.ink, borderWidth: 3, padding: 18, gap: 8, overflow: "hidden" },
  title: { color: P.text, fontSize: 24, lineHeight: 28, fontFamily: DISPLAY },
  message: { color: P.textSoft, fontSize: 16, lineHeight: 22 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1 },
});
