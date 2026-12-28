import { useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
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
  const params = useLocalSearchParams<{ status?: string; email?: string; message?: string }>();
  const [message, setMessage] = useState("Checking your email confirmation...");
  const [busy, setBusy] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    let handled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    async function handleStatus(status?: string, email?: string, errorMessage?: string) {
      if (handled || !status) return;
      handled = true;
      if (status === "success") {
        setSuccess(true);
        setMessage(email
          ? `Your new email address (${email}) has been confirmed and updated successfully.`
          : "Your new email address has been confirmed and updated successfully.");
        setBusy(false);
        // The backend has already confirmed the email and updated the profile.
        // Refresh the local Supabase session without holding the success screen open.
        void Promise.race([
          supabase.auth.refreshSession(),
          new Promise((resolve) => setTimeout(resolve, 5000)),
        ]).catch((error) => console.warn("Email confirmed; session refresh will retry later:", error));
        return;
      }
      if (status === "error") {
        setSuccess(false);
        setMessage(errorMessage || "The email confirmation link could not be completed. Request a new link.");
        setBusy(false);
      }
    }

    if (params.status) {
      void handleStatus(params.status, params.email, params.message);
      return () => { active = false; };
    }

    async function handleUrl(url: string | null) {
      if (!active || !url || !url.startsWith("bidex://auth/email-confirmation") || handled) return;
      const query = readParams(url);
      await handleStatus(query.get("status") ?? undefined, query.get("email") ?? undefined, query.get("message") ?? undefined);
      if (query.get("status")) return;
      handled = true;
      try {
        const tokenHash = query.get("token_hash");
        const accessToken = query.get("access_token");
        const refreshToken = query.get("refresh_token");
        const type = query.get("type");
        if (tokenHash) {
          if (type !== "email_change") throw new Error("This link is not an email-change confirmation link.");
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email_change" });
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (error) throw error;
        } else {
          const errorCode = query.get("error_description") || query.get("error");
          throw new Error(errorCode ? decodeURIComponent(errorCode.replace(/\\+/g, " ")) : "The confirmation link is incomplete or has expired. Request a new email-change link.");
        }
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        const confirmedEmail = data.user?.email?.trim();
        if (!data.user || !confirmedEmail || !data.user.email_confirmed_at) {
          throw new Error("Supabase did not confirm the new email address. Please request a new link.");
        }
        const { error: profileError } = await supabase.from("profiles").update({ email: confirmedEmail }).eq("id", data.user.id);
        if (profileError) throw profileError;
        if (active) { setSuccess(true); setMessage("Your email address has been confirmed and updated successfully."); }
      } catch (error) {
        if (active) { setSuccess(false); setMessage(error instanceof Error ? error.message : "We could not confirm this email address."); }
      } finally {
        if (active) setBusy(false);
      }
    }

    timeout = setTimeout(() => {
      if (active && !handled) {
        handled = true;
        setSuccess(false);
        setMessage("The confirmation link did not open in BIDEX. Return to the app; if your email has not updated, request a new confirmation link.");
        setBusy(false);
      }
    }, 2500);

    void Linking.getInitialURL().then((url) => handleUrl(url)).catch(() => {});
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleUrl(url); });
    return () => {
      active = false;
      if (timeout) clearTimeout(timeout);
      subscription.remove();
    };
  }, [params.status, params.email, params.message]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[s.screen, { flexGrow: 1, justifyContent: "center", paddingBottom: 28 }]}
        >
          <View style={{ alignItems: "center", gap: 14, paddingVertical: 36 }}>
            <Text style={{ color: success ? "#14532D" : colors.text, fontSize: 24, fontWeight: "700", textAlign: "center" }}>
              {busy ? "Please wait" : success ? "Email confirmed" : "Email confirmation"}
            </Text>
            <Text style={[s.muted, { textAlign: "center", lineHeight: 23 }]}>{message}</Text>
          </View>
        </ScrollView>
        {!busy && (
          <View style={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 18, backgroundColor: colors.background }}>
            <Button title="Return to BIDEX" onPress={() => router.replace("/security")} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
