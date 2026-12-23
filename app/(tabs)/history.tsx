import { FlatList, RefreshControl, Text, View } from "react-native";
import { getDashboard } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { ErrorText, Loading, s } from "@/components/ui";
import { TxnRow } from "@/components/TxnRow";
import { colors } from "@/lib/theme";

export default function History() {
  const { data, error, loading, reload } = useAsync(getDashboard);
  const successfulTransactions = (data?.transactions ?? []).filter((t) => {
    const status = String(t.status ?? "").trim().toLowerCase();
    return status === "success" || status === "successful" || status === "completed";
  });
  if (loading && !data) return <Loading />;
  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, transform: [{ translateY: -12 }] }}
      data={successfulTransactions}
      keyExtractor={(t) => t.id}
      renderItem={({ item }) => <View style={{ transform: [{ translateY: -16 }] }}><TxnRow t={item} /></View>}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
      ListHeaderComponent={<View style={{ paddingTop: 8, paddingBottom: 12 }}><Text style={[s.muted, { fontSize: 14, marginBottom: 8 }]}>Every credit and debit on your USD balance.</Text><ErrorText>{error}</ErrorText></View>}
      ListEmptyComponent={<Text style={[s.muted, { paddingTop: 24, textAlign: "center" }]}>No transactions yet.</Text>}
    />
  );
}