import { useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { getDashboard, nativeAction } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";
import { PinField } from "@/components/pickers";

const TERMS = [90, 180, 365] as const;

export default function Invest() {
  const { data, error, loading, reload } = useAsync(getDashboard);
  const [amount, setAmount] = useState("");
  const [term, setTerm] = useState<(typeof TERMS)[number]>(90);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit() {
    setBusy(true); setFormError(null);
    try {
      await nativeAction("investment.create", { amount: Number(amount), term_days: term, pin });
      setAmount(""); setPin("");
      Alert.alert("Fixed deposit created", `${usd(amount)} locked for ${term} days.`);
      reload();
    } catch (e) { setFormError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  if (loading && !data) return <Loading />;
  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />} keyboardShouldPersistTaps="handled">
      <ErrorText>{error}</ErrorText>
      <Card>
        <Text style={s.h2}>New fixed deposit</Text>
        <Text style={s.muted}>Available: {usd(data?.profile.balance)}</Text>
        <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Text style={s.label}>Term</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {TERMS.map((t) => (
            <Pressable key={t} onPress={() => setTerm(t)} style={{ flex: 1, padding: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: colors.primary, backgroundColor: term === t ? colors.primary : "transparent" }}>
              <Text style={{ color: term === t ? "#fff" : colors.primary, fontWeight: "600" }}>{t} days</Text>
            </Pressable>
          ))}
        </View>
        <PinField value={pin} onChange={setPin} />
        <ErrorText>{formError}</ErrorText>
        <Button title="Create fixed deposit" onPress={submit} loading={busy} disabled={!(Number(amount) > 0) || pin.length !== 4} />
      </Card>
      <Text style={s.h2}>Your fixed deposits</Text>
      {(data?.investments ?? []).length === 0 && <Text style={s.muted}>No fixed deposits yet.</Text>}
      {(data?.investments ?? []).map((i) => (
        <Card key={i.id}>
          <View style={s.row}><Text style={s.h2}>{usd(i.amount)}</Text><Text style={s.muted}>{i.status}</Text></View>
          <Text style={s.muted}>{i.term_days}-day fixed deposit · {i.apy}% APY</Text>
          <Text style={s.muted}>Matures {new Date(i.maturity_at).toLocaleDateString()} · returns {usd(i.total_return)}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}