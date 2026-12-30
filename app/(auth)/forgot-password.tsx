import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { recoveryAction } from "@/lib/api";
import { Button, ErrorText, Field, s } from "@/components/ui";
import { colors } from "@/lib/theme";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true); setError(null);
    try {
      await recoveryAction(email.trim());
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        <View style={{ height: 6, backgroundColor: colors.text, marginBottom: 28 }} />
        <Text style={[s.h1, { fontSize: 25 }]}>RECOVER ACCESS</Text>
        <Text style={[s.muted, { marginTop: 8, fontSize: 15 }]}>We’ll email you a secure recovery link. Follow it to set a new password or a new 4-digit transaction PIN.</Text>
        {sent ? (
          <View style={{ marginTop: 28, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface, padding: 18 }}>
            <Text style={{ color: colors.text }}>Recovery link sent to {email}. Check your inbox and spam folder.</Text>
          </View>
        ) : (
          <View style={{ marginTop: 28, gap: 14, transform: [{ translateY: 16 }] }}>
            <View style={{ transform: [{ translateY: -32 }] }}>
              <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            </View>
            <ErrorText>{error}</ErrorText>
            <Button title={busy ? "Sending…" : "SEND RECOVERY LINK"} onPress={submit} loading={busy} disabled={busy || !email.trim()} />
          </View>
        )}
        <Link href="/(auth)/sign-in" style={{ color: colors.text, textAlign: "center", fontSize: 17, fontWeight: "600", marginTop: 28, padding: 8, transform: [{ translateY: 24 }] }}>BACK TO LOGIN</Link>
      </ScrollView>
    </SafeAreaView>
  );
}
