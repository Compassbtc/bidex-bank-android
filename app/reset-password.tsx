import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { Button, ErrorText, Field, s } from "@/components/ui";
import { PinField } from "@/components/pickers";
import { colors } from "@/lib/theme";

export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!password && !pin) { setError("Set a new password, a new PIN, or both."); return; }
    if (password && password.length < 6) { setError("Password must contain at least 6 characters."); return; }
    if (password && password !== confirmPassword) { setError("Passwords do not match."); return; }
    if (pin && !/^\\d{4}$/.test(pin)) { setError("PIN must be exactly 4 digits."); return; }
    if (pin && pin !== confirmPin) { setError("PINs do not match."); return; }

    setBusy(true);
    if (password) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) { setBusy(false); setError(error.message); return; }
    }
    if (pin) {
      const { error } = await supabase.rpc("reset_pin", { _new_pin: pin });
      if (error) { setBusy(false); setError(error.message); return; }
    }
    await supabase.auth.signOut();
    setBusy(false);
    Alert.alert("Saved", "Please sign in with your new details.", [
      { text: "OK", onPress: () => router.replace("/(auth)/sign-in") },
    ]);
  }

  const eye = (visible: boolean, toggle: () => void, label: string) => (
    <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={visible ? "Hide " + label : "Show " + label} style={{ position: "absolute", right: 10, top: 35, padding: 8 }}>
      <MaterialCommunityIcons name={visible ? "eye" : "eye-off"} size={23} color="#4B4B4B" />
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        <View style={{ height: 6, backgroundColor: colors.text, marginBottom: 28 }} />
        <Text style={[s.h1, { fontSize: 28 }]}>New credentials</Text>
        <Text style={[s.muted, { marginTop: 8 }]}>Fill in only what you want to change.</Text>
        <View style={{ marginTop: 28, gap: 14 }}>
          <View style={{ position: "relative", justifyContent: "center" }}>
            <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="new-password" />
            {eye(showPassword, () => setShowPassword(v => !v), "password")}
          </View>
          <View style={{ position: "relative", justifyContent: "center" }}>
            <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showConfirmPassword} autoComplete="new-password" />
            {eye(showConfirmPassword, () => setShowConfirmPassword(v => !v), "password")}
          </View>
          <PinField label="New PIN" value={pin} onChange={setPin} showToggle />
          <PinField label="Confirm PIN" value={confirmPin} onChange={setConfirmPin} showToggle />
          <ErrorText>{error}</ErrorText>
          <Button title="Save changes" onPress={submit} loading={busy} disabled={!password && !pin} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
