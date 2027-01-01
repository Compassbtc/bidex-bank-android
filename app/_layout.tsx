import { SplashScreen } from "./splash";
import React, { useEffect } from "react";
import { Linking } from "react-native";
import { Stack, useRouter, useSegments, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { AppErrorAlertProvider } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { prefetchDashboard, prefetchMemberSince } from "@/lib/api";
import { prefetchFootballLivescore } from "@/components/FootballLivescore";
import { AppState, Modal, Pressable, Text, View, StyleSheet } from "react-native";

// Start signed-out cold launches in the auth group, never on the protected homepage.
export const unstable_settings = { initialRouteName: "(auth)" };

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
  const [skipSignOutSplash, setSkipSignOutSplash] = React.useState(false);
  const [skipSignInSplash, setSkipSignInSplash] = React.useState(false);
  const hadAuthenticatedSession = React.useRef(Boolean(session));
  const [recoveryLinkReady, setRecoveryLinkReady] = React.useState(false);
  const [preloadedUserId, setPreloadedUserId] = React.useState<string | null>(null);
  const recoveryLinkPending = React.useRef(false);

  // A logout is an in-app transition, not a cold launch. Keep the current
  // screen visible while routing to sign-in instead of showing the BIDEX splash.
  useEffect(() => {
    if (session) {
      // Signing in is also an in-app transition. Keep the sign-in screen
      // visible while the dashboard is prepared and Expo Router opens Home.
      if (!hadAuthenticatedSession.current && segments[0] === "(auth)") {
        setSkipSignInSplash(true);
      }
      hadAuthenticatedSession.current = true;
      return;
    }
    if (hadAuthenticatedSession.current) setSkipSignOutSplash(true);
  }, [session, segments]);

  useEffect(() => {
    if (!session && segments[0] === "(auth)" && routeRestored) {
      setSkipSignOutSplash(false);
      hadAuthenticatedSession.current = false;
    }
  }, [session, segments, routeRestored]);

  useEffect(() => {
    if (session && segments[0] === "(tabs)" && preloadedUserId === session.user.id) {
      setSkipSignInSplash(false);
    }
  }, [session, segments, preloadedUserId]);

  useEffect(() => {
    let active = true;
    const handleRecoveryUrl = async (url: string | null) => {
      if (!url || !url.startsWith("bidex://reset-password")) return;

      // Claim the navigation before exchanging the one-time Supabase code.
      // Otherwise the normal authenticated-session gate can briefly route to
      // the dashboard on the first click while the recovery session is saved.
      recoveryLinkPending.current = true;
      setRecoveryLinkReady(false);
      setRouteRestored(false);

      const query = url.split("?")[1]?.split("#")[0] ?? "";
      const fragment = url.split("#")[1] ?? "";
      const params = new URLSearchParams(query);
      const hashParams = new URLSearchParams(fragment);
      const code = params.get("code");
      const access_token = hashParams.get("access_token") ?? params.get("access_token");
      const refresh_token = hashParams.get("refresh_token") ?? params.get("refresh_token");
      const token_hash = params.get("token_hash");
      const type = params.get("type") ?? hashParams.get("type") ?? "recovery";

      try {
        let recoverySessionReady = false;
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) console.warn("Could not exchange recovery code:", error.message);
          recoverySessionReady = !error && Boolean(data.session);
        } else if (access_token && refresh_token) {
          const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
          if (error) console.warn("Could not restore recovery session:", error.message);
          recoverySessionReady = !error && Boolean(data.session);
        } else if (token_hash && type === "recovery") {
          const { data, error } = await supabase.auth.verifyOtp({ token_hash, type: "recovery" });
          if (error) console.warn("Could not verify recovery token:", error.message);
          recoverySessionReady = !error && Boolean(data.session);
        } else {
          const { data, error } = await supabase.auth.getSession();
          recoverySessionReady = !error && Boolean(data.session);
        }

        // Explicitly navigate on both cold-start and already-open app links.
        // Expo Router may otherwise leave the user on the existing homepage
        // when Android delivers a warm-start Linking "url" event.
        if (recoverySessionReady && active) {
          // Navigate only after the one-time recovery code has been exchanged
          // and Supabase has persisted the recovery session. The Stack remains
          // mounted behind the native splash while this happens.
          router.replace("/reset-password");
        } else {
          console.warn("Recovery link did not establish a valid recovery session.");
        }
      } catch (error) {
        console.warn("Recovery link processing failed:", error);
      } finally {
        if (active) {
          // Keep the dashboard gate locked until Expo Router confirms that
          // the recovery screen is the active route.
          setRecoveryLinkReady(true);
        }
      }
    };

    Linking.getInitialURL().then(async (url) => {
      if (url?.startsWith("bidex://reset-password")) {
        await handleRecoveryUrl(url);
      } else if (active) {
        setRecoveryLinkReady(true);
      }
    }).catch(() => {
      if (active) setRecoveryLinkReady(true);
    });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleRecoveryUrl(url);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [router]);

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

  // Keep the native Android BIDEX splash visible from the instant the app
  // opens until authentication and the initial dashboard preload are ready.
  const recoveryRouteActive = segments[0] === "reset-password";
  // Never reveal a route that does not belong to the current auth state.
  // This also covers logout/account switching: the old Home tab stays hidden
  // until Expo Router has completed navigation to the signed-out auth screen.
  const isEmailConfirmationRoute = segments.join("/") === "auth/email-confirmation";
  const routeMatchesSession = recoveryRouteActive || isEmailConfirmationRoute ||
    (session ? (segments[0] === "(tabs)" || segments[0] === "admin") : segments[0] === "(auth)");
  const splashReady = skipSignOutSplash || skipSignInSplash || recoveryRouteActive || (
    !loading && recoveryLinkReady && routeRestored && routeMatchesSession &&
    (!session?.user.id || preloadedUserId === session.user.id)
  );
  // Hand off from Android's native launch screen as soon as this React
  // layout is mounted. The BIDEX wordmark below remains visible until the
  // app has completed its initial routing and required data preparation.
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Release the recovery navigation lock only after the reset form is
  // confirmed as the active route. This prevents a session-update render
  // from winning the race and sending the first click to the dashboard.
  useEffect(() => {
    if (segments[0] === "reset-password") {
      recoveryLinkPending.current = false;
    }
  }, [segments]);

  // Keep the BIDEX splash visible until the correct first screen is active.
  // In particular, never reveal the homepage briefly before redirecting a
  // signed-out user to sign-in.
  useEffect(() => {
    if (loading || !recoveryLinkReady || routeRestored || recoveryLinkPending.current) return;

    const isResetPassword = segments[0] === "reset-password";
    const isEmailConfirmation = segments.join("/") === "auth/email-confirmation";

    // Recovery and email confirmation screens are allowed to render directly.
    if (isResetPassword || isEmailConfirmation) {
      setRouteRestored(true);
      return;
    }

    const dashboardReady = !session?.user.id || preloadedUserId === session.user.id;
    if (!dashboardReady) return;

    if (session) {
      // Authenticated cold starts should land on the homepage. Keep the
      // splash in place until Expo Router confirms that route is active.
      if (segments[0] !== "(tabs)") {
        router.replace("/(tabs)");
        return;
      }
    } else {
      // Signed-out cold starts must land on sign-in without showing the
      // protected homepage for even a single frame.
      if (segments[0] !== "(auth)") {
        router.replace("/(auth)/sign-in");
        return;
      }
    }

    setRouteRestored(true);
  }, [session, loading, recoveryLinkReady, preloadedUserId, routeRestored, pathname, segments, router]);

  useEffect(() => {
    if (loading || !recoveryLinkReady || !routeRestored) return;
    const inAuth = segments[0] === "(auth)";
    const isResetPassword = segments[0] === "reset-password";
    const isEmailConfirmation = segments.join("/") === "auth/email-confirmation";
    const dashboardReady = Boolean(session?.user.id && preloadedUserId === session.user.id);
    if (!session && !inAuth && !isResetPassword && !isEmailConfirmation) router.replace("/(auth)/sign-in");
    if (session && dashboardReady && inAuth) router.replace("/(tabs)");
  }, [session, loading, recoveryLinkReady, preloadedUserId, segments, router, routeRestored]);

  // Keep Expo Router's Stack mounted while the native splash is visible.
  // Recovery deep links must be able to navigate before dashboard preload or
  // normal authenticated routing completes.
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, opacity: splashReady ? 1 : 0 }} pointerEvents={splashReady ? "auto" : "none"} accessible={false}>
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
      </View>
      {!splashReady && (
        <View
          accessibilityLabel="BIDEX"
          accessibilityRole="progressbar"
          style={{
            position: "absolute",
            zIndex: 9999,
            elevation: 9999,
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              color: "#14532D",
              fontFamily: "sans-serif-rounded",
              fontSize: 96,
              fontWeight: "900",
              textShadowColor: "#14532D",
              textShadowOffset: { width: 0.6, height: 0 },
              textShadowRadius: 0.6,
              lineHeight: 112,
              letterSpacing: 2,
              includeFontPadding: true,
              textAlign: "center",
            }}
          >
            BIDEX
          </Text>
        </View>
      )}
    </View>
  );
}


export default function Root() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppErrorAlertProvider>
          <StatusBar style="dark" />
          <OfflineGuard><Gate /></OfflineGuard>
        </AppErrorAlertProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}