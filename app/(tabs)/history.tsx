import { useCallback, useEffect } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { getTransactionHistory } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { ErrorText, s } from "@/components/ui";
import { TxnRow } from "@/components/TxnRow";
import { colors } from "@/lib/theme";

export default function History() {
  const { data, error, loading, reload } = useAsync(getTransactionHistory);

  useFocusEffect(useCallback(() => {
    // The History tab is mounted in the background; refresh without a blocking spinner.
    void reload(false);
  }, [reload]));

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active || !user) return;
      channel = supabase
        .channel(`history-transactions-${user.id}`)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "transactions",
          filter: `user_id=eq.${user.id}`,
        }, () => { void reload(false); })
        .subscribe();
    });
    return () => {
      active = false;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [reload]);

  const visibleTransactions = data ?? [];
   return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, transform: [{ translateY: -8 }] }}
      data={visibleTransactions}
      keyExtractor={(t) => t.id}
      renderItem={({ item }) => <View style={{ transform: [{ translateY: -8 }] }}><TxnRow t={item} /></View>}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
      ListHeaderComponent={<View style={{ paddingTop: 8, paddingBottom: 12 }}><Text style={[s.muted, { fontSize: 14, marginBottom: 8 }]}>Every credit and debit on your USD balance.</Text><ErrorText>{error}</ErrorText></View>}
      ListEmptyComponent={<Text style={[s.muted, { paddingTop: 24, textAlign: "center" }]}>No transactions yet.</Text>}
    />
  );
}
