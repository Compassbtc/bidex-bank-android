import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { getAccountRates, type AccountRates } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Card, s } from "@/components/ui";
import { colors } from "@/lib/theme";

const PREFERRED_FIAT = ["USD", "EUR", "GBP", "NGN", "BRL", "MXN", "COP"];

function formatRate(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(value)
    : "—";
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
    <View style={{ gap: 12 }}>
      <View style={s.row}>
        <Text style={s.muted}>Rates update automatically every 10 seconds.</Text>
        <Pressable onPress={reload}><Text style={{ color: colors.primary, fontWeight: "700" }}>Refresh</Text></Pressable>
      </View>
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
  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.h2}>Rates</Text>
      <RatesTab />
    </ScrollView>
  );
}
