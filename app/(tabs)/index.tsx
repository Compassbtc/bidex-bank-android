import { useCallback, useEffect, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getDashboard } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { ErrorText, Loading, s } from "@/components/ui";
import { TxnRow } from "@/components/TxnRow";
import { colors, usd } from "@/lib/theme";

const ACTIONS = [
  { href: "/deposit", icon: "arrow-down-left", title: "Deposit" },
  { href: "/transfer", icon: "arrow-up-right", title: "Transfer" },
  { href: "/(tabs)/invest", icon: "chart-line", title: "Investment", highlight: true },
  { href: "/marketplace", icon: "storefront-outline", title: "Marketplace" },
  { href: "/utilities", icon: "cellphone", title: "Utility" },
  { href: "/betting", icon: "soccer", title: "Football" },
] as const;

const displayUsd = (value: number | string | null | undefined) =>
  usd(value).replace("$", "").replace(/,/g, ".");

export default function Home() {
  const { data, error, loading, reload } = useAsync(getDashboard);
  const [hidden, setHidden] = useState(false);
  const hasFocused = useRef(false);

  // Warm the routes used by the six home service buttons as soon as Home opens.
  // Their tab screens are also mounted eagerly in the tab layout so their
  // initial data requests can run before the user taps a service.
  useEffect(() => {
    ACTIONS.forEach((action) => {
      try {
        router.prefetch(action.href);
      } catch {
        // The screen's eager mount remains the fallback if route prefetch fails.
      }
    });
  }, []);
  useFocusEffect(useCallback(() => {
    // useAsync already loads the dashboard on mount. Skip a duplicate request
    // on the first focus, then refresh when returning to Home later.
    if (hasFocused.current) reload();
    else hasFocused.current = true;
  }, [reload]));

  if (loading && !data) return <Loading />;
  const p = data?.profile;
  const successfulTransactions = (data?.transactions ?? []).filter((transaction) => {
    const status = String(transaction.status ?? "").trim().toLowerCase();
    return status === "success" || status === "successful" || status === "completed";
  });
  const locked = (data?.investments ?? [])
    .filter((i) => i.status === "active")
    .reduce((total, i) => total + Number(i.amount), 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
      >
        <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: colors.primary, fontSize: 24, fontWeight: "900", letterSpacing: -1.2 }}>BIDEX APP</Text>
          <View style={{ alignItems: "flex-end", flexShrink: 1, paddingLeft: 12 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }} numberOfLines={1}>
              {p?.full_name?.split(" ")[0] ?? ""}
            </Text>
            {!!p?.country && <Text style={{ color: colors.muted, fontSize: 11 }}>{p.country}</Text>}
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, paddingTop: 17 }}>
          <View style={{ backgroundColor: "#14532D", borderRadius: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, marginHorizontal: 1, transform: [{ translateY: -12 }] }}>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontFamily: "sans-serif", fontSize: 24, lineHeight: 24, fontWeight: "800", letterSpacing: -0.72, fontVariant: ["tabular-nums"] }}>USD BALANCE</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, transform: [{ translateY: -2 }] }}>
              <Text style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 29, lineHeight: 29, fontWeight: "800", fontVariant: ["tabular-nums"], letterSpacing: -0.87, flexShrink: 1, transform: [{ translateY: 4 }] }} numberOfLines={1}>
                {hidden ? "••••••" : "$" + displayUsd(p?.balance)}
              </Text>
              <Pressable
                onPress={() => setHidden((value) => !value)}
                accessibilityRole="button"
                accessibilityLabel={hidden ? "Show balance" : "Hide balance"}
                hitSlop={10}
                style={{ padding: 4, transform: [{ translateY: 5 }] }}
              >
                <View style={{ width: 30, height: 30, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 26, lineHeight: 30 }}>👁️</Text>
                  {hidden && <View style={{ position: "absolute", width: 30, height: 2, backgroundColor: "#FFFFFF", transform: [{ rotate: "-45deg" }] }} />}
                </View>
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12, transform: [{ translateY: -2 }] }}>
              <Text style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 27, lineHeight: 27, fontWeight: "800", fontVariant: ["tabular-nums"], letterSpacing: -0.81 }} numberOfLines={1}>
                {hidden ? "••••••" : "$" + displayUsd(locked)}
              </Text>
              <Text style={{ fontSize: 24, lineHeight: 27, marginLeft: 0 }}>🔒</Text>
            </View>
            <Pressable
              onPress={() => router.push("/deposit")}
              accessibilityRole="button"
              style={({ pressed }) => ({
                marginTop: 18,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 7,
                borderRadius: 7,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.25)",
                backgroundColor: "rgba(255,255,255,0.10)",
                paddingHorizontal: 12,
                paddingVertical: 9,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <MaterialCommunityIcons name="plus" size={19} color="#FFFFFF" />
              <Text style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 20, fontWeight: "800", letterSpacing: 0.2 }}>Add Money</Text>
            </Pressable>
            {p?.frozen && <Text style={{ color: "#FECACA", fontWeight: "600", marginTop: 10 }}>Your account is frozen. Contact support.</Text>}
          </View>
        </View>

        <ErrorText>{error}</ErrorText>

        <View style={{ marginTop: 24, paddingHorizontal: 20, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, transform: [{ translateY: -14 }] }}>
          {ACTIONS.map((action) => (
            <Pressable
              key={action.href}
              onPress={() => router.push(action.href)}
              style={({ pressed }) => ({
                width: "31.5%",
                minHeight: 112,
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                paddingVertical: 14,
                paddingHorizontal: 4,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: "#FFFFFF",
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                <MaterialCommunityIcons name={action.icon} size={20} color="#FFFFFF" />
              </View>
              <Text style={{ color: colors.text, fontFamily: "sans-serif", fontSize: 13, fontWeight: "900", textAlign: "center",  }}>{action.title}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ marginTop: 24, paddingHorizontal: 20, transform: [{ translateY: 2 }] }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8, transform: [{ translateY: -10 }] }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>Recent activity</Text>
            <Pressable onPress={() => router.push("/(tabs)/history")}>
              <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "600" }}>View all</Text>
            </Pressable>
          </View>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            {successfulTransactions.length === 0 ? (
              <Text style={{ color: colors.muted, marginTop: 18, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface, padding: 16, fontSize: 14 }}>
                No transactions yet. Fund your USD balance to get started.
              </Text>
            ) : (
              <View style={{ transform: [{ translateY: 2 }] }}>
                {successfulTransactions.slice(0, 2).map((transaction) => <TxnRow key={transaction.id} t={transaction} />)}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
