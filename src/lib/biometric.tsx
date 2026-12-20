import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Text, View } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { supabase } from "./supabase";
import { colors } from "./theme";
import { Button, s } from "@/components/ui";

const KEY = "bidex.biometric-lock";
const RELOCK_MS = 30_000;

export async function biometricSupport() {
  const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  return { hardware, enrolled };
}
export const isLockEnabled = async () => (await SecureStore.getItemAsync(KEY)) === "on";
export async function setLockEnabled(on: boolean) {
  if (on) {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Turn on fingerprint unlock" });
    if (!r.success) throw new Error("Fingerprint check was cancelled.");
    await SecureStore.setItemAsync(KEY, "on");
  } else await SecureStore.deleteItemAsync(KEY);
}

/** Covers the app with an unlock screen on launch and after 30s in the background. */
export function BiometricGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const away = useRef<number | null>(null);

  async function unlock() {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Unlock BIDEX", fallbackLabel: "Use device PIN" });
    if (r.success) setLocked(false);
  }

  useEffect(() => {
    isLockEnabled().then((on) => { setLocked(on); setChecked(true); if (on) unlock(); });
    const sub = AppState.addEventListener("change", async (state) => {
      if (state === "background") away.current = Date.now();
      if (state === "active" && away.current && Date.now() - away.current > RELOCK_MS && (await isLockEnabled())) { setLocked(true); unlock(); }
      if (state === "active") away.current = null;
    });
    return () => sub.remove();
  }, []);

  if (!checked) return null;
  if (!locked) return <>{children}</>;
  return (
    <View style={[s.screen, { justifyContent: "center", alignItems: "stretch" }]}>
      <Text style={[s.h1, { textAlign: "center" }]}>BIDEX is locked</Text>
      <Text style={[s.muted, { textAlign: "center" }]}>Use your fingerprint or face to continue.</Text>
      <Button title="Unlock" onPress={unlock} />
      <Button title="Sign out" variant="outline" onPress={async () => { await setLockEnabled(false); await supabase.auth.signOut(); setLocked(false); }} />
      <View style={{ height: 1, backgroundColor: colors.border }} />
    </View>
  );
}