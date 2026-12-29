import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, FlatList, Modal, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { adminAction, adminGet } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s, showAppError } from "@/components/ui";
import { Empty, Select } from "@/components/pickers";
import { colors, usd } from "@/lib/theme";

type User = { id: string; full_name: string | null; email: string; balance: number; frozen: boolean; created_at: string };
type Tx = { id: string; user_id: string; type: string; direction: string; amount: number; status: string; description: string | null; created_at: string };
type Inv = { id: string; user_id: string; amount: number; term_days: number; apy: number; status: string; maturity_at: string };
type Rate = { code: string; name: string; symbol: string; deposit_rate: number; withdraw_rate: number; deposit_enabled: boolean; withdraw_enabled: boolean };
type Removed = { id: string; provider: string; service_code: string; service_name: string | null };
type Data = { users: User[]; transactions: Tx[]; investments: Inv[]; rates: Rate[]; settings: Record<string, any> | null; removedServices: Removed[] };

const run = async (fn: () => Promise<unknown>, done: () => void, okMsg?: string) => {
  try { await fn(); if (okMsg) Alert.alert(okMsg); done(); } catch (e) { showAppError("Action failed", (e as Error).message); }
};
const confirm = (title: string, body: string, onYes: () => void) =>
  Alert.alert(title, body, [{ text: "Cancel", style: "cancel" }, { text: "Confirm", style: "destructive", onPress: onYes }]);

