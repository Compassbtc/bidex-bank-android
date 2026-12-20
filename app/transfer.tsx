import { useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { nativeAction } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";
import { PinField } from "@/components/pickers";

type Recipient = { id: string; recipient_email: string; label: string | null };

// Send USD to another BIDEX user by email (transfer.internal, PIN-authorised).
export default function Transfer() {
  const recipients = useAsync(() => nativeAction<Recipient[]>("recipients.list"));
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [save, setSave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true); setError(null);
    try {
      await nativeAction("transfer.internal", { email: email.trim(), amount: Number(amount), pin, note, saveRecipient: save });
      Alert.alert("Sent", `${usd(amount)} sent to ${email.trim()}.`, [{ text: "Done", onPress: () => router.back() }]);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      {(recipients.data ?? []).length > 0 && (
        <Card>
          <Text style={s.label}>Saved recipients</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {recipients.data!.map((r) => (
              <Pressable key={r.id} onPress={() => setEmail(r.recipient_email)} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.accent }}>
                <Text style={{ color: colors.primary }}>{r.label || r.recipient_email}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      )}
      <Field label="Recipient's BIDEX email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={240} />
      <PinField value={pin} onChange={setPin} />
      <View style={s.row}><Text style={s.label}>Save this recipient</Text><Switch value={save} onValueChange={setSave} trackColor={{ true: colors.primary }} /></View>
      <ErrorText>{error}</ErrorText>
      <Button title="Send money" onPress={send} loading={busy} disabled={!email || !(Number(amount) > 0) || pin.length !== 4} />
    </ScrollView>
  );
}