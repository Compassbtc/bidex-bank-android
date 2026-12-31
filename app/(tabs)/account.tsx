import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Alert, Linking, Pressable, ScrollView, Share, Text, View } from "react-native";
import { getAccountRates, getCachedDashboard, getCachedMemberSince, getDashboard, type AccountRates } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, Loading, s } from "@/components/ui";
import { colors } from "@/lib/theme";

const PREFERRED_FIAT = ["USD", "EUR", "GBP", "NGN", "BRL", "MXN", "COP"];
const WHATSAPP_URL = "https://wa.me/6282144261382";

function formatRate(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(value)
    : "—";
}

function shortDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function RatesTab() {
  const { data, error, loading, reload } = useAsync<AccountRates>(getAccountRates);
  useEffect(() => {
    const timer = setInterval(() => reload(), 10_000);
    return () => clearInterval(timer);
  }, [reload]);

  const rates = data?.rates ?? [];
  const usdWithdrawRate = rates.find((r) => r.code === "USD")?.withdraw_rate ?? 0.95;
  const fiat = rates
    .filter((r) => r.deposit_enabled !== false && r.withdraw_enabled !== false)
    .map((r) => r.code.toUpperCase())
    .filter((code) => !["BIDEX", "USDT"].includes(code))
    .sort((a, b) => {
      const ia = PREFERRED_FIAT.indexOf(a);
      const ib = PREFERRED_FIAT.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b);
    });
  const rows = ["BIDEX", "USDT", ...fiat];

  return (
    <View style={{ gap: 12, paddingTop: 2 }}>
      {error ? <Text style={{ color: "#D32F2F" }}>{error}</Text> : null}
      <Card style={{ padding: 12, gap: 0 }}>
        <View style={{ flexDirection: "row", paddingBottom: 10, borderBottomWidth: 1, borderColor: colors.border }}>
          <Text style={[s.label, { flex: 1, fontSize: 12 }]}>Currency per $1</Text>
          <Text style={[s.label, { flex: 1, textAlign: "right", fontSize: 12 }]}>Deposit</Text>
          <Text style={[s.label, { flex: 1, textAlign: "right", fontSize: 12 }]}>Withdrawal</Text>
        </View>
        {loading && !data ? <Text style={[s.muted, { paddingVertical: 16 }]}>Loading rates…</Text> : null}
        {rows.map((code) => {
          const configured = rates.find((r) => r.code === code);
          const isFiat = fiat.includes(code);
          const deposit = code === "USD" ? configured?.deposit_rate ?? 1
            : isFiat ? configured?.deposit_rate
            : code === "USDT" ? configured?.deposit_rate ?? 1
            : code === "USDC" ? 1 : data?.crypto?.[code as "BIDEX" | "SOL"];
          const withdrawal = code === "USD" ? configured?.withdraw_rate ?? 0.95
            : code === "USDT" ? configured?.withdraw_rate ?? 0.99
            : code === "BIDEX" ? 0.95
            : ["SOL", "USDC"].includes(code) ? usdWithdrawRate
            : isFiat ? configured?.withdraw_rate : null;
          const name = code === "BIDEX" ? "Bidex App" : code === "USDT" ? "Tether" : configured?.name ?? code;
          const depositText = code === "USDT" && configured?.deposit_enabled === false ? "Off" : formatRate(deposit);
          const withdrawalText = code === "BIDEX" ? "$0.95"
            : code === "USDT" && configured?.withdraw_enabled === false ? "Off"
            : formatRate(withdrawal);
          return (
            <View key={code} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 13, borderBottomWidth: 1, borderColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{["BIDEX", "SOL", "USDT", "USDC"].includes(code) ? "$" + code : code}</Text>
                <Text style={s.muted}>{name}</Text>
              </View>
              <Text style={{ flex: 1, textAlign: "right", fontVariant: ["tabular-nums"] }}>{loading && !data ? "…" : depositText}</Text>
              <Text style={{ flex: 1, textAlign: "right", fontVariant: ["tabular-nums"] }}>{loading && !data ? "…" : withdrawalText}</Text>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

export default function Account() {
  const router = useRouter();
  const { data } = useAsync(getDashboard, [], getCachedDashboard());
  const [activeTab, setActiveTab] = useState<"account" | "rates">("account");
  const [memberSince, setMemberSince] = useState<string | null>(getCachedMemberSince());
  const [referralCount, setReferralCount] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return;
      const [profileResult, referralResult, roleResult] = await Promise.all([
        supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
        supabase.rpc("referral_count"),
        supabase.rpc("has_role", { _user_id: user.id, _role: "admin" }),
      ]);
      if (!active) return;
      setMemberSince(getCachedMemberSince() ?? profileResult.data?.created_at ?? user.created_at ?? null);
      setReferralCount(Number(referralResult.data ?? 0));
      setIsAdmin(!roleResult.error && roleResult.data === true);
    })().catch(() => undefined);
    return () => { active = false; };
  }, []);

  const p = data?.profile;

  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -20 }] }]} >
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16 }}>
        {(["account", "rates"] as const).map((tab) => {
          const selected = activeTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: selected ? "#14532D" : "transparent" }}
            >
              <Text style={{ color: selected ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>{tab.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ transform: [{ translateY: -8 }] }}>
      <View style={{ display: activeTab === "rates" ? "flex" : "none" }}>
        <RatesTab />
      </View>
      <View style={{ display: activeTab === "account" ? "flex" : "none" }}>
        <View style={{ gap: 16 }}>
          <View style={{ marginHorizontal: 0, borderRadius: 12, backgroundColor: colors.primary, padding: 24, overflow: "hidden" }}>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 19, fontWeight: "800", marginBottom: 8 }}>Account Holder</Text>
            <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginBottom: 5 }}>{p?.full_name || "—"}</Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 17, fontWeight: "700", marginBottom: 5 }}>{p?.email || "—"}</Text>
            <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>Member Since {shortDate(memberSince)}</Text>
          </View>

          <Card style={{ gap: 12, marginLeft: -6, marginRight: -2, transform: [{ translateY: 12 }] }}>
            <Text style={s.label}>Your referral code</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, minHeight: 46, justifyContent: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 12 }}>
                <Text selectable style={{ color: colors.text, fontFamily: "monospace", fontSize: 16 }}>{p?.referral_code || "—"}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => {
                if (p?.referral_code) void Share.share({ message: p.referral_code });
              }} style={({ pressed }) => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", opacity: pressed ? 0.85 : 1 })}>
                <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>Share</Text>
              </Pressable>
            </View>
            <Text style={s.muted}>♧  {referralCount} friends joined with your code</Text>
          </Card>

          <Pressable
            onPress={() => void Linking.openURL(WHATSAPP_URL)}
            style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 16, transform: [{ translateY: 24 }] }, pressed && { backgroundColor: colors.accent }]}
          >
            <Text style={{ fontSize: 22, color: colors.primary }}>◉</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Customer service</Text>
              <Text style={s.muted}>Chat with us on WhatsApp</Text>
            </View>
            <Text style={{ color: colors.primary, fontSize: 20 }}>›</Text>
          </Pressable>

          {isAdmin && (
            <Pressable onPress={() => router.push("/admin")} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 12, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface, padding: 16, opacity: pressed ? 0.8 : 1 })}>
              <View>
                <Text style={s.label}>Admin dashboard</Text>
                <Text style={s.muted}>Manage users, transactions and app settings</Text>
              </View>
              <Text style={{ color: colors.primary, fontSize: 22 }}>›</Text>
            </Pressable>
          )}
          <View style={{ marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primary, padding: 16, transform: [{ translateY: 32 }] }}>
            <Pressable
              onPress={() => Alert.alert("Sign out?", "", [
                { text: "Cancel", style: "cancel" },
                { text: "SIGN OUT", style: "destructive", onPress: async () => {
                  await supabase.auth.signOut();
                  router.replace("/(auth)/sign-in");
                } },
              ])}
              accessibilityRole="button"
              style={({ pressed }) => ({
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 7,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.25)",
                backgroundColor: "rgba(255,255,255,0.10)",
                paddingHorizontal: 12,
                paddingVertical: 9,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 20, fontWeight: "800", letterSpacing: 0.2 }}>SIGN OUT</Text>
            </Pressable>
          </View>
        </View>
      </View>
      </View>
    </ScrollView>
  );
}
