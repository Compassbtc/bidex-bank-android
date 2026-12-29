import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { colors } from "@/lib/theme";

export function Button({ title, onPress, disabled, loading, variant = "primary", style }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean; variant?: "primary" | "outline"; style?: ViewStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }, style]}
    >
      {loading ? <ActivityIndicator color={colors.primaryText} /> : <Text style={s.btnText}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={s.input} {...props} />
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  const [visibleMessage, setVisibleMessage] = useState(children ?? null);
  useEffect(() => {
    setVisibleMessage(children ?? null);
    if (!children) return;
    const timeout = setTimeout(() => setVisibleMessage(null), 10000);
    return () => clearTimeout(timeout);
  }, [children]);
  return visibleMessage ? <Text style={{ color: colors.danger }}>{visibleMessage}</Text> : null;
}
export const Loading = () => <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>;
export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;

export const s = StyleSheet.create({
  screen: { flexGrow: 1, backgroundColor: colors.background, padding: 20, gap: 16 },
  h1: { fontSize: 26, fontWeight: "700", color: colors.text },
  h2: { fontSize: 18, fontWeight: "600", color: colors.text },
  muted: { color: colors.muted },
  label: { fontSize: 14, fontWeight: "500", color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text, backgroundColor: "#fff" },
  btn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  btnOutline: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.primary },
  btnText: { color: colors.primaryText, fontSize: 16, fontWeight: "600" },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});

type AppErrorAlertContextValue = { showError: (title: string, message: string) => void };
const AppErrorAlertContext = createContext<AppErrorAlertContextValue | null>(null);
let appErrorHandler: ((title: string, message: string) => void) | null = null;
export function showAppError(title: string, message: string) { appErrorHandler?.(title, message); }

export function AppErrorAlertProvider({ children }: { children: React.ReactNode }) {
  const [alert, setAlert] = useState<{ title: string; message: string } | null>(null);
  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => setAlert(null), 10000);
    return () => clearTimeout(timeout);
  }, [alert]);
  const showError = (title: string, message: string) => setAlert({ title, message });
  useEffect(() => { appErrorHandler = showError; return () => { appErrorHandler = null; }; }, []);
  return (
    <AppErrorAlertContext.Provider value={{ showError }}>
      {children}
      <Modal visible={Boolean(alert)} transparent animationType="fade" onRequestClose={() => setAlert(null)}>
        <Pressable onPress={() => setAlert(null)} style={{ flex: 1, backgroundColor: "rgba(15, 23, 42, 0.35)", justifyContent: "center", padding: 24 }}>
          <Pressable onPress={() => {}} style={{ width: "100%", maxWidth: 360, alignSelf: "center", backgroundColor: "#FFFFFF", borderRadius: 16, padding: 20, borderWidth: 1, borderColor: "#FECACA" }}>
            <Text style={{ color: colors.danger, fontSize: 17, fontWeight: "800" }}>{alert?.title ?? "Error"}</Text>
            <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21, marginTop: 10 }}>{alert?.message}</Text>
            <Pressable accessibilityRole="button" onPress={() => setAlert(null)} style={{ alignSelf: "flex-end", marginTop: 18, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 9, backgroundColor: colors.primary }}>
              <Text style={{ color: colors.primaryText, fontWeight: "700" }}>Dismiss</Text>
            </Pressable>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 8, textAlign: "right" }}>This message closes automatically after 10 seconds.</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </AppErrorAlertContext.Provider>
  );
}

export function useAppErrorAlert() {
  const context = useContext(AppErrorAlertContext);
  if (!context) throw new Error("useAppErrorAlert must be used inside AppErrorAlertProvider");
  return context.showError;
}
