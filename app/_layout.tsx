import { useEffect } from "react";
import * as Updates from "expo-updates";
import { Linking } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Loading } from "@/components/ui";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const handleRecoveryUrl = async (url: string | null) => {
      if (!url || !url.startsWith("bidex://reset-password")) return;
      const fragment = url.split("#")[1] ?? "";
      const params = new URLSearchParams(fragment);
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (access_token && refresh_token) {
        const { error } = await supabase.auth.setSession({ access_token, refresh_token });
        if (error) console.warn("Could not restore recovery session:", error.message);
      }
    };
    Linking.getInitialURL().then(handleRecoveryUrl);
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleRecoveryUrl(url); });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === "(auth)";
    const isResetPassword = segments[0] === "reset-password";
    if (!session && !inAuth && !isResetPassword) router.replace("/(auth)/sign-in");
    if (session && inAuth) router.replace("/(tabs)");
  }, [session, loading, segments, router]);
  if (loading) return <Loading />;
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerShadowVisible: false }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ title: "Recover access", headerShown: false }} />
      <Stack.Screen name="deposit" options={{ title: "Deposit" }} />
      <Stack.Screen name="transfer" options={{ title: "Send money" }} />
      <Stack.Screen name="withdraw" options={{ title: "Withdraw to bank" }} />
      <Stack.Screen name="utilities" options={{ title: "Airtime, data & bills" }} />
      <Stack.Screen name="betting" options={{ title: "Betting" }} />
      <Stack.Screen name="marketplace" options={{ title: "Marketplace" }} />
      <Stack.Screen name="security" options={{ title: "Security" }} />
      <Stack.Screen name="socials" options={{ title: "Socials & support" }} />
      <Stack.Screen name="admin" options={{ title: "Admin console" }} />
    </Stack>
  );
}

export default function Root() {
  useEffect(() => {
    let mounted = true;
    async function applyAvailableUpdate() {
      if (!Updates.isEnabled) return;
      try {
        const update = await Updates.checkForUpdateAsync();
        if (!mounted || !update.isAvailable) return;
        await Updates.fetchUpdateAsync();
        if (mounted) await Updates.reloadAsync();
      } catch (error) {
        console.warn("BIDEX update check failed:", error);
      }
    }
    void applyAvailableUpdate();
    return () => { mounted = false; };
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}