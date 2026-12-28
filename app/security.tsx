import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { emailChangeAction } from "@/lib/api";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { nativeBiometricStatus, registerNativePaymentDevice, revokeNativePaymentDevice, deleteNativePaymentKey } from "@/lib/native-payment";
import { clearBiometricLoginCredentials, setLockEnabled } from "@/lib/biometric";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";

export default function Security() {
  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -32 }] }]} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 4, marginBottom: 8, transform: [{ translateY: 8 }] }}>
        <Text style={s.muted}>Fix biometrics, change password and email.</Text>
      </View>
      <FingerprintSetting />
      <ChangePassword />
      <ChangeEmail />
    </ScrollView>
  );
}

function FingerprintSetting() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadBiometricSetting() {
      // Restore the last known setting locally first so the switch is ready
      // immediately when the Security page opens.
      try {
        const cached = await SecureStore.getItemAsync("bidex_biometrics_enabled");
        if (active && cached !== null) {
          setEnabled(cached === "true");
          setReady(true);
        }
      } catch {
        // Fall back to the account setting below.
      }

      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        const userId = authData.user?.id;
        if (!userId) {
          if (active) {
            setEnabled(false);
            setReady(true);
          }
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("biometrics_enabled")
          .eq("id", userId)
          .maybeSingle();
        if (error) throw error;
        const saved = data?.biometrics_enabled === true;
        if (active) {
          setEnabled(saved);
          setReady(true);
          await SecureStore.setItemAsync("bidex_biometrics_enabled", String(saved));
        }
      } catch {
        if (active) setReady(true);
      }
    }

    loadBiometricSetting();
    return () => {
      active = false;
    };
  }, []);

  async function toggle(value: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (value) {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) throw new Error("Please sign in again.");
        const status = await nativeBiometricStatus();
        if (!status.available) throw new Error("Set up a strong fingerprint or face unlock on your phone first.");
        const { error } = await supabase.from("profiles")
          .update({ biometrics_enabled: true }).eq("id", userData.user.id);
        if (error) throw error;
        try {
          await registerNativePaymentDevice();
          // Device registration above already performs the biometric-protected
          // signature and displays the one required fingerprint prompt.
          await setLockEnabled(true, false);
        } catch (registrationError) {
          await supabase.from("profiles").update({ biometrics_enabled: false }).eq("id", userData.user.id);
          await deleteNativePaymentKey().catch(() => undefined);
          throw registrationError;
        }
        setEnabled(true);
        await SecureStore.setItemAsync("bidex_biometrics_enabled", "true");
      } else {
        await revokeNativePaymentDevice().catch(() => undefined);
        await deleteNativePaymentKey();
        await setLockEnabled(false);
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error("Please sign in again.");
        const { error } = await supabase.from("profiles")
          .update({ biometrics_enabled: false }).eq("id", userData.user.id);
        if (error) throw error;
        await clearBiometricLoginCredentials(userData.user.id);
        setEnabled(false);
        await SecureStore.setItemAsync("bidex_biometrics_enabled", "false");
      }
    } catch (e) {
      Alert.alert("Enable Biometrics", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.h2}>Enable Biometrics</Text>
          <Text style={s.muted}>Use your biometrics to login and approve payments.</Text>
        </View>
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={{ color: enabled ? "#16A34A" : "#777", fontSize: 12, fontWeight: "600" }}>{enabled ? "ON" : "OFF"}</Text>
          <Switch value={enabled} onValueChange={toggle} disabled={!ready || busy} accessibilityLabel="Enable Biometrics" />
        </View>
      </View>
    </Card>
  );
}



function useSecurityBiometrics() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const result = await supabase.from("profiles").select("biometrics_enabled").eq("id", data.user.id).maybeSingle();
      if (active) setEnabled(result.data?.biometrics_enabled === true);
    })().catch(() => undefined);
    return () => { active = false; };
  }, []);
  return enabled;
}

async function verifySecurityPin(pin: string) {
  const { data, error } = await supabase.rpc("verify_pin", { _pin: pin });
  if (error || data !== true) throw new Error("That Transaction PIN is incorrect.");
}

