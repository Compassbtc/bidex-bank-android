import { useState } from "react";
import { useEffect } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { Button, ErrorText, Field, s } from "@/components/ui";
import { colors } from "@/lib/theme";
import { AuthHeader } from "@/components/AuthHeader";
import { biometricLogin, canBiometricLogin, enableBiometricLogin, hasBiometricLoginCredentials, isBiometricLoginEnabled, setActiveBiometricAccount } from "@/lib/biometric";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fingerprintEnabled, setFingerprintEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { canBiometricLogin().then(setFingerprintEnabled).catch(() => setFingerprintEnabled(false)); }, []);

  async function submit() {
    setBusy(true); setError(null);
    const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setError(error.message);
    else if (signedIn.user) {
      try {
        // Make this the active biometric account even when the user chooses
        // "Not now"; an older account must never receive this account's login.
        await setActiveBiometricAccount(signedIn.user.id);
        const alreadyEnabled = await isBiometricLoginEnabled(signedIn.user.id);
        const credentialsReady = await hasBiometricLoginCredentials(signedIn.user.id);
        setFingerprintEnabled(alreadyEnabled && credentialsReady);
        if (!alreadyEnabled || !credentialsReady) {
          Alert.alert("Enable biometrics?", "Set up your own fingerprint or face authorization for this BIDEX account.", [
            { text: "Not now", style: "cancel" },
            { text: "Enable", onPress: async () => { try { await enableBiometricLogin(email.trim(), password); setFingerprintEnabled(true); } catch (e) { Alert.alert("Biometric setup", e instanceof Error ? e.message : String(e)); } } },
          ]);
        }
      } catch (e) {
        Alert.alert("Biometric status", e instanceof Error ? e.message : String(e));
      }
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
          <AuthHeader />
          <View style={{ transform: [{ translateY: 4 }] }}>
          <View style={{ transform: [{ translateY: -24 }] }}>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          </View>
          <View style={{ position: "relative", justifyContent: "center", transform: [{ translateY: -20 }] }}>
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="password" />
            <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={{ position: "absolute", right: 60, top: 35, padding: 8 }}>
              <MaterialCommunityIcons name={showPassword ? "eye" : "eye-off"} size={23} color="#4B4B4B" />
            </Pressable>
            <Pressable onPress={async () => { setBusy(true); setError(null); try { if (!fingerprintEnabled) throw new Error("Enable biometrics for this email by signing in with your password first."); await biometricLogin(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } }} disabled={busy || !fingerprintEnabled} accessibilityRole="button" accessibilityLabel="Sign in with fingerprint" style={{ position: "absolute", right: 10, top: 31, padding: 7 }}>
              <MaterialCommunityIcons name="fingerprint" size={32} color="#000000" style={{ transform: [{ rotate: "90deg" }] }} />
            </Pressable>
          </View>
          <View style={{ transform: [{ translateY: -24 }] }}><ErrorText>{error}</ErrorText></View>
          <View style={{ marginTop: 12, gap: 12, transform: [{ translateY: -28 }] }}>
            <View style={{ transform: [{ translateY: 16 }] }}>
              <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
            </View>
            <View style={{ height: 41, marginTop: 8 }} />
            <View style={{ transform: [{ translateY: 8 }] }}><Link href="/(auth)/forgot-password" style={{ color: colors.primary, textAlign: "center", padding: 8 }}>FORGET PIN OR PASSWORD</Link></View>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}