import { Text, View } from "react-native";
import type { Txn } from "@/lib/api";
import { colors, usd } from "@/lib/theme";

export function TxnRow({ t }: { t: Txn }) {
  const credit = t.direction === "credit";
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: colors.text, fontWeight: "500" }} numberOfLines={1}>{t.description || t.type}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{new Date(t.created_at).toLocaleString()} · {t.status}</Text>
      </View>
      <Text style={{ fontWeight: "600", color: credit ? colors.success : colors.text }}>{credit ? "+" : "−"}{usd(t.amount)}</Text>
    </View>
  );
}