async function verifySecurityBiometrics() {
  const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  if (!hardware || !enrolled) throw new Error("Set up fingerprint or face unlock on your phone first.");
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Confirm your identity for this security change",
    cancelLabel: "Cancel",
    disableDeviceFallback: true,
    biometricsSecurityLevel: "strong",
  });
  if (!result.success) throw new Error("Biometric verification was cancelled.");
}

function ChangeEmail() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentEmail, setCurrentEmail] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const biometricEnabled = useSecurityBiometrics();
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [authorizationBusy, setAuthorizationBusy] = useState(false);
  const [authorizationPin, setAuthorizationPin] = useState("");
  const [usePin, setUsePin] = useState(false);
  const [authorizationError, setAuthorizationError] = useState<string | null>(null);

  const loadCurrentEmail = useCallback(async () => {
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const user = authData.user;
      if (!user) {
        setCurrentEmail("");
        return;
      }

      // Supabase Auth keeps the old address until the new address is
      // confirmed. Only then synchronize the confirmed address to profiles.
      const confirmedEmail = user.email?.trim() || "";
      const emailIsConfirmed = Boolean(user.email_confirmed_at);
      if (emailIsConfirmed && confirmedEmail) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (profile?.email?.trim().toLowerCase() !== confirmedEmail.toLowerCase()) {
          const { error: syncError } = await supabase
            .from("profiles")
            .update({ email: confirmedEmail })
            .eq("id", user.id);
          if (syncError) throw syncError;
        }
      }
      setCurrentEmail(confirmedEmail);
    } catch {
      const { data } = await supabase.auth.getUser();
      setCurrentEmail(data.user?.email ?? "");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCurrentEmail();
      return undefined;
    }, [loadCurrentEmail]),
  );

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(() => {
      void loadCurrentEmail();
    });
    return () => data.subscription.unsubscribe();
  }, [loadCurrentEmail]);

  async function save() {
    const next = email.trim().toLowerCase();
    setError(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next)) { setError("Enter a valid email address."); return; }
    if (next === currentEmail.toLowerCase()) { setError("That is already your email."); return; }
    setAuthorizationError(null);
    setAuthorizationPin("");
    setUsePin(false);
    setAuthorizationOpen(true);
  }

  async function performUpdate() {
    setBusy(true);
    try {
      const next = email.trim().toLowerCase();
      const result = await emailChangeAction({ action: "send", email: next });
      setAwaitingCode(true);
      setConfirmationCode("");
      setInfo(result.message ?? "A confirmation code was sent to your new email address.");
      setAuthorizationOpen(false);
      Alert.alert("Confirmation code sent", "Enter the 6-digit code sent to your new email address. Your current email will remain unchanged until the code is verified.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setAuthorizationError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  async function verifyEmailCode() {
    setBusy(true);
    setError(null);
    try {
      const next = email.trim().toLowerCase();
      const result = await emailChangeAction({ action: "verify", email: next, code: confirmationCode.trim() });
      const { error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError) throw refreshError;
      setCurrentEmail(result.email ?? next);
      setEmail("");
      setConfirmationCode("");
      setAwaitingCode(false);
      setInfo(null);
      Alert.alert("Email updated", "Your new email address has been verified and saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  function requestAnotherCode() {
    setAuthorizationError(null);
    setAuthorizationPin("");
    setUsePin(false);
    setAuthorizationOpen(true);
  }

  async function withBiometrics() {
    setAuthorizationBusy(true); setAuthorizationError(null);
    try { await verifySecurityBiometrics(); await performUpdate(); }
    catch (e) { setAuthorizationError(e instanceof Error ? e.message : String(e)); }
    finally { setAuthorizationBusy(false); }
  }

  async function withPin() {
    setAuthorizationBusy(true); setAuthorizationError(null);
    try { await verifySecurityPin(authorizationPin); await performUpdate(); }
    catch (e) { setAuthorizationError(e instanceof Error ? e.message : String(e)); }
    finally { setAuthorizationBusy(false); }
  }

  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#EAF3EC", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#14532D", fontSize: 20 }}>@</Text></View>
          <View style={{ flex: 1, gap: 2 }}><Text style={s.h2}>Change email</Text></View>
        </View>
        <Text style={s.label}>Current email</Text>
        <Text style={{ color: "#64748B", paddingVertical: 10 }}>{currentEmail || "Loading..."}</Text>
        {awaitingCode ? (
          <>
            <Text style={s.muted}>{info ?? `Enter the 6-digit code sent to ${email}.`}</Text>
            <Field label="6-digit confirmation code" value={confirmationCode} onChangeText={(value) => setConfirmationCode(value.replace(/\\D/g, "").slice(0, 6))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
            <ErrorText>{error}</ErrorText>
            <Button title="Verify new email" onPress={verifyEmailCode} loading={busy} disabled={confirmationCode.length !== 6} />
            <Button title="Send another code" variant="outline" onPress={requestAnotherCode} disabled={busy} />
          </>
        ) : (
          <>
            <Field label="New email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <ErrorText>{error}</ErrorText>
            <Button title="Update email" onPress={save} loading={busy} disabled={!email.trim()} />
          </>
        )}
      </Card>
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={authorizationBusy || busy} pin={authorizationPin} onPinChange={setAuthorizationPin} onBiometric={withBiometrics} onConfirmPin={withPin} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => setUsePin(false)} onClose={() => { if (!authorizationBusy && !busy) setAuthorizationOpen(false); }} error={authorizationError} title="Confirm security change" />
    </>
  );
}

function ChangePassword() {
  const [pw, setPw] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [busy, setBusy] = useState(false);
  const biometricEnabled = useSecurityBiometrics();
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [authorizationBusy, setAuthorizationBusy] = useState(false);
  const [authorizationPin, setAuthorizationPin] = useState("");
  const [usePin, setUsePin] = useState(false);
  const [authorizationError, setAuthorizationError] = useState<string | null>(null);

  async function save() {
    setAuthorizationError(null);
    setAuthorizationPin("");
    setUsePin(false);
    setAuthorizationOpen(true);
  }

  async function performUpdate() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) throw error;
      setPw("");
      setAuthorizationOpen(false);
      Alert.alert("Password changed");
    } catch (e) {
      setAuthorizationError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  async function withBiometrics() {
    setAuthorizationBusy(true); setAuthorizationError(null);
    try { await verifySecurityBiometrics(); await performUpdate(); }
    catch (e) { setAuthorizationError(e instanceof Error ? e.message : String(e)); }
    finally { setAuthorizationBusy(false); }
  }

  async function withPin() {
    setAuthorizationBusy(true); setAuthorizationError(null);
    try { await verifySecurityPin(authorizationPin); await performUpdate(); }
    catch (e) { setAuthorizationError(e instanceof Error ? e.message : String(e)); }
    finally { setAuthorizationBusy(false); }
  }

  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#EAF3EC", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#14532D", fontSize: 20 }}>▣</Text></View>
          <View style={{ flex: 1, gap: 2 }}><Text style={s.h2}>Change password</Text></View>
        </View>
        <View style={{ position: "relative", justifyContent: "center" }}>
          <Field label="New password" value={pw} onChangeText={setPw} secureTextEntry={!showPassword} autoComplete="new-password" />
          <Pressable onPress={() => setShowPassword((visible) => !visible)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={{ position: "absolute", right: 14, top: 35, padding: 8 }}>
            <MaterialCommunityIcons name={showPassword ? "eye" : "eye-off"} size={23} color="#4B4B4B" />
          </Pressable>
        </View>
        <Button title="Update password" onPress={save} loading={busy} disabled={pw.length < 6} />
      </Card>
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={authorizationBusy || busy} pin={authorizationPin} onPinChange={setAuthorizationPin} onBiometric={withBiometrics} onConfirmPin={withPin} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => setUsePin(false)} onClose={() => { if (!authorizationBusy && !busy) setAuthorizationOpen(false); }} error={authorizationError} title="Confirm security change" />
    </>
  );
}