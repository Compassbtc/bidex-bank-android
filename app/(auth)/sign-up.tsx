import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { signupAction } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Button, ErrorText, Field, s, useAppErrorAlert } from "@/components/ui";
import { colors } from "@/lib/theme";
import { AuthHeader } from "@/components/AuthHeader";
import { enableBiometricLogin, setActiveBiometricAccount } from "@/lib/biometric";
import { PinField } from "@/components/pickers";

// Two steps, matching /api/native/v1/signup: "send" emails a 6-digit code,
// "verify" checks it and creates the account; then we sign in.
export default function SignUp() {
  const showError = useAppErrorAlert();
  const [step, setStep] = useState<"details" | "code">("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  const sendCode = () => run(async () => {
    if (password.length < 6) throw new Error("Use at least 6 characters for your password.");
    if (!/^\d{4}$/.test(pin)) throw new Error("Choose a 4-digit transaction PIN.");
    const r = await signupAction({ action: "send", email: email.trim() });
    setInfo(r.message ?? "We sent a code to your email."); setStep("code");
  });

  const verify = () => run(async () => {
    await signupAction({ action: "verify", email: email.trim(), code: code.trim(), password, fullName: fullName.trim() });
    const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    if (signedIn.user) await setActiveBiometricAccount(signedIn.user.id);
    // Save the transaction PIN chosen above (only applies while none is set).
    const { error: pinError } = await supabase.rpc("set_signup_pin", { _pin: pin });
    if (pinError) throw new Error("Account created, but your PIN wasn't saved. Set it in Security.");
    // Prompt each newly created account to set up its own biometric credentials.
    Alert.alert("Enable biometrics?", "Set up fingerprint or face authorization for this BIDEX account. After sign-out, you can use biometrics to sign back into this account.", [
      { text: "Not now", style: "cancel" },
      { text: "Enable", onPress: async () => {
        try {
          await enableBiometricLogin(email.trim(), password);
          Alert.alert("Biometrics enabled", "This account is now the last account available for biometric sign-in.");
        } catch (e) {
          showError("Biometric setup", e instanceof Error ? e.message : String(e));
        }
      } },
    ]);
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
        <AuthHeader />
        <View style={{ gap: 16, transform: [{ translateY: -20 }] }}>
        {step === "details" ? (
          <>
            <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <View style={{ position: "relative", justifyContent: "center" }}>
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="new-password" />
              <Pressable onPress={() => setShowPassword((v) => !v)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={{ position: "absolute", right: 14, top: 35, padding: 8 }}>
                <MaterialCommunityIcons name={showPassword ? "eye" : "eye-off"} size={23} color="#4B4B4B" />
              </Pressable>
            </View>
            <PinField label="Choose a 4-digit transaction PIN" value={pin} onChange={setPin} showToggle initiallyVisible />
            <ErrorText>{error}</ErrorText>
            <View style={{ marginTop: 4, transform: [{ translateY: 16 }] }}>
              <Button title="Send verification code" onPress={sendCode} loading={busy} disabled={!fullName || !email || !password || pin.length !== 4} />
            </View>
          </>
        ) : (
          <>
            <Text style={s.muted}>{info} Enter the 6-digit code sent to {email}.</Text>
            <Field label="Verification code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
            <ErrorText>{error}</ErrorText>
            <View style={{ marginTop: 16 }}>
              <Button title="Verify and create account" onPress={verify} loading={busy} disabled={code.length !== 6} />
            </View>
            <View style={{ marginTop: 24 }}>
              <Button title="Resend code" variant="outline" onPress={sendCode} disabled={busy} />
            </View>
          </>
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}