import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { PinField } from "@/components/pickers";
import { nativeBiometricStatus, registerNativePaymentDevice, revokeNativePaymentDevice, deleteNativePaymentKey } from "@/lib/native-payment";
import { setLockEnabled } from "@/lib/biometric";

export default function Security() {
  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <FingerprintSetting />
      <ChangePin />
      <ChangePassword />
    </ScrollView>
  );
}

function FingerprintSetting() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from("profiles").select("biometrics_enabled").single()
      .then(({ data, error }) => {
        if (!error) setEnabled(data?.biometrics_enabled === true);
        setReady(true);
      });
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
          await setLockEnabled(true);
        } catch (registrationError) {
          await supabase.from("profiles").update({ biometrics_enabled: false }).eq("id", userData.user.id);
          await deleteNativePaymentKey().catch(() => undefined);
          throw registrationError;
        }
        setEnabled(true);
      } else {
        await revokeNativePaymentDevice().catch(() => undefined);
        await deleteNativePaymentKey();
        await setLockEnabled(false);
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error("Please sign in again.");
        const { error } = await supabase.from("profiles")
          .update({ biometrics_enabled: false }).eq("id", userData.user.id);
        if (error) throw error;
        setEnabled(false);
      }
    } catch (e) {
      Alert.alert("Fingerprint payments", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.h2}>Fingerprint payments</Text>
          <Text style={s.muted}>Use your fingerprint to unlock BIDEX and approve payments. You can choose Use PIN instead when paying.</Text>
          <Text style={{ color: enabled ? "#16A34A" : "#777", fontSize: 12, fontWeight: "600" }}>{ready ? (enabled ? "ON" : "OFF") : "Loading..."}</Text>
        </View>
        <Switch value={enabled} onValueChange={toggle} disabled={!ready || busy} accessibilityLabel="Fingerprint payments" />
      </View>
    </Card>
  );
}

function ChangePin() {
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setBusy(true); setError(null);
    try {
      const { error } = await supabase.rpc("change_pin", { _old_pin: oldPin, _new_pin: newPin });
      if (error) throw error;
      Alert.alert("PIN changed", "Use your new PIN for payments.");
      setOldPin(""); setNewPin("");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  return (
    <Card>
      <Text style={s.h2}>Change transaction PIN</Text>
      <PinField label="Current PIN" value={oldPin} onChange={setOldPin} />
      <PinField label="New PIN" value={newPin} onChange={setNewPin} />
      <ErrorText>{error}</ErrorText>
      <Button title="Update PIN" onPress={save} loading={busy} disabled={oldPin.length !== 4 || newPin.length !== 4} />
      <Text style={[s.muted, { fontSize: 12 }]}>Forgot your PIN? Contact support from Socials to have it reset.</Text>
    </Card>
  );
}

function ChangePassword() {
  const [pw, setPw] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return Alert.alert("Couldn't change password", error.message);
    setPw(""); Alert.alert("Password changed");
  }
  return (
    <Card>
      <Text style={s.h2}>Change password</Text>
      <View style={{ position: "relative", justifyContent: "center" }}>
        <Field label="New password" value={pw} onChangeText={setPw} secureTextEntry={!showPassword} autoComplete="new-password" />
        <Pressable
          onPress={() => setShowPassword((visible) => !visible)}
          accessibilityRole="button"
          accessibilityLabel={showPassword ? "Hide password" : "Show password"}
          style={{ position: "absolute", right: 14, top: 35, padding: 8 }}
        >
          <Text style={{ fontSize: 20, color: "#777" }}>{showPassword ? "◉" : "◎"}</Text>
        </Pressable>
      </View>
      <Button title="Update password" onPress={save} loading={busy} disabled={pw.length < 6} />
    </Card>
  );
}
