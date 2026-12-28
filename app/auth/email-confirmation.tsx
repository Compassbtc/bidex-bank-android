import { useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { Button, s } from "@/components/ui";
import { colors } from "@/lib/theme";

function readParams(url: string) {
  const parsed = new URL(url);
  const query = new URLSearchParams(parsed.search);
  const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ""));
  for (const [key, value] of fragment.entries()) query.set(key, value);
  return query;
}

export default function EmailConfirmation() {
  const router = useRouter();
  const [message, setMessage] = useState("Checking your email confirmation...");
  const [busy, setBusy] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    let handled = false;

    async function handleUrl(url: string | null) {
      if (!url || !url.startsWith("bidex://auth/email-confirmation") || handled) return;
      handled = true;
      setBusy(true);
      setMessage("Verifying your new email address...");
      try {
        const params = readParams(url);
        const status = params.get("status");
        if (status === "success") {
          const { error: refreshError } = await supabase.auth.refreshSession();
          if (refreshError) throw refreshError;
          const { data, error: userError } = await supabase.auth.getUser();
          if (userError) throw userError;
          if (!data.user?.email) throw new Error("Your email was confirmed, but BIDEX could not refresh your account. Please sign in again.");
          if (active) { setSuccess(true); setMessage("Your new email address has been confirmed and updated successfully."); }
          return;
        }
        if (status === "error") throw new Error(params.get("message") || "The email confirmation link could not be completed.");

        const tokenHash = params.get("token_hash");
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        const type = params.get("type");

        if (tokenHash) {
          if (type !== "email_change") {
            throw new Error("This link is not an email-change confirmation link.");
          }
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: "email_change",
          });
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        } else {
          const errorCode = params.get("error_description") || params.get("error");
          throw new Error(errorCode ? decodeURIComponent(errorCode.replace(/\+/g, " ")) : "The confirmation link is incomplete or has expired. Request a new email-change link.");
        }

        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        const confirmedEmail = data.user?.email?.trim();
        if (!data.user || !confirmedEmail || !data.user.email_confirmed_at) {
          throw new Error("Supabase did not confirm the new email address. Please request a new link.");
        }

        const { error: profileError } = await supabase
          .from("profiles")
          .update({ email: confirmedEmail })
          .eq("id", data.user.id);
        if (profileError) throw profileError;

        if (active) {
          setSuccess(true);
          setMessage("Your email address has been confirmed and updated successfully.");
        }
      } catch (error) {
        if (active) {
          setSuccess(false);
          setMessage(error instanceof Error ? error.message : "We could not confirm this email address.");
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    void Linking.getInitialURL().then((url) => handleUrl(url));
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleUrl(url); });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={[s.screen, { justifyContent: "center" }]}>
        <View style={{ alignItems: "center", gap: 14, paddingVertical: 36 }}>
          <Text style={{ color: success ? "#14532D" : colors.text, fontSize: 24, fontWeight: "700", textAlign: "center" }}>
            {busy ? "Please wait" : success ? "Email confirmed" : "Email confirmation"}
          </Text>
          <Text style={[s.muted, { textAlign: "center", lineHeight: 23 }]}>{message}</Text>
          {!busy && <Button title="Return to BIDEX" onPress={() => router.replace("/security")} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
