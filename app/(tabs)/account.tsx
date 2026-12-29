import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Alert, Linking, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from "react-native";
import { adminAction, getAccountRates, getCachedDashboard, getCachedMemberSince, getDashboard, type AccountRate, type AccountRates } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, Loading, s } from "@/components/ui";
import { colors } from "@/lib/theme";

const WHATSAPP_URL = "https://wa.me/6282144261382";

function formatRate(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(value)
    : "—";
}

function shortDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function RateEditorRow({ rate, onSaved, isAdmin }: { rate: AccountRate; onSaved: () => void; isAdmin: boolean }) {
  const [name, setName] = useState(rate.name);
  const [symbol, setSymbol] = useState(rate.symbol ?? "");
  const [deposit, setDeposit] = useState(String(rate.deposit_rate));
  const [withdraw, setWithdraw] = useState(String(rate.withdraw_rate));
  const [depositEnabled, setDepositEnabled] = useState(rate.deposit_enabled);
  const [withdrawEnabled, setWithdrawEnabled] = useState(rate.withdraw_enabled);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(rate.name);
    setSymbol(rate.symbol ?? "");
    setDeposit(String(rate.deposit_rate));
    setWithdraw(String(rate.withdraw_rate));
    setDepositEnabled(rate.deposit_enabled);
    setWithdrawEnabled(rate.withdraw_enabled);
  }, [rate]);

  const save = async () => {
    const depositRate = Number(deposit);
    const withdrawRate = Number(withdraw);
    if (!name.trim() || !symbol.trim() || !Number.isFinite(depositRate) || depositRate <= 0 || !Number.isFinite(withdrawRate) || withdrawRate <= 0) {
      Alert.alert("Check currency details", "Enter a name, symbol, and deposit and transfer rates greater than zero.");
      return;
    }
    setBusy(true);
    try {
      await adminAction("set_fx_rate", {
        code: rate.code,
        name: name.trim(),
        symbol: symbol.trim(),
        deposit_rate: depositRate,
        withdraw_rate: withdrawRate,
        deposit_enabled: depositEnabled,
        withdraw_enabled: withdrawEnabled,
      });
      Alert.alert("Saved", rate.code + " rates updated successfully.");
      onSaved();
    } catch (error) {
      Alert.alert("Could not save rates", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => Alert.alert("Delete currency?", "Remove " + rate.code + " from the currency rates list?", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      setBusy(true);
      try {
        await adminAction("delete_currency", { code: rate.code });
        onSaved();
      } catch (error) {
        Alert.alert("Could not delete currency", error instanceof Error ? error.message : "Please try again.");
      } finally {
        setBusy(false);
      }
    } },
  ]);

  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>{rate.code} · {rate.name}</Text>
          <Text style={s.muted}>{rate.symbol || rate.code}</Text>
        </View>
        {!isAdmin ? null : (
          <Pressable disabled={busy} onPress={remove} style={{ paddingHorizontal: 10, paddingVertical: 7 }}>
            <Text style={{ color: "#B91C1C", fontWeight: "700" }}>Delete</Text>
          </Pressable>
        )}
      </View>
      {isAdmin ? (
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.muted}>Name</Text>
              <TextInput value={name} onChangeText={setName} editable={!busy} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
            </View>
            <View style={{ width: 95, gap: 4 }}>
              <Text style={s.muted}>Symbol</Text>
              <TextInput value={symbol} onChangeText={setSymbol} editable={!busy} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.muted}>Deposit rate / USD</Text>
              <TextInput value={deposit} onChangeText={setDeposit} editable={!busy} keyboardType="decimal-pad" style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.muted}>Withdrawal rate / USD</Text>
              <TextInput value={withdraw} onChangeText={setWithdraw} editable={!busy} keyboardType="decimal-pad" style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={s.muted}>Show on deposit page</Text>
            <Switch value={depositEnabled} onValueChange={setDepositEnabled} disabled={busy} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={s.muted}>Show on transfer page</Text>
            <Switch value={withdrawEnabled} onValueChange={setWithdrawEnabled} disabled={busy} />
          </View>
          <Pressable disabled={busy} onPress={() => void save()} style={{ backgroundColor: colors.primary, borderRadius: 9, padding: 12, alignItems: "center", opacity: busy ? 0.6 : 1 }}>
            <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>{busy ? "Saving…" : "Save rate"}</Text>
          </Pressable>
        </>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text style={s.muted}>Deposit</Text>
            <Text style={{ color: colors.text, fontVariant: ["tabular-nums"], fontWeight: "700" }}>{rate.deposit_enabled ? formatRate(rate.deposit_rate) : "Off"}</Text>
          </View>
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={s.muted}>Withdrawal</Text>
            <Text style={{ color: colors.text, fontVariant: ["tabular-nums"], fontWeight: "700" }}>{rate.withdraw_enabled ? formatRate(rate.withdraw_rate) : "Off"}</Text>
          </View>
        </View>
      )}
    </Card>
  );
}

function AddCurrencyForm({ onSaved, initialCode = "" }: { onSaved: () => void; initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(initialCode === "USDT" ? "Tether" : "");
  const [symbol, setSymbol] = useState(initialCode === "USDT" ? "USDT" : "");
  const [deposit, setDeposit] = useState(initialCode === "USDT" ? "1" : "");
  const [withdraw, setWithdraw] = useState(initialCode === "USDT" ? "0.99" : "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCode(initialCode);
    setName(initialCode === "USDT" ? "Tether" : "");
    setSymbol(initialCode === "USDT" ? "USDT" : "");
    setDeposit(initialCode === "USDT" ? "1" : "");
    setWithdraw(initialCode === "USDT" ? "0.99" : "");
  }, [initialCode]);

  const add = async () => {
    const currencyCode = code.trim().toUpperCase();
    const depositRate = Number(deposit);
    const withdrawRate = Number(withdraw);
    if (!/^[A-Z0-9]{2,8}$/.test(currencyCode) || !name.trim() || !symbol.trim() || !Number.isFinite(depositRate) || depositRate <= 0 || !Number.isFinite(withdrawRate) || withdrawRate <= 0) {
      Alert.alert("Check currency details", "Enter a valid currency code, name, symbol, and rates greater than zero.");
      return;
    }
    setBusy(true);
    try {
      await adminAction("set_fx_rate", { code: currencyCode, name: name.trim(), symbol: symbol.trim(), deposit_rate: depositRate, withdraw_rate: withdrawRate, deposit_enabled: true, withdraw_enabled: true });
      Alert.alert("Saved", currencyCode + " added successfully.");
      setCode("");
      setName("");
      setSymbol("");
      setDeposit("");
      setWithdraw("");
      onSaved();
    } catch (error) {
      Alert.alert("Could not add currency", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <Text style={s.label}>{initialCode === "USDT" ? "USDT · Tether" : "Add currency"}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={code} onChangeText={(v) => setCode(v.toUpperCase())} editable={!busy && !initialCode} placeholder="Code" autoCapitalize="characters" style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
        <TextInput value={name} onChangeText={setName} editable={!busy} placeholder="Name" style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
        <TextInput value={symbol} onChangeText={setSymbol} editable={!busy} placeholder="Symbol" style={{ width: 76, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 9, color: colors.text }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={deposit} onChangeText={setDeposit} editable={!busy} keyboardType="decimal-pad" placeholder="Deposit rate / USD" style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
        <TextInput value={withdraw} onChangeText={setWithdraw} editable={!busy} keyboardType="decimal-pad" placeholder="Withdrawal rate / USD" style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, color: colors.text }} />
      </View>
      <Pressable disabled={busy} onPress={() => void add()} style={{ backgroundColor: colors.primary, borderRadius: 9, padding: 12, alignItems: "center", opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>{busy ? "Saving…" : "Save rate"}</Text>
      </Pressable>
    </Card>
  );
}

function RatesTab() {
  const { data, error, loading, reload } = useAsync<AccountRates>(getAccountRates);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: role, error: roleError } = await supabase.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
      if (active) setIsAdmin(!roleError && Boolean(role));
    })().catch(() => undefined).finally(() => { if (active) setAdminChecked(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => reload(), 10_000);
    return () => clearInterval(timer);
  }, [reload]);

  const rates = [...(data?.rates ?? [])].sort((a, b) => {
    if (a.code === "USDT") return -1;
    if (b.code === "USDT") return 1;
    return a.code.localeCompare(b.code);
  });
  const missingUsdt = !rates.some((rate) => rate.code === "USDT");

  return (
    <View style={{ gap: 12, paddingTop: 2 }}>
      {error ? <Text style={{ color: "#D32F2F" }}>{error}</Text> : null}
      {isAdmin && adminChecked ? (
        <>
          {missingUsdt ? <AddCurrencyForm initialCode="USDT" onSaved={() => void reload()} /> : null}
          <AddCurrencyForm onSaved={() => void reload()} />
        </>
      ) : null}
      <Card style={{ padding: 12, gap: 0 }}>
        <View style={{ flexDirection: "row", paddingBottom: 10, borderBottomWidth: 1, borderColor: colors.border }}>
          <Text style={[s.label, { flex: 1, fontSize: 12 }]}>Currency</Text>
          <Text style={[s.label, { flex: 1, textAlign: "right", fontSize: 12 }]}>Deposit</Text>
          <Text style={[s.label, { flex: 1, textAlign: "right", fontSize: 12 }]}>Withdrawal</Text>
        </View>
        {loading && !data ? <Text style={[s.muted, { paddingVertical: 16 }]}>Loading rates…</Text> : null}
      </Card>
      {rates.map((rate) => (
        <RateEditorRow key={rate.code} rate={rate} isAdmin={isAdmin && adminChecked} onSaved={() => void reload()} />
      ))}
      {!loading && data && rates.length === 0 ? <Text style={s.muted}>No currency rates are available.</Text> : null}
    </View>
  );
}

