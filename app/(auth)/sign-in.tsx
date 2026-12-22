import { useState } from "react";
import { useEffect } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { Button, ErrorText, Field, s } from "@/components/ui";
import { colors } from "@/lib/theme";
import { AuthHeader } from "@/components/AuthHeader";
import { biometricLogin, enableBiometricLogin, isBiometricLoginEnabled } from "@/lib/biometric";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fingerprintEnabled, setFingerprintEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { isBiometricLoginEnabled().then(setFingerprintEnabled); }, []);

  async function submit() {
    setBusy(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(error.message);
    else if (!fingerprintEnabled) {
      Alert.alert("Enable fingerprint login?", "Use your fingerprint or face to sign in faster next time.", [
        { text: "Not now", style: "cancel" },
        { text: "Enable", onPress: async () => { try { await enableBiometricLogin(email.trim(), password); setFingerprintEnabled(true); } catch (e) { Alert.alert("Fingerprint setup", e instanceof Error ? e.message : String(e)); } } },
      ]);
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={[s.screen, { justifyContent: "center", transform: [{ translateY: -32 }] }]} keyboardShouldPersistTaps="handled">
          <AuthHeader />
          <Text style={[s.h2, { textAlign: "center", marginBottom: 2 }]}>Sign in to your account</Text>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <View style={{ position: "relative", justifyContent: "center" }}>
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="password" />
            <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={{ position: "absolute", right: 14, top: 35, padding: 8 }}>
              <Text style={{ fontSize: 20, color: "#777" }}>{showPassword ? "◉" : "◎"}</Text>
            </Pressable>
            {fingerprintEnabled ? (
              <Pressable onPress={async () => { setBusy(true); setError(null); try { await biometricLogin(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } }} disabled={busy} accessibilityRole="button" accessibilityLabel="Sign in with fingerprint" style={{ position: "absolute", right: 48, top: 35, padding: 7 }}>
                <Text style={{ fontSize: 20, color: colors.primary }}>🫆</Text>
              </Pressable>
            ) : null}
          </View>
          <ErrorText>{error}</ErrorText>
          <View style={{ marginTop: 12, gap: 12, transform: [{ translateY: 12 }] }}>
            <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
            <Link href="/(auth)/sign-up" style={{ color: colors.primary, textAlign: "center", padding: 8, marginTop: 8 }}>New to BIDEX? Create an account</Link>
            <Link href="/(auth)/forgot-password" style={{ color: colors.primary, textAlign: "center", padding: 8 }}>Forget PIN or Password?</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}