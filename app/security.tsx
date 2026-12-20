import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { PinField } from "@/components/pickers";

export default function Security() {
  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <ChangePin />
      <ChangePassword />
    </ScrollView>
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
