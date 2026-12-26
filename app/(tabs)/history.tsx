import { FlatList, RefreshControl, Text, View } from "react-native";
import { getTransactionHistory } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { ErrorText, Loading, s } from "@/components/ui";
import { TxnRow } from "@/components/TxnRow";
import { colors } from "@/lib/theme";

export default function History() {
  const { data, error, loading, reload } = useAsync(getTransactionHistory);
  const visibleTransactions = (data?.transactions ?? []).filter((t) => {
    const status = String(t.status ?? "").trim().toLowerCase();
    return status !== "pending";
  });
  if (loading && !data) return <Loading />;
  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, transform: [{ translateY: -8 }] }}
      data={visibleTransactions}
      keyExtractor={(t) => t.id}
      renderItem={({ item }) => <View style={{ transform: [{ translateY: -12 }] }}><TxnRow t={item} /></View>}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
      ListHeaderComponent={<View style={{ paddingTop: 8, paddingBottom: 12 }}><Text style={[s.muted, { fontSize: 14, marginBottom: 8 }]}>Your transactions from the past month.</Text><ErrorText>{error}</ErrorText></View>}
      ListEmptyComponent={<Text style={[s.muted, { paddingTop: 24, textAlign: "center" }]}>No transactions yet.</Text>}
    />
  );
}