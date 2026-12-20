import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Loading } from "@/components/ui";
import { colors } from "@/lib/theme";
import { BiometricGate } from "@/lib/biometric";

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === "(auth)";
    if (!session && !inAuth) router.replace("/(auth)/sign-in");
    if (session && inAuth) router.replace("/(tabs)");
  }, [session, loading, segments, router]);
  if (loading) return <Loading />;
  return (
    <Stack screenOptions={{ headerTintColor: colors.primary, headerShadowVisible: false }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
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
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <BiometricGate>
          <Gate />
        </BiometricGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}