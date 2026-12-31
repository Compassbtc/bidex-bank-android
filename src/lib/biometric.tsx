import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Text, View } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { supabase } from "./supabase";
import { registerNativePaymentDevice, deleteNativePaymentKey, revokeNativePaymentDevice } from "./native-payment";
import type { Session } from "@supabase/supabase-js";

const LOGIN_ACCOUNT_KEY = "bidex.biometric-login-account";

function accountStorageKey(kind: "credentials" | "session", userId: string) {
  // SecureStore keys may contain only letters, numbers, ".", "-", and "_".
  // Use a safe separator and sanitize the account ID before building the key.
  const safeUserId = userId.replace(/[^A-Za-z0-9._-]/g, "_");
  return `bidex.biometric-login-${kind}-${safeUserId}`;
}

export async function isBiometricLoginEnabled(userId?: string) {
  const id = userId ?? await SecureStore.getItemAsync(LOGIN_ACCOUNT_KEY);
  if (!id) return false;
  const { data, error } = await supabase
    .from("profiles")
    .select("biometrics_enabled")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data?.biometrics_enabled === true;
}

export async function hasBiometricLoginCredentials(userId: string) {
  return (await SecureStore.getItemAsync(accountStorageKey("credentials", userId))) !== null;
}

export async function canBiometricLogin() {
  // This check runs on the signed-out screen, where Supabase profile reads are
  // blocked by RLS. The credentials are stored only after biometric setup has
  // completed successfully, so use their presence to enable the fingerprint.
  const userId = await SecureStore.getItemAsync(LOGIN_ACCOUNT_KEY);
  if (!userId) return false;
  return hasBiometricLoginCredentials(userId);
}

export async function clearBiometricLoginCredentials(userId: string) {
  await SecureStore.deleteItemAsync(accountStorageKey("credentials", userId));
  const activeUserId = await SecureStore.getItemAsync(LOGIN_ACCOUNT_KEY);
  if (activeUserId === userId) {
    await SecureStore.deleteItemAsync(LOGIN_ACCOUNT_KEY);
  }
}

export async function setActiveBiometricAccount(userId: string) {
  if (userId) await SecureStore.setItemAsync(LOGIN_ACCOUNT_KEY, userId);
}

export async function saveBiometricLoginCredentials(email: string, password: string, userId: string) {
  if (!email.trim() || !password || !userId) throw new Error("Sign in with your email and password to connect biometric login.");
  await SecureStore.setItemAsync(
    accountStorageKey("credentials", userId),
    JSON.stringify({ email: email.trim().toLowerCase(), password }),
  );
  await setActiveBiometricAccount(userId);
}

export async function enableBiometricLogin(email: string, password: string) {
  const { hardware, enrolled } = await biometricSupport();
  if (!hardware || !enrolled) throw new Error("Set up fingerprint or face unlock on your phone first.");
  // Device registration below signs a server challenge with the biometric-
  // protected native key. That signature is the single biometric prompt for
  // enabling login and payment authentication; do not ask again here.
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id;
  if (!userId) throw new Error("Please sign in first.");

  // Enable the account-level setting first because the registration
  // endpoint checks profiles.biometrics_enabled before accepting a device.
  // The previous order caused new accounts to receive the misleading
  // "Enable biometric authorization in BIDEX security settings first" error.
  // If device registration fails, the catch block below rolls this setting back.
  try {
    const { error: profileError } = await supabase.from("profiles")
      .update({ biometrics_enabled: true }).eq("id", userId);
    if (profileError) throw profileError;
    await registerNativePaymentDevice();
    await setLockEnabled(true, false);
    await SecureStore.setItemAsync(accountStorageKey("credentials", userId), JSON.stringify({ email: email.trim(), password }));
    await SecureStore.setItemAsync(LOGIN_ACCOUNT_KEY, userId);
  } catch (setupError) {
    try { await supabase.from("profiles").update({ biometrics_enabled: false }).eq("id", userId); } catch { /* Keep cleanup best-effort. */ }
    await revokeNativePaymentDevice().catch(() => undefined);
    await deleteNativePaymentKey().catch(() => undefined);
    throw setupError;
  }
}

export async function biometricLogin() {
  const userId = await SecureStore.getItemAsync(LOGIN_ACCOUNT_KEY);
  if (!userId || !(await hasBiometricLoginCredentials(userId))) throw new Error("Fingerprint login is not enabled for the last used account. Sign in with your password first.");
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: "Sign in to BIDEX", fallbackLabel: "Use device passcode" });
  if (!result.success) throw new Error("Fingerprint verification was cancelled.");
  const saved = await SecureStore.getItemAsync(accountStorageKey("credentials", userId));
  if (!saved) throw new Error("Please sign in with your password to set up fingerprint login again.");
  const credentials = JSON.parse(saved) as { email: string; password: string };
  const { data, error } = await supabase.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
  if (error || !data.session) throw new Error(error?.message ?? "Fingerprint sign-in failed. Please use your password.");
  await setActiveBiometricAccount(data.session.user.id);
  return data.session;
}

export async function syncBiometricSession(session: Session | null, event: string) {
  if (event === "SIGNED_OUT") {
    // Keep biometric login enabled and its securely stored credentials after logout.
    // The next fingerprint check will authenticate with those credentials again.
    // Keep each account's own preference and encrypted credentials for its next login.
    // Do not carry an active account session into another user's login.
    return;
  }
  if (session) {
    await setActiveBiometricAccount(session.user.id);
    await SecureStore.setItemAsync(accountStorageKey("session", session.user.id), JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token }));
  }
}
import { colors } from "./theme";
import { Button, s } from "@/components/ui";

const KEY = "bidex.biometric-lock";
const RELOCK_MS = 30_000;

export async function biometricSupport() {
  const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  return { hardware, enrolled };
}
export const isLockEnabled = async () => (await SecureStore.getItemAsync(KEY)) === "on";
export async function setLockEnabled(on: boolean, requireAuthentication = true) {
  if (on) {
    if (requireAuthentication) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: "Turn on fingerprint unlock" });
      if (!r.success) throw new Error("Fingerprint check was cancelled.");
    }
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