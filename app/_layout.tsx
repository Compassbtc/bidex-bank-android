import React, { useEffect } from "react";
import { Linking } from "react-native";
import { Stack, useRouter, useSegments, usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import { prefetchDashboard, prefetchMemberSince } from "@/lib/api";
import { prefetchFootballLivescore } from "@/components/FootballLivescore";
import { AppState, Modal, Pressable, Text, View, StyleSheet } from "react-native";


void SplashScreen.preventAutoHideAsync().catch(() => {});

const INTERNET_CHECK_URL = "https://web.bidexmobileapp.com/favicon.png";

function OfflineGuard({ children }: { children: React.ReactNode }) {
  const [offline, setOffline] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const checkRef = React.useRef(false);

  const checkConnection = React.useCallback(async () => {
    if (checkRef.current) return;
    checkRef.current = true;
    setChecking(true);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        // Any HTTP response means the device has internet access; a failed
        // request or timeout means the app should show its global offline state.
        await fetch(INTERNET_CHECK_URL, { method: "HEAD", cache: "no-store", signal: controller.signal });
        setOffline(false);
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      setOffline(true);
    } finally {
      checkRef.current = false;
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    void checkConnection();
    const interval = setInterval(() => {
      if (AppState.currentState === "active") void checkConnection();
    }, 10000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkConnection();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [checkConnection]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      <Modal visible={offline} animationType="none" transparent={false} statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <View style={offlineStyles.backdrop}>
          <View style={offlineStyles.card}>
            <View style={offlineStyles.iconCircle}>
              <Text style={offlineStyles.icon}>!</Text>
            </View>
            <Text style={offlineStyles.title}>No internet connection</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void checkConnection()}
              disabled={checking}
              style={({ pressed }) => [offlineStyles.button, pressed && { opacity: 0.85 }]}
            >
              <Text style={offlineStyles.buttonText}>{checking ? "Checking..." : "Try again"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const offlineStyles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    alignItems: "center",
    padding: 24,
    borderRadius: 20,
    backgroundColor: "#F6F8F7",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#EAF3EC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  icon: { color: "#14532D", fontSize: 34, fontWeight: "800" },
  title: { color: "#0F172A", fontSize: 20, fontWeight: "800", textAlign: "center" },
  button: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#14532D",
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 22,
  },
  buttonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const pathname = usePathname();
  const routeKey = segments.length ? `/${segments.join("/")}` : pathname;
  const router = useRouter();
  const [routeRestored, setRouteRestored] = React.useState(false);
  const [preloadedUserId, setPreloadedUserId] = React.useState<string | null>(null);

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
    const userId = session?.user.id;
    if (!userId) {
      setPreloadedUserId(null);
      return;
    }

    let active = true;
    // Keep the app icon visible until dashboard data is actually available.
    // A cached dashboard snapshot counts as ready; otherwise keep retrying
    // until the first successful live dashboard response arrives.
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const preload = async () => {
      try {
        await prefetchDashboard();
        if (!active) return;
        setPreloadedUserId(userId);
        void prefetchMemberSince().catch((error) => {
          console.warn("Member date preload failed; Account will retry:", error);
        });
        void prefetchFootballLivescore().catch((error) => {
          console.warn("Livescore preload failed; it will retry when opened:", error);
        });
      } catch (error) {
        console.warn("Dashboard preload failed; keeping the app icon visible and retrying:", error);
        if (active) retryTimer = setTimeout(() => { void preload(); }, 3000);
      }
    };
    void preload();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [session?.user.id, loading]);

  useEffect(() => {
    const dashboardReady = !session?.user.id || preloadedUserId === session.user.id;
    if (!loading && dashboardReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading, session?.user.id, preloadedUserId]);

  // Restore the last visited route after a process restart. This also keeps
  // the selected sign-in/sign-up/verification screen when the app is resumed
  // after Android has reclaimed its background process.
  useEffect(() => {
    if (loading || routeRestored) return;
    const dashboardReady = !session?.user.id || preloadedUserId === session.user.id;
    if (!dashboardReady) return;
    let active = true;
    void (async () => {
      let savedPath: string | null = null;
      try { savedPath = await SecureStore.getItemAsync("bidex.last.route"); } catch {}
      if (!active) return;
      const savedIsAuth = Boolean(savedPath?.startsWith("/(auth)/"));
      const savedIsRecovery = savedPath === "/reset-password" || savedPath === "/auth/email-confirmation";
      const savedIsProtected = Boolean(savedPath && !savedIsAuth && !savedIsRecovery && savedPath.startsWith("/"));
      if (session && savedIsProtected) {
        if (savedPath !== routeKey) router.replace(savedPath as never);
      } else if (!session && (savedIsAuth || savedIsRecovery)) {
        if (savedPath !== pathname) router.replace(savedPath as never);
      } else if (!session) {
        router.replace("/(auth)/sign-in");
      } else {
        router.replace("/(tabs)");
      }
      setRouteRestored(true);
    })();
    return () => { active = false; };
  }, [session, loading, preloadedUserId, routeRestored, pathname, router]);

  // Persist route changes so Android can reopen the same page if it recreates
  // the app process while the app is in the background.
  useEffect(() => {
    if (!routeRestored || !routeKey || routeKey === "/") return;
    SecureStore.setItemAsync("bidex.last.route", routeKey).catch(() => {});
  }, [routeKey, routeRestored]);

  useEffect(() => {
    if (loading || !routeRestored) return;
    const inAuth = segments[0] === "(auth)";
    const isResetPassword = segments[0] === "reset-password";
    const isEmailConfirmation = segments[0] === "auth" && segments[1] === "email-confirmation";
    const dashboardReady = Boolean(session?.user.id && preloadedUserId === session.user.id);
    if (!session && !inAuth && !isResetPassword && !isEmailConfirmation) router.replace("/(auth)/sign-in");
    if (session && dashboardReady && inAuth) router.replace("/(tabs)");
  }, [session, loading, preloadedUserId, segments, router, routeRestored]);

  if (loading || (session && preloadedUserId !== session.user.id)) return null;
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerShadowVisible: false }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ title: "Recover access", headerShown: false }} />
      <Stack.Screen name="auth/email-confirmation" options={{ title: "Email confirmation", headerShown: false }} />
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
        <OfflineGuard><Gate /></OfflineGuard>
      </AuthProvider>
    </SafeAreaProvider>
  );
}