import { useEffect, useState } from "react";
import { Linking } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Loading } from "@/components/ui";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import { prefetchDashboard } from "@/lib/api";

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [dashboardReady, setDashboardReady] = useState(false);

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
    Linking.getInitialURL().then((url) => handleRecoveryUrl(url ?? null));
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleRecoveryUrl(url); });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      setDashboardReady(false);
      return;
    }
    let active = true;
    setDashboardReady(false);
    void prefetchDashboard()
      .catch(() => {})
      .finally(() => { if (active) setDashboardReady(true); });
    return () => { active = false; };
  }, [session, loading]);

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === "(auth)";
    const isResetPassword = segments[0] === "reset-password";
    if (!session && !inAuth && !isResetPassword) router.replace("/(auth)/sign-in");
    if (session && dashboardReady && inAuth) router.replace("/(tabs)");
  }, [session, loading, dashboardReady, segments, router]);

  if (loading || (session && !dashboardReady)) return <Loading />;
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerShadowVisible: false }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ title: "Recover access", headerShown: false }} />
      <Stack.Screen name="withdraw" options={{ title: "Withdraw to bank" }} />
      <Stack.Screen name="security" options={{ title: "Security" }} />
      <Stack.Screen name="socials" options={{ title: "Socials & support" }} />
      <Stack.Screen name="admin" options={{ title: "Admin console" }} />
    </Stack>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}