// Admin console over /api/native/v1/admin. The server verifies the admin role on every request.
export default function Admin() {
  const { data, error, loading, reload } = useAsync(() => adminGet<Data>());
  // Keep the native admin dashboard current like the web dashboard, even while it stays open.
  const refreshInFlight = useRef(false);
  useEffect(() => {
    const timer = setInterval(async () => {
      if (refreshInFlight.current) return;
      refreshInFlight.current = true;
      try { await reload(false); } finally { refreshInFlight.current = false; }
    }, 60_000);
    return () => clearInterval(timer);
  }, [reload]);
  const [tab, setTab] = useState("users");
  const [txTab, setTxTab] = useState("transactions");
  if (loading && !data) return <Loading />;
  if (!data) return <View style={s.screen}><ErrorText>{error ?? "Not authorised."}</ErrorText></View>;
  // Guard the dashboard against incomplete/null collections returned by older
  // API deployments so one malformed section cannot crash the whole app.
  const safeData: Data = {
    users: Array.isArray(data.users) ? data.users.filter(Boolean) : [],
    transactions: Array.isArray(data.transactions) ? data.transactions.filter(Boolean) : [],
    investments: Array.isArray(data.investments) ? data.investments.filter(Boolean) : [],
    rates: Array.isArray(data.rates) ? data.rates.filter(Boolean) : [],
    settings: data.settings && typeof data.settings === "object" && !Array.isArray(data.settings) ? data.settings : null,
    removedServices: Array.isArray(data.removedServices) ? data.removedServices.filter(Boolean) : [],
  };
  const tabButtons = (
    <View style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 18, backgroundColor: "#F1F1F1" }}>
      {[
        { value: "users", label: `Users (${safeData.users.length})` },
        { value: "tx", label: "Txs" },
        { value: "rates", label: "Rates" },
        { value: "settings", label: "Settings" },
      ].map((item) => {
        const active = tab === item.value;
        return (
          <Pressable key={item.value} onPress={() => setTab(item.value)} accessibilityRole="tab" accessibilityState={{ selected: active }}
            style={{ flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", paddingVertical: 9, paddingHorizontal: 3, borderRadius: 14, backgroundColor: active ? colors.primary : "transparent" }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: active ? "#fff" : "#555", fontWeight: active ? "600" : "500", fontSize: 14 }}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (tab === "tx") {
    return (
      <View style={[s.screen, { flex: 1 }]}>
        {tabButtons}
        <View style={{ height: 44, flexDirection: "row", gap: 4, padding: 4, borderRadius: 16, backgroundColor: "#F1F1F1" }}>
          {[{ value: "transactions", label: "Transactions" }, { value: "investments", label: "Fixed deposits" }].map((item) => {
            const active = txTab === item.value;
            return (
              <Pressable key={item.value} onPress={() => setTxTab(item.value)} accessibilityRole="tab" accessibilityState={{ selected: active }}
                style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: active ? "#fff" : "transparent", elevation: active ? 1 : 0 }}>
                <Text style={{ color: active ? "#111" : "#555", fontSize: 14, fontWeight: active ? "600" : "500" }}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {txTab === "transactions"
          ? <Transactions txs={safeData.transactions} users={safeData.users} reload={reload} loading={loading} />
          : <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled"><Investments invs={safeData.investments} users={safeData.users} reload={reload} /></ScrollView>}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      {tabButtons}
      {tab === "users" && <Users users={safeData.users} reload={reload} />}
      {tab === "rates" && <Rates rates={safeData.rates} reload={reload} />}
      {tab === "settings" && (
        <>
          <Settings settings={safeData.settings} reload={reload} />
          <Services removed={safeData.removedServices} reload={reload} />
        </>
      )}
    </ScrollView>
  );
}

function Users({ users, reload }: { users: User[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<User | null>(null);
  const list = useMemo(() => {
    const name = (u: User) => u.full_name?.trim() || u.email;
    const sorted = [...users].sort((a, b) => {
      const aFunded = a.balance > 0;
      const bFunded = b.balance > 0;
      if (aFunded !== bFunded) return aFunded ? -1 : 1;
      if (aFunded && a.balance !== b.balance) return b.balance - a.balance;
      return name(a).localeCompare(name(b), "en", { sensitivity: "base" })
        || a.email.localeCompare(b.email, "en", { sensitivity: "base" });
    });
    const term = q.trim().toLowerCase();
    return term ? sorted.filter((u) => u.email.toLowerCase().includes(term) || (u.full_name ?? "").toLowerCase().includes(term)) : sorted;
  }, [q, users]);
  return (
    <>
      <TextInput placeholder="Search users by name or email" value={q} onChangeText={setQ} style={s.input} placeholderTextColor={colors.muted} autoCapitalize="none" />
      <View style={{ gap: 8 }}>
        {list.length === 0 ? <Empty>No users found.</Empty> : list.slice(0, 100).map((u) => (
          <Pressable key={u.id} onPress={() => setOpen(u)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[s.label, { fontSize: 14 }]} numberOfLines={1}>{u.full_name || u.email}</Text>
              <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={1}>{u.email}</Text>
              <Text style={[s.muted, { fontSize: 11, marginTop: 4 }]}>Joined {new Date(u.created_at).toLocaleDateString()}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 5 }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>{usd(u.balance)}</Text>
              <View style={{ paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, backgroundColor: u.frozen ? colors.danger + "1A" : colors.primary + "1A" }}>
                <Text style={{ fontSize: 10, fontWeight: "600", textTransform: "uppercase", color: u.frozen ? colors.danger : colors.primary }}>{u.frozen ? "Frozen" : "Active"}</Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>
      {open && <UserSheet user={open} close={() => setOpen(null)} reload={reload} />}
    </>
  );
}

function UserSheet({ user, close, reload }: { user: User; close: () => void; reload: () => void }) {
  const [amount, setAmount] = useState("");
  const [adjustmentType, setAdjustmentType] = useState<"fund" | "defund">("fund");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const parsedAmount = Number(amount);
  const validAmount = amount.trim().length > 0 && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const signedAmount = adjustmentType === "fund" ? parsedAmount : -parsedAmount;
  const done = () => { reload(); close(); };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
          <View style={s.row}><Text style={s.h2}>{user.full_name || user.email}</Text><Pressable onPress={close} hitSlop={12}><Text style={{ color: colors.primary, fontWeight: "600" }}>Close</Text></Pressable></View>
          <Text style={s.muted}>{user.email} · {usd(user.balance)} · joined {new Date(user.created_at).toLocaleDateString()}</Text>
          <Card>
            <Text style={s.label}>Balance adjustment</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([{ value: "fund", label: "Fund" }, { value: "defund", label: "Defund" }] as const).map((item) => {
                const active = adjustmentType === item.value;
                return (
                  <Pressable key={item.value} onPress={() => setAdjustmentType(item.value)} accessibilityRole="button" accessibilityState={{ selected: active }}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.card }}>
                    <Text style={{ color: active ? "#fff" : colors.text, fontWeight: "600" }}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
            <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={240} />
            <Button title={adjustmentType === "fund" ? "Apply fund" : "Apply defund"} disabled={!validAmount} onPress={() => confirm(`${adjustmentType === "fund" ? "Fund" : "Defund"} user balance?`, `${adjustmentType === "fund" ? "Credit" : "Debit"} ${usd(parsedAmount)}`, () => run(() => adminAction("adjust_balance", { user_id: user.id, amount: signedAmount, note: note.trim() }), done, adjustmentType === "fund" ? "Balance funded" : "Balance deducted"))} />
          </Card>
          <Card>
            <View style={s.row}><Text style={s.label}>Account frozen</Text>
              <Switch value={user.frozen} trackColor={{ true: colors.danger }} onValueChange={(v) => run(() => adminAction("set_frozen", { user_id: user.id, frozen: v }), done, v ? "Account frozen" : "Account unfrozen")} /></View>
          </Card>
          <Card>
            <Field label="New 4-digit PIN" value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
            <Button title="Reset PIN" disabled={pin.length !== 4} onPress={() => run(() => adminAction("reset_pin", { user_id: user.id, pin }), done, "PIN reset")} />
          </Card>
          <Button title="Reset NGN virtual account" variant="outline" onPress={() => confirm("Reset NGN account?", "The user's NGN virtual account will be archived and recreated.", () => run(() => adminAction("reset_ngn_account", { user_id: user.id }), done, "NGN account reset"))} />
          <Button title="Delete user" variant="outline" onPress={() => confirm("Delete this user?", "This permanently removes the account and cannot be undone.", () => run(() => adminAction("delete_user", { user_id: user.id }), done, "User deleted"))} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const STATUSES = ["pending", "completed", "declined", "cancelled", "failed"] as const;
const adminShortDate = (value: string) => {
  const date = new Date(value);
  return `${date.toLocaleString("en-US", { month: "short" })}.${date.getDate()}.${date.getFullYear()}`;
};
function Transactions({ txs, users, reload, loading }: { txs: Tx[]; users: User[]; reload: () => void; loading: boolean }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Tx | null>(null);
  const userNames = useMemo(() => new Map(users.map((u) => [
    u.id,
    u.full_name ? `${u.full_name} (${u.email})` : u.email,
  ])), [users]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return txs;
    return txs.filter((t) => [t.type, t.status, t.description ?? "", userNames.get(t.user_id) ?? t.user_id.slice(0, 8)]
      .some((v) => v.toLowerCase().includes(term)));
  }, [q, txs, userNames]);

  const setStatus = async (tx: Tx, status: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await adminAction("set_transaction_status", { transaction_id: tx.id, status });
      Alert.alert("Success", `Status set to ${status}`);
      reload();
    } catch (e) {
      showAppError("Action failed", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!pendingDelete || busy) return;
    const tx = pendingDelete;
    setBusy(true);
    try {
      await adminAction("delete_transaction", { transaction_id: tx.id });
      setPendingDelete(null);
      Alert.alert("Success", "Transaction deleted");
      reload();
    } catch (e) {
      showAppError("Action failed", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FlatList
        style={{ flex: 1 }}
        data={list}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={40}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={{ paddingBottom: 28, gap: 10 }}
        ListHeaderComponent={
          <View style={{ position: "relative", justifyContent: "center", marginBottom: 2 }}>
            <MaterialCommunityIcons name="magnify" size={21} color={colors.muted} style={{ position: "absolute", left: 12, zIndex: 1 }} />
            <TextInput placeholder="Search by email, type or status" value={q} onChangeText={setQ}
              style={[s.input, { paddingLeft: 40, borderRadius: 16, backgroundColor: "#FFFFFF" }]} placeholderTextColor={colors.muted} autoCapitalize="none" />
          </View>
        }
        ListEmptyComponent={<Empty>No transactions found.</Empty>}
        renderItem={({ item: t }) => (
          <Card style={{ backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 16, gap: 8 }}>
            <View style={[s.row, { alignItems: "flex-start", gap: 12 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[s.label, { fontSize: 14, fontWeight: "600" }]} numberOfLines={1}>{t.description || t.type}</Text>
                <Text style={[s.muted, { fontSize: 12, fontFamily: "monospace" }]} numberOfLines={1}>{userNames.get(t.user_id) ?? t.user_id.slice(0, 8)}</Text>
                <Text style={[s.muted, { fontSize: 11, fontFamily: "monospace", marginTop: 2 }]}>{adminShortDate(t.created_at)} · {t.status}</Text>
              </View>
              <Text style={{ fontWeight: "700", fontSize: 14, fontFamily: "monospace", color: t.direction === "credit" ? colors.primary : colors.text }}>{t.direction === "credit" ? "+" : "−"}{usd(t.amount)}</Text>
            </View>
            <View style={[s.row, { marginTop: 10, gap: 12, justifyContent: "flex-start" }]}>
              <View style={{ width: 150 }}>
                <Select label="Status" compact value={t.status} onChange={(v) => setStatus(t, v)} options={STATUSES.map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))} />
              </View>
              <Pressable disabled={busy} onPress={() => setPendingDelete(t)} hitSlop={8} style={{ paddingHorizontal: 10, paddingVertical: 8, justifyContent: "center" }}><Text style={{ color: colors.danger, fontSize: 13, fontWeight: "600" }}>Delete</Text></Pressable>
            </View>
          </Card>
        )}
      />
      <Modal visible={Boolean(pendingDelete)} transparent animationType="fade" onRequestClose={() => setPendingDelete(null)}>
        <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#0008" }}>
          <Card>
            <Text style={s.h2}>Delete this transaction?</Text>
            <Text style={s.muted}>The balance change is reversed and the entry disappears from the customer's history. This cannot be undone.</Text>
            <View style={[s.row, { marginTop: 16 }]}>
              <Button title="Cancel" variant="outline" onPress={() => setPendingDelete(null)} />
              <Button title="Delete" disabled={busy} onPress={remove} />
            </View>
          </Card>
        </View>
      </Modal>
    </>
  );
}
function Investments({ invs, users, reload }: { invs: Inv[]; users: User[]; reload: () => void }) {
  const email = (id: string) => users.find((u) => u.id === id)?.email ?? id.slice(0, 8);
  return (
    <Card>
      {invs.length === 0 ? <Empty>No fixed deposits.</Empty> : invs.map((i) => (
        <Pressable key={i.id} onLongPress={() => confirm("Delete fixed deposit?", `${email(i.user_id)} · ${usd(i.amount)}`, () => run(() => adminAction("delete_investment", { investment_id: i.id }), reload))} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
          <View style={s.row}><Text style={s.label}>{usd(i.amount)} · {i.term_days} days</Text><Text style={s.muted}>{i.status}</Text></View>
          <Text style={s.muted}>{email(i.user_id)} · {i.apy}% · matures {new Date(i.maturity_at).toLocaleDateString()}</Text>
        </Pressable>
      ))}
      {invs.length > 0 && <Text style={[s.muted, { fontSize: 12 }]}>Long-press to delete.</Text>}
    </Card>
  );
}
function Rates({ rates, reload }: { rates: Rate[]; reload: () => void }) {
  const usdt = rates.find((r) => r.code === "USDT");
  const others = rates.filter((r) => r.code !== "USDT");
  const [add, setAdd] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      {usdt ? <RateCard key={usdt.code} initial={usdt} reload={reload} /> : <RateCard initial={{ code: "USDT", name: "Tether", symbol: "USDT", deposit_rate: 1, withdraw_rate: 0.99, deposit_enabled: true, withdraw_enabled: true }} preset reload={reload} />}
      {others.map((rate) => <RateCard key={rate.code} initial={rate} reload={reload} />)}
      <Button title="Add currency" variant="outline" onPress={() => setAdd(true)} />
      {add && <RateSheet initial={{ code: "", name: "", symbol: "", deposit_rate: 1, withdraw_rate: 1, deposit_enabled: true, withdraw_enabled: true }} isNew close={() => setAdd(false)} reload={reload} />}
    </View>
  );
}

function RateCard({ initial, preset, reload }: { initial: Rate; preset?: boolean; reload: () => void }) {
  const [r, setR] = useState({ ...initial, deposit_rate: String(initial.deposit_rate), withdraw_rate: String(initial.withdraw_rate) });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = async () => {
    const code = r.code.trim().toUpperCase();
    const deposit = Number(r.deposit_rate);
    const withdraw = Number(r.withdraw_rate);
    if (!code || !r.name.trim() || !r.symbol.trim() || !Number.isFinite(deposit) || !Number.isFinite(withdraw) || deposit <= 0 || withdraw <= 0) {
      showAppError("Check currency details", "Enter a currency code, name, symbol and rates greater than zero.");
      return;
    }
    setBusy(true);
    await run(() => adminAction("set_fx_rate", { ...r, code, deposit_rate: deposit, withdraw_rate: withdraw }), () => { setBusy(false); reload(); }, `${code} rates saved successfully`);
  };
  const remove = () => confirm(`Delete ${r.code}?`, "This will remove it from currency lists. You can add it again later.", () => run(() => adminAction("delete_currency", { code: r.code }), reload));
  return (
    <Card>
      <View style={s.row}>
        <Text style={[s.label, { flex: 1 }]}>{r.code} · {r.name}</Text>
        {!preset && <Pressable onPress={() => setConfirmDelete(!confirmDelete)}><Text style={{ color: colors.danger, fontSize: 12 }}>Delete</Text></Pressable>}
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
        <View style={{ flex: 1 }}>{preset ? <Field label="Code" value={r.code} editable={false} /> : <Field label="Code" value={r.code} onChangeText={(v) => setR({ ...r, code: v.toUpperCase() })} autoCapitalize="characters" />}</View>
        <View style={{ flex: 1 }}><Field label="Name" value={r.name} onChangeText={(v) => setR({ ...r, name: v })} /></View>
        <View style={{ flex: 1 }}><Field label="Symbol" value={r.symbol} onChangeText={(v) => setR({ ...r, symbol: v })} /></View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Deposit rate / USD" value={r.deposit_rate} onChangeText={(v) => setR({ ...r, deposit_rate: v })} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Withdrawal rate / USD" value={r.withdraw_rate} onChangeText={(v) => setR({ ...r, withdraw_rate: v })} keyboardType="decimal-pad" /></View>
      </View>
      <View style={[s.row, { marginTop: 8 }]}><Text style={s.label}>Show on deposit page</Text><Switch value={r.deposit_enabled} disabled={busy} onValueChange={(v) => { setR({ ...r, deposit_enabled: v }); if (!preset) setTimeout(() => run(() => adminAction("set_fx_rate", { ...r, deposit_enabled: v, deposit_rate: Number(r.deposit_rate), withdraw_rate: Number(r.withdraw_rate) }), reload), 0); }} trackColor={{ true: colors.primary }} /></View>
      <View style={s.row}><Text style={s.label}>Show on transfer page</Text><Switch value={r.withdraw_enabled} disabled={busy} onValueChange={(v) => { setR({ ...r, withdraw_enabled: v }); if (!preset) setTimeout(() => run(() => adminAction("set_fx_rate", { ...r, withdraw_enabled: v, deposit_rate: Number(r.deposit_rate), withdraw_rate: Number(r.withdraw_rate) }), reload), 0); }} trackColor={{ true: colors.primary }} /></View>
      {confirmDelete && <Text style={[s.muted, { color: colors.danger }]}>Delete {r.code}? It will be removed from deposit and transfer lists.</Text>}
      <Button title={confirmDelete ? "Confirm delete" : preset ? "Save USDT rate" : "Save rate"} disabled={busy} onPress={confirmDelete ? remove : save} />
    </Card>
  );
}

function RateSheet({ initial, isNew, close, reload }: { initial: Rate; isNew: boolean; close: () => void; reload: () => void }) {
  const [r, setR] = useState({ ...initial, deposit_rate: String(initial.deposit_rate), withdraw_rate: String(initial.withdraw_rate) });
  const done = () => { reload(); close(); };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
          <View style={s.row}><Text style={s.h2}>Add currency</Text><Pressable onPress={close}><Text style={{ color: colors.primary }}>Close</Text></Pressable></View>
          <Field label="Code" value={r.code} onChangeText={(t) => setR({ ...r, code: t.toUpperCase() })} autoCapitalize="characters" />
          <Field label="Name" value={r.name} onChangeText={(t) => setR({ ...r, name: t })} />
          <Field label="Symbol" value={r.symbol} onChangeText={(t) => setR({ ...r, symbol: t })} />
          <Field label="Deposit rate / USD" value={r.deposit_rate} onChangeText={(t) => setR({ ...r, deposit_rate: t })} keyboardType="decimal-pad" />
          <Field label="Withdrawal rate / USD" value={r.withdraw_rate} onChangeText={(t) => setR({ ...r, withdraw_rate: t })} keyboardType="decimal-pad" />
          <View style={s.row}><Text style={s.label}>Show on deposit page</Text><Switch value={r.deposit_enabled} onValueChange={(v) => setR({ ...r, deposit_enabled: v })} /></View>
          <View style={s.row}><Text style={s.label}>Show on transfer page</Text><Switch value={r.withdraw_enabled} onValueChange={(v) => setR({ ...r, withdraw_enabled: v })} /></View>
          <Button title="Add currency" onPress={() => run(() => adminAction("set_fx_rate", { ...r, code: r.code.toUpperCase(), deposit_rate: Number(r.deposit_rate), withdraw_rate: Number(r.withdraw_rate) }), done, "Currency saved")} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const NUMBERS = ["investment_roi_percent", "deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat", "service_ngn_rate", "store_markup_percent", "vtpass_airtime_markup_percent", "vtpass_data_markup_percent", "vtpass_pin_markup_percent", "esim_markup_percent", "activestore_markup_percent", "betting_markup_percent"];
const PROVIDERS = ["ngn_deposit_provider", "ngn_withdraw_provider", "foreign_deposit_provider", "foreign_withdraw_provider", "betting_provider"];
const nice = (k: string) => k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace("Vtpass", "VTpass").replace("Ngn", "NGN").replace("Roi", "ROI");

function Settings({ settings, reload }: { settings: Record<string, any> | null; reload: () => void }) {
  const [draft, setDraft] = useState<Record<string, any>>({});
  if (!settings) return <Empty>Settings are unavailable.</Empty>;
  const val = (k: string) => (k in draft ? draft[k] : settings[k]);
  const saveKeys = (keys: string[], message: string) => {
    const patch: Record<string, any> = {};
    for (const key of keys) {
      const value = val(key);
      if (NUMBERS.includes(key)) {
        const n = Number(value);
        const max = key.includes("percent") ? 1000 : 100000;
        if (String(value ?? "").trim() === "" || !Number.isFinite(n) || n < 0 || n > max) {
          showAppError("Invalid value", `Enter a value between 0 and ${max} for ${nice(key)}.`);
          return;
        }
        patch[key] = n;
      } else patch[key] = value;
    }
    run(() => adminAction("update_settings", { patch }), () => { setDraft({}); reload(); }, message);
  };
  const feeFields = (keys: string[]) => keys.map((k) => <Field key={k} label={nice(k)} value={String(val(k) ?? "")} onChangeText={(t) => setDraft({ ...draft, [k]: t })} keyboardType="decimal-pad" />);
  const toggleRows = ["deposit_enabled", "transfer_enabled", "invest_enabled", "store_enabled", "utility_enabled", "esim_enabled"].map((k) => (
    <View key={k} style={s.row}><Text style={s.label}>{nice(k).replace(" Enabled", "")}</Text><Switch value={Boolean(val(k))} onValueChange={(v) => setDraft({ ...draft, [k]: v })} trackColor={{ true: colors.primary }} /></View>
  ));
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Text style={s.h2}>Investment annual return</Text>
        <Text style={s.muted}>Configure the yearly ROI. Fixed deposit plans calculate returns proportionally to this annual rate.</Text>
        {feeFields(["investment_roi_percent"])}
        <Button title="Save annual ROI" onPress={() => saveKeys(["investment_roi_percent"], "Investment annual ROI saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Feature switches</Text>
        <Text style={s.muted}>Turn a feature off to pause it for everyone.</Text>
        {toggleRows}
        <Button title="Save feature settings" onPress={() => saveKeys(["deposit_enabled", "transfer_enabled", "invest_enabled", "store_enabled", "utility_enabled", "esim_enabled"], "Feature settings saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Deposit and withdrawal fees</Text>
        {feeFields(["deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat"])}
        <Button title="Save fees" onPress={() => saveKeys(["deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat"], "Fees saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Payment services</Text>
        <Text style={s.muted}>Choose which service handles each deposit and withdrawal route.</Text>
        {PROVIDERS.filter((k) => k !== "betting_provider").map((k) => <View key={k} style={{ marginTop: 8 }}><Field label={nice(k)} value={String(val(k) ?? "")} onChangeText={(v) => setDraft({ ...draft, [k]: v.trim() })} autoCapitalize="none" /></View>)}
        <Button title="Save payment services" onPress={() => saveKeys(PROVIDERS.filter((k) => k !== "betting_provider"), "Payment services saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Service NGN rate</Text>
        <Text style={s.muted}>Naira per $1 used for betting funding and Airtime & Data purchases. Set 0 to follow the NGN currency withdrawal rate.</Text>
        {feeFields(["service_ngn_rate"])}
        <Button title="Save NGN rate" onPress={() => saveKeys(["service_ngn_rate"], "Service NGN rate saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>VTpass price increases</Text>
        {feeFields(["vtpass_airtime_markup_percent", "vtpass_data_markup_percent", "vtpass_pin_markup_percent"])}
        <Button title="Save VTpass markups" onPress={() => saveKeys(["vtpass_airtime_markup_percent", "vtpass_data_markup_percent", "vtpass_pin_markup_percent"], "VTpass price increases saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>eSIM price increase</Text>
        {feeFields(["esim_markup_percent"])}
        <Button title="Save eSIM markup" onPress={() => saveKeys(["esim_markup_percent"], "eSIM markup saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Social Media price increase</Text>
        {feeFields(["activestore_markup_percent"])}
        <Button title="Save Social Media markup" onPress={() => saveKeys(["activestore_markup_percent"], "Social Media markup saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Betting price increase</Text>
        <Select label="Betting service" value={String(val("betting_provider") ?? "bigisub")} onChange={(v) => setDraft({ ...draft, betting_provider: v })} options={[{ value: "bigisub", label: "Bigisub" }, { value: "payvessel", label: "PayVessel" }]} />
        {feeFields(["betting_markup_percent"])}
        <Button title="Save betting settings" onPress={() => saveKeys(["betting_provider", "betting_markup_percent"], "Betting settings saved")} />
      </Card>
      <Card>
        <Text style={s.h2}>Virtual number price increase</Text>
        <Text style={s.muted}>Percentage added on top of the number provider's price.</Text>
        {feeFields(["store_markup_percent"])}
        <Button title="Save markup" onPress={() => saveKeys(["store_markup_percent"], "Virtual number markup saved")} />
      </Card>
    </View>
  );
}

const SERVICE_PROVIDERS = ["vtpass", "textverified", "activestore", "payvessel-esim", "bigisub", "payvessel-betting", "flutterwave"];
function Services({ removed, reload }: { removed: Removed[]; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{ name: string; ok: boolean; message: string }[] | null>(null);
  const [provider, setProvider] = useState("vtpass");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  async function refresh() {
    setBusy(true);
    try { setResults((await adminAction<{ results: { name: string; ok: boolean; message: string }[] }>("refresh_services")).results); } catch (e) { showAppError("Refresh failed", (e as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <Card>
        <Text style={s.h2}>Refresh provider catalogues</Text>
        <Text style={s.muted}>Pulls fresh lists from VTpass, TextVerified, Active Store, eSIM, Flutterwave banks and betting providers. Failures keep existing lists.</Text>
        <Button title="Refresh all services" onPress={refresh} loading={busy} />
        {results?.map((r) => <Text key={r.name} style={{ color: r.ok ? colors.success : colors.danger }}>{r.ok ? "✓" : "✕"} {r.name}: {r.message}</Text>)}
      </Card>
      <Card>
        <Text style={s.h2}>Hide a service</Text>
        <Select label="Provider" value={provider} onChange={setProvider} options={SERVICE_PROVIDERS.map((p) => ({ value: p, label: p }))} />
        <Field label="Service code" value={code} onChangeText={setCode} autoCapitalize="none" />
        <Field label="Service name (optional)" value={name} onChangeText={setName} />
        <Button title="Hide from customers" disabled={!code.trim()} onPress={() => run(() => adminAction("remove_service", { provider, service_code: code.trim(), service_name: name.trim() || undefined }), () => { setCode(""); setName(""); reload(); }, "Service hidden")} />
      </Card>
      <Card>
        <Text style={s.h2}>Hidden services</Text>
        {removed.length === 0 ? <Empty>None hidden.</Empty> : removed.map((r) => (
          <View key={r.id} style={[s.row, { paddingVertical: 8 }]}>
            <View style={{ flex: 1 }}><Text style={s.label}>{r.service_name || r.service_code}</Text><Text style={s.muted}>{r.provider} · {r.service_code}</Text></View>
            <Pressable onPress={() => run(() => adminAction("restore_service", { id: r.id }), reload)} hitSlop={10}><Text style={{ color: colors.primary }}>Restore</Text></Pressable>
          </View>
        ))}
      </Card>
    </>
  );
}