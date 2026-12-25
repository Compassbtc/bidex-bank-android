import { useMemo, useState } from "react";
import { Alert, Modal, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { adminAction, adminGet } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { Chips, Empty, Select } from "@/components/pickers";
import { colors, usd } from "@/lib/theme";

type User = { id: string; full_name: string | null; email: string; balance: number; frozen: boolean; created_at: string };
type Tx = { id: string; user_id: string; type: string; direction: string; amount: number; status: string; description: string | null; created_at: string };
type Inv = { id: string; user_id: string; amount: number; term_days: number; apy: number; status: string; maturity_at: string };
type Rate = { code: string; name: string; symbol: string; deposit_rate: number; withdraw_rate: number; deposit_enabled: boolean; withdraw_enabled: boolean };
type Removed = { id: string; provider: string; service_code: string; service_name: string | null };
type Data = { users: User[]; transactions: Tx[]; investments: Inv[]; rates: Rate[]; settings: Record<string, any> | null; removedServices: Removed[] };

const run = async (fn: () => Promise<unknown>, done: () => void, okMsg?: string) => {
  try { await fn(); if (okMsg) Alert.alert(okMsg); done(); } catch (e) { Alert.alert("Action failed", (e as Error).message); }
};
const confirm = (title: string, body: string, onYes: () => void) =>
  Alert.alert(title, body, [{ text: "Cancel", style: "cancel" }, { text: "Confirm", style: "destructive", onPress: onYes }]);

// Admin console over /api/native/v1/admin. The server verifies the admin role on every request.
export default function Admin() {
  const { data, error, loading, reload } = useAsync(() => adminGet<Data>());
  const [tab, setTab] = useState("users");
  const [txTab, setTxTab] = useState("transactions");
  if (loading && !data) return <Loading />;
  if (!data) return <View style={s.screen}><ErrorText>{error ?? "Not authorised."}</ErrorText></View>;
  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <Chips value={tab} onChange={setTab} options={[{ value: "users", label: `Users (${data.users.length})` }, { value: "tx", label: "Txs" }, { value: "rates", label: "Rates" }, { value: "settings", label: "Settings" }]} />
      {tab === "users" && <Users users={data.users} reload={reload} />}
      {tab === "tx" && (
        <>
          <Chips value={txTab} onChange={setTxTab} options={[{ value: "transactions", label: "Transactions" }, { value: "investments", label: "Fixed deposits" }]} />
          {txTab === "transactions"
            ? <Transactions txs={data.transactions} users={data.users} reload={reload} />
            : <Investments invs={data.investments} users={data.users} reload={reload} />}
        </>
      )}
      {tab === "rates" && <Rates rates={data.rates} reload={reload} />}
      {tab === "settings" && (
        <>
          <Settings settings={data.settings} reload={reload} />
          <Services removed={data.removedServices} reload={reload} />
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
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const done = () => { reload(); close(); };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
          <View style={s.row}><Text style={s.h2}>{user.full_name || user.email}</Text><Pressable onPress={close} hitSlop={12}><Text style={{ color: colors.primary, fontWeight: "600" }}>Close</Text></Pressable></View>
          <Text style={s.muted}>{user.email} · {usd(user.balance)} · joined {new Date(user.created_at).toLocaleDateString()}</Text>
          <Card>
            <Text style={s.label}>Adjust balance (use − to debit)</Text>
            <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="numbers-and-punctuation" />
            <Field label="Note" value={note} onChangeText={setNote} maxLength={240} />
            <Button title="Apply adjustment" disabled={!Number(amount) || !note.trim()} onPress={() => confirm("Adjust balance?", `${Number(amount) > 0 ? "Credit" : "Debit"} ${usd(Math.abs(Number(amount)))}`, () => run(() => adminAction("adjust_balance", { user_id: user.id, amount: Number(amount), note: note.trim() }), done, "Balance updated"))} />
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

const STATUSES = ["pending", "completed", "declined", "cancelled", "failed"];
function Transactions({ txs, users, reload }: { txs: Tx[]; users: User[]; reload: () => void }) {
  const [filter, setFilter] = useState("pending");
  const [q, setQ] = useState("");
  const email = (id: string) => users.find((u) => u.id === id)?.email ?? id.slice(0, 8);
  const term = q.trim().toLowerCase();
  const list = txs.filter((t) => {
    const matchesStatus = filter === "all" || t.status === filter;
    const matchesSearch = !term || [t.type, t.status, t.description ?? "", email(t.user_id)].some((value) => value.toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  });
  return (
    <>
      <TextInput placeholder="Search by email, type or status" value={q} onChangeText={setQ} style={s.input} placeholderTextColor={colors.muted} autoCapitalize="none" />
      <Chips value={filter} onChange={setFilter} options={["all", ...STATUSES].map((v) => ({ value: v, label: v }))} />
      <Card>
        {list.length === 0 ? <Empty>No transactions.</Empty> : list.map((t) => (
          <Pressable key={t.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}
            onPress={() => Alert.alert(t.description ?? t.type, `${email(t.user_id)}\n${usd(t.amount)} · ${t.status}`, [
              ...STATUSES.filter((x) => x !== t.status && x !== "pending").map((x) => ({ text: `Mark ${x}`, onPress: () => run(() => adminAction("set_transaction_status", { transaction_id: t.id, status: x }), reload) })),
              { text: "Delete", style: "destructive" as const, onPress: () => confirm("Delete transaction?", "This cannot be undone.", () => run(() => adminAction("delete_transaction", { transaction_id: t.id }), reload)) },
              { text: "Close", style: "cancel" as const },
            ])}>
            <View style={s.row}><Text style={[s.label, { flex: 1 }]} numberOfLines={1}>{t.description ?? t.type}</Text><Text style={{ color: t.direction === "credit" ? colors.success : colors.text, fontWeight: "600" }}>{t.direction === "credit" ? "+" : "−"}{usd(t.amount)}</Text></View>
            <Text style={s.muted}>{email(t.user_id)} · {t.status} · {new Date(t.created_at).toLocaleString()}</Text>
          </Pressable>
        ))}
      </Card>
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
  const blank: Rate = { code: "", name: "", symbol: "", deposit_rate: 1, withdraw_rate: 1, deposit_enabled: true, withdraw_enabled: true };
  const [edit, setEdit] = useState<Rate | null>(null);
  return (
    <>
      <Button title="Add currency" variant="outline" onPress={() => setEdit(blank)} />
      <Card>
        {rates.map((r) => (
          <Pressable key={r.code} onPress={() => setEdit(r)} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
            <View style={s.row}><Text style={s.label}>{r.code} · {r.name}</Text><Text style={s.muted}>{r.deposit_enabled ? "In" : "—"} / {r.withdraw_enabled ? "Out" : "—"}</Text></View>
            <Text style={s.muted}>Deposit {r.deposit_rate} · Withdraw {r.withdraw_rate}</Text>
          </Pressable>
        ))}
      </Card>
      {edit && <RateSheet initial={edit} isNew={!edit.code} close={() => setEdit(null)} reload={reload} />}
    </>
  );
}

function RateSheet({ initial, isNew, close, reload }: { initial: Rate; isNew: boolean; close: () => void; reload: () => void }) {
  const [r, setR] = useState({ ...initial, deposit_rate: String(initial.deposit_rate), withdraw_rate: String(initial.withdraw_rate) });
  const done = () => { reload(); close(); };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
          <View style={s.row}><Text style={s.h2}>{isNew ? "Add currency" : r.code}</Text><Pressable onPress={close} hitSlop={12}><Text style={{ color: colors.primary, fontWeight: "600" }}>Close</Text></Pressable></View>
          {isNew && <Field label="Code (e.g. CAD)" value={r.code} onChangeText={(t) => setR({ ...r, code: t.toUpperCase() })} autoCapitalize="characters" />}
          <Field label="Name" value={r.name} onChangeText={(t) => setR({ ...r, name: t })} />
          <Field label="Symbol" value={r.symbol ?? ""} onChangeText={(t) => setR({ ...r, symbol: t })} />
          <Field label="Deposit rate (per 1 USD)" value={r.deposit_rate} onChangeText={(t) => setR({ ...r, deposit_rate: t })} keyboardType="decimal-pad" />
          <Field label="Withdraw rate (per 1 USD)" value={r.withdraw_rate} onChangeText={(t) => setR({ ...r, withdraw_rate: t })} keyboardType="decimal-pad" />
          <View style={s.row}><Text style={s.label}>Deposits enabled</Text><Switch value={r.deposit_enabled} onValueChange={(v) => setR({ ...r, deposit_enabled: v })} trackColor={{ true: colors.primary }} /></View>
          <View style={s.row}><Text style={s.label}>Withdrawals enabled</Text><Switch value={r.withdraw_enabled} onValueChange={(v) => setR({ ...r, withdraw_enabled: v })} trackColor={{ true: colors.primary }} /></View>
          <Button title="Save" onPress={() => run(() => adminAction("set_fx_rate", { ...r, deposit_rate: Number(r.deposit_rate), withdraw_rate: Number(r.withdraw_rate) }), done, "Currency saved")} />
          {!isNew && <Button title="Delete currency" variant="outline" onPress={() => confirm(`Delete ${r.code}?`, "Users will no longer see this currency.", () => run(() => adminAction("delete_currency", { code: r.code }), done))} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const TOGGLES = ["deposit_enabled", "withdraw_enabled", "transfer_enabled", "invest_enabled", "store_enabled", "utility_enabled", "esim_enabled"];
const NUMBERS = ["investment_roi_percent", "deposit_fee_percent", "deposit_fee_flat", "withdraw_fee_percent", "withdraw_fee_flat", "service_ngn_rate", "store_markup_percent", "vtpass_airtime_markup_percent", "vtpass_data_markup_percent", "vtpass_pin_markup_percent", "esim_markup_percent", "activestore_markup_percent", "betting_markup_percent"];
const PROVIDERS = ["ngn_deposit_provider", "ngn_withdraw_provider", "foreign_deposit_provider", "foreign_withdraw_provider", "betting_provider"];
const nice = (k: string) => k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace("Vtpass", "VTpass").replace("Ngn", "NGN").replace("Roi", "ROI");

function Settings({ settings, reload }: { settings: Record<string, any> | null; reload: () => void }) {
  const [draft, setDraft] = useState<Record<string, any>>({});
  if (!settings) return <Empty>Settings are unavailable.</Empty>;
  const val = (k: string) => (k in draft ? draft[k] : settings[k]);
  const changed = Object.keys(draft).length > 0;
  const save = () => {
    const patch = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, NUMBERS.includes(k) ? Number(v) : v]));
    run(() => adminAction("update_settings", { patch }), () => { setDraft({}); reload(); }, "Settings saved");
  };
  return (
    <>
      <Card>
        <Text style={s.h2}>Features</Text>
        {TOGGLES.map((k) => (
          <View key={k} style={s.row}><Text style={s.label}>{nice(k).replace(" Enabled", "")}</Text><Switch value={Boolean(val(k))} onValueChange={(v) => setDraft({ ...draft, [k]: v })} trackColor={{ true: colors.primary }} /></View>
        ))}
      </Card>
      <Card>
        <Text style={s.h2}>Fees, rates & markups</Text>
        {NUMBERS.map((k) => <Field key={k} label={nice(k)} value={String(val(k) ?? "")} onChangeText={(t) => setDraft({ ...draft, [k]: t })} keyboardType="decimal-pad" />)}
      </Card>
      <Card>
        <Text style={s.h2}>Providers</Text>
        {PROVIDERS.map((k) => (
          k === "betting_provider"
            ? <Select key={k} label={nice(k)} value={String(val(k) ?? "")} onChange={(v) => setDraft({ ...draft, [k]: v })} options={[{ value: "bigisub", label: "Bigisub" }, { value: "payvessel", label: "PayVessel" }]} />
            : <Field key={k} label={nice(k)} value={String(val(k) ?? "")} onChangeText={(t) => setDraft({ ...draft, [k]: t.trim() })} autoCapitalize="none" />
        ))}
      </Card>
      <Button title="Save settings" onPress={save} disabled={!changed} />
    </>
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
    try { setResults((await adminAction<{ results: { name: string; ok: boolean; message: string }[] }>("refresh_services")).results); } catch (e) { Alert.alert("Refresh failed", (e as Error).message); }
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