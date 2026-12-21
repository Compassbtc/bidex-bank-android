import { useCallback, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { getDashboard } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Loading, s } from "@/components/ui";
import { TxnRow } from "@/components/TxnRow";
import { colors, usd } from "@/lib/theme";

const SERVICES = [
  { href: "/utilities", icon: "📱", title: "Airtime & data", sub: "Top up any network, pay bills" },
  { href: "/betting", icon: "⚽", title: "Football", sub: "Fund bet and check livescores" },
  { href: "/marketplace", icon: "🛒", title: "Marketplace", sub: "SMS numbers, social accounts" },
  { href: "/(tabs)/invest", icon: "📈", title: "Invest", sub: "Create and manage fixed deposits" },
] as const;

export default function Home() {
  const { data, error, loading, reload } = useAsync(getDashboard);
  const [hidden, setHidden] = useState(false);
  const hasFocused = useRef(false);
  useFocusEffect(useCallback(() => {
    // useAsync already loads the dashboard on mount. Skip a duplicate request
    // on the first focus, then refresh when returning to Home later.
    if (hasFocused.current) reload();
    else hasFocused.current = true;
  }, [reload]));

  if (loading && !data) return <Loading />;
  const p = data?.profile;
  const locked = (data?.investments ?? []).filter((i) => i.status === "active").reduce((a, i) => a + Number(i.amount), 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: 2 }] }]} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <Text style={s.muted}>Welcome back{p?.full_name ? `, ${p.full_name.split(" ")[0]}` : ""}</Text>
        <ErrorText>{error}</ErrorText>
        <View style={{ backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 26, paddingHorizontal: 20, gap: 6 }}>
          <View style={s.row}>
            <Text style={{ color: "#D1FAE5", paddingVertical: 4, fontSize: 14 }}>USD BALANCE</Text>
            <Pressable onPress={() => setHidden((h) => !h)} accessibilityLabel={hidden ? "Show balance" : "Hide balance"} hitSlop={12}>
              <Text style={{ color: "#fff" }}>{hidden ? "Show" : "Hide"}</Text>
            </Pressable>
          </View>
          <Text style={{ color: "#fff", fontSize: 34, fontWeight: "700" }}>{hidden ? "••••••" : usd(p?.balance)}</Text>
          {locked > 0 && <Text style={{ color: "#D1FAE5", fontSize: 16 }}>Fixed deposits: {hidden ? "••••" : usd(locked)}</Text>}
          {p?.frozen && <Text style={{ color: "#FECACA", fontWeight: "600" }}>Your account is frozen. Contact support.</Text>}
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Button title="Deposit" onPress={() => router.push("/deposit")} style={{ flex: 1 }} />
          <Button title="Withdraw" variant="outline" onPress={() => router.push("/withdraw")} style={{ flex: 1 }} />
          <Button title="Send" variant="outline" onPress={() => router.push("/transfer")} style={{ flex: 1 }} />
        </View>
        <View style={{ transform: [{ translateY: 2 }] }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {SERVICES.map((x) => (
            <Pressable key={x.href} onPress={() => router.push(x.href)} style={({ pressed }) => [{ width: "47%", flexGrow: 1, backgroundColor: colors.accent, borderRadius: 16, padding: 14, gap: 4 }, pressed && { opacity: 0.8 }]}>
              <Text style={{ fontSize: 22 }}>{x.icon}</Text>
              <Text style={{ color: colors.primary, fontWeight: "700" }}>{x.title}</Text>
              <Text style={[s.muted, { fontSize: 12 }]}>{x.sub}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ transform: [{ translateY: 12 }] }}>
        <Card>
          <View style={s.row}>
            <Text style={s.h2}>Recent activity</Text>
            <Pressable onPress={() => router.push("/(tabs)/history")}><Text style={{ color: colors.primary }}>See all</Text></Pressable>
          </View>
          {(data?.transactions ?? []).length === 0 ? (
            <Text style={s.muted}>No transactions yet. Fund your USD balance to get started.</Text>
          ) : (
            data!.transactions.slice(0, 5).map((t) => <TxnRow key={t.id} t={t} />)
          )}
        </Card>
        </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