export default function Account() {
  const router = useRouter();
  const { data } = useAsync(getDashboard, [], getCachedDashboard());
  const [activeTab, setActiveTab] = useState<"account" | "rates">("account");
  const [memberSince, setMemberSince] = useState<string | null>(getCachedMemberSince());
  const [referralCount, setReferralCount] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return;
      const [profileResult, referralResult] = await Promise.all([
        supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
        supabase.rpc("referral_count"),
      ]);
      if (!active) return;
      setMemberSince(getCachedMemberSince() ?? profileResult.data?.created_at ?? user.created_at ?? null);
      setReferralCount(Number(referralResult.data ?? 0));
    })().catch(() => undefined);
    return () => { active = false; };
  }, []);

  const p = data?.profile;

  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -20 }] }]} >
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16 }}>
        {(["account", "rates"] as const).map((tab) => {
          const selected = activeTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: selected ? "#14532D" : "transparent" }}
            >
              <Text style={{ color: selected ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>{tab.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ transform: [{ translateY: -8 }] }}>
      <View style={{ display: activeTab === "rates" ? "flex" : "none" }}>
        <RatesTab />
      </View>
      <View style={{ display: activeTab === "account" ? "flex" : "none" }}>
        <View style={{ gap: 16 }}>
          <View style={{ marginHorizontal: 0, borderRadius: 12, backgroundColor: colors.primary, padding: 24, overflow: "hidden" }}>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 19, fontWeight: "800", marginBottom: 8 }}>Account Holder</Text>
            <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginBottom: 5 }}>{p?.full_name || "—"}</Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 17, fontWeight: "700", marginBottom: 5 }}>{p?.email || "—"}</Text>
            <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>Member Since {shortDate(memberSince)}</Text>
          </View>

          <Card style={{ gap: 12, marginLeft: -6, marginRight: -2, transform: [{ translateY: 12 }] }}>
            <Text style={s.label}>Your referral code</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, minHeight: 46, justifyContent: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 9, paddingHorizontal: 12 }}>
                <Text selectable style={{ color: colors.text, fontFamily: "monospace", fontSize: 16 }}>{p?.referral_code || "—"}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => {
                if (p?.referral_code) void Share.share({ message: p.referral_code });
              }} style={({ pressed }) => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", opacity: pressed ? 0.85 : 1 })}>
                <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>Share</Text>
              </Pressable>
            </View>
            <Text style={s.muted}>♧  {referralCount} friends joined with your code</Text>
          </Card>

          <Pressable
            onPress={() => void Linking.openURL(WHATSAPP_URL)}
            style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 16, transform: [{ translateY: 24 }] }, pressed && { backgroundColor: colors.accent }]}
          >
            <Text style={{ fontSize: 22, color: colors.primary }}>◉</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Customer service</Text>
              <Text style={s.muted}>Chat with us on WhatsApp</Text>
            </View>
            <Text style={{ color: colors.primary, fontSize: 20 }}>›</Text>
          </Pressable>

          <View style={{ marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primary, padding: 16, transform: [{ translateY: 32 }] }}>
            <Pressable
              onPress={() => Alert.alert("Sign out?", "", [
                { text: "Cancel", style: "cancel" },
                { text: "SIGN OUT", style: "destructive", onPress: async () => {
                  await supabase.auth.signOut();
                  router.replace("/(auth)/sign-in");
                } },
              ])}
              accessibilityRole="button"
              style={({ pressed }) => ({
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 7,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.25)",
                backgroundColor: "rgba(255,255,255,0.10)",
                paddingHorizontal: 12,
                paddingVertical: 9,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 20, fontWeight: "800", letterSpacing: 0.2 }}>SIGN OUT</Text>
            </Pressable>
          </View>
        </View>
      </View>
      </View>
    </ScrollView>
  );
}
