import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { nativeAction } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { biometricSupport, isLockEnabled, setLockEnabled } from "@/lib/biometric";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { Empty, PinField } from "@/components/pickers";
import { colors } from "@/lib/theme";

type Recipient = { id: string; recipient_email: string; label: string | null };
type Beneficiary = { id: string; label: string | null; account_name: string; account_number: string; bank_name: string; currency: string };

export default function Security() {
  const [lock, setLock] = useState(false);
  const [support, setSupport] = useState<{ hardware: boolean; enrolled: boolean } | null>(null);
  useEffect(() => { isLockEnabled().then(setLock); biometricSupport().then(setSupport); }, []);

  async function toggleLock(on: boolean) {
    try { await setLockEnabled(on); setLock(on); } catch (e) { Alert.alert("Fingerprint unlock", (e as Error).message); }
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={s.h2}>Fingerprint unlock</Text>
            <Text style={s.muted}>{support && !support.enrolled ? "Add a fingerprint or face in your phone's settings first." : "Ask for your fingerprint or face when you open the app."}</Text>
          </View>
          <Switch value={lock} disabled={!support?.enrolled} onValueChange={toggleLock} trackColor={{ true: colors.primary }} />
        </View>
        <Text style={[s.muted, { fontSize: 12 }]}>Transaction security is separate: every PIN-authorized payment or transfer also requires a successful fingerprint or face check. The 4-digit transaction PIN is still required.</Text>
      </Card>
      <ChangePin />
      <ChangePassword />
      <SavedRecipients />
    </ScrollView>
  );
}

function ChangePin() {
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setBusy(true); setError(null);
    try {
      if (newPin !== confirm) throw new Error("The new PINs don't match.");
      const { error } = await supabase.rpc("change_pin", { _old_pin: oldPin, _new_pin: newPin });
      if (error) throw error;
      Alert.alert("PIN changed", "Use your new PIN for payments.");
      setOldPin(""); setNewPin(""); setConfirm("");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  return (
    <Card>
      <Text style={s.h2}>Change transaction PIN</Text>
      <PinField label="Current PIN" value={oldPin} onChange={setOldPin} />
      <PinField label="New PIN" value={newPin} onChange={setNewPin} />
      <PinField label="Confirm new PIN" value={confirm} onChange={setConfirm} />
      <ErrorText>{error}</ErrorText>
      <Button title="Update PIN" onPress={save} loading={busy} disabled={oldPin.length !== 4 || newPin.length !== 4 || confirm.length !== 4} />
      <Text style={[s.muted, { fontSize: 12 }]}>Forgot your PIN? Contact support from Socials to have it reset.</Text>
    </Card>
  );
}

function ChangePassword() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return Alert.alert("Couldn't change password", error.message);
    setPw(""); Alert.alert("Password changed");
  }
  return (
    <Card>
      <Text style={s.h2}>Change password</Text>
      <Field label="New password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" />
      <Button title="Update password" onPress={save} loading={busy} disabled={pw.length < 6} />
    </Card>
  );
}

function SavedRecipients() {
  const people = useAsync(() => nativeAction<Recipient[]>("recipients.list"));
  const banks = useAsync(() => nativeAction<Beneficiary[]>("beneficiaries.list"));
  const remove = (label: string, action: string, id: string, reload: () => void) =>
    Alert.alert("Remove?", label, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: async () => { try { await nativeAction(action, { id }); reload(); } catch (e) { Alert.alert("Couldn't remove", (e as Error).message); } } }]);
  return (
    <Card>
      <Text style={s.h2}>Saved recipients</Text>
      {(people.data ?? []).length + (banks.data ?? []).length === 0 ? <Empty>Nothing saved yet.</Empty> : null}
      {(people.data ?? []).map((r) => (
        <Row key={r.id} title={r.label || r.recipient_email} sub={`BIDEX · ${r.recipient_email}`} onRemove={() => remove(r.recipient_email, "recipients.delete", r.id, people.reload)} />
      ))}
      {(banks.data ?? []).map((b) => (
        <Row key={b.id} title={b.label || b.account_name} sub={`${b.bank_name} · ${b.account_number} · ${b.currency}`} onRemove={() => remove(b.account_name, "beneficiaries.delete", b.id, banks.reload)} />
      ))}
    </Card>
  );
}
const Row = ({ title, sub, onRemove }: { title: string; sub: string; onRemove: () => void }) => (
  <View style={[s.row, { paddingVertical: 8 }]}>
    <View style={{ flex: 1 }}><Text style={s.label}>{title}</Text><Text style={s.muted}>{sub}</Text></View>
    <Pressable onPress={onRemove} hitSlop={10}><Text style={{ color: colors.danger }}>Remove</Text></Pressable>
  </View>
);
