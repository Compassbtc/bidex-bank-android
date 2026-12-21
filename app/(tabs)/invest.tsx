import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { getDashboard, nativeAction, type Investment } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";
import { PinField } from "@/components/pickers";
import { createNativePaymentAuthorization, isNativePaymentEnabled } from "@/lib/native-payment";

const TERMS = [
  { days: 90, label: "3 months" },
  { days: 180, label: "6 months" },
  { days: 365, label: "12 months" },
] as const;
const DEFAULT_ROI = 20;

function maturityValue(amount: number, days: number, roi: number) {
  return Math.round(amount * (1 + (roi / 100) * (days / 365)) * 100) / 100;
}

export default function Invest() {
  const { data, error, loading, reload } = useAsync(getDashboard);
  const [tab, setTab] = useState<"fixed" | "maturity">("fixed");
  const [amount, setAmount] = useState("");
  const [term, setTerm] = useState<90 | 180 | 365>(90);
  const [pin, setPin] = useState("");
  const [roi, setRoi] = useState(DEFAULT_ROI);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [withdrawId, setWithdrawId] = useState<string | null>(null);
  const [withdrawPin, setWithdrawPin] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [withdrawUsePin, setWithdrawUsePin] = useState(false);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);

  useEffect(() => {
    let active = true;
    nativeAction<{ annualRoi: number }>("investment.settings")
      .then((settings) => { if (active && Number.isFinite(settings?.annualRoi)) setRoi(settings.annualRoi); })
      .catch(() => { /* Keep the documented default if settings cannot be fetched. */ });
    return () => { active = false; };
  }, []);

  const balance = Number(data?.profile?.balance ?? 0);
  const value = Number(amount);
  const validAmount = Number.isFinite(value) && value >= 100 && value <= balance;
  const estimatedReturn = validAmount ? maturityValue(value, term, roi) : 0;
  const activeInvestments = useMemo(
    () => (data?.investments ?? []).filter((item) => item.status === "active"),
    [data?.investments],
  );
  const completedInvestments = useMemo(
    () => (data?.investments ?? []).filter((item) => item.status !== "active"),
    [data?.investments],
  );

  function fillMaximum() {
    setAmount(balance > 0 ? balance.toFixed(2) : "");
  }

  async function submit() {
    setFormError(null);
    if (!Number.isFinite(value) || value < 100) {
      setFormError("The minimum investment is $100.");
      return;
    }
    if (value > balance) {
      setFormError("Your available balance is not enough.");
      return;
    }
    if ((!biometricEnabled || usePin) && pin.length !== 4) {
      setFormError("Enter your 4-digit transaction PIN.");
      return;
    }
    setBusy(true);
    try {
      if (biometricEnabled && !usePin) {
        try {
          const authorizationId = await createNativePaymentAuthorization("investment", { amount: value, term_days: term });
          await nativeAction("investment.create-biometric", { amount: value, term_days: term, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setFormError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("investment.create", { amount: value, term_days: term, pin });
      }
      setAmount("");
      setPin("");
      Alert.alert("Investment created", `${usd(value)} locked for ${term} days.`);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(investment: Investment) {
    if (withdrawPin.length !== 4) {
      setFormError("Enter your 4-digit transaction PIN to withdraw.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      if (biometricEnabled && !withdrawUsePin) {
        try {
          const authorizationId = await createNativePaymentAuthorization("investment", { investment_id: investment.id, action: "withdraw" });
          await nativeAction("investment.withdraw-biometric", { investment_id: investment.id, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setWithdrawUsePin(true); setFormError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("investment.withdraw", { investment_id: investment.id, pin: withdrawPin });
      }
      setWithdrawId(null);
      setWithdrawPin("");
      Alert.alert("Investment paid", `${usd(investment.total_return)} has been returned to your USD balance.`);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Loading />;

  return (
    <ScrollView contentContainerStyle={s.screen} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <Text style={s.h1}>INVESTMENT</Text>
      <Text style={s.muted}>Lock USD for a fixed term of {roi}% ROI annually. Minimum $100 — principal and interest are paid after investment maturity.</Text>
      <ErrorText>{error}</ErrorText>

      <View style={{ flexDirection: "row", gap: 8, marginVertical: 12 }}>
        <Pressable onPress={() => setTab("fixed")} style={{ flex: 1, padding: 12, borderRadius: 12, alignItems: "center", backgroundColor: tab === "fixed" ? colors.primary : colors.accent }}>
          <Text style={{ color: tab === "fixed" ? "#fff" : colors.primary, fontWeight: "700" }}>FIXED DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setTab("maturity")} style={{ flex: 1, padding: 12, borderRadius: 12, alignItems: "center", backgroundColor: tab === "maturity" ? colors.primary : colors.accent }}>
          <Text style={{ color: tab === "maturity" ? "#fff" : colors.primary, fontWeight: "700" }}>MATURITY</Text>
        </Pressable>
      </View>

      {tab === "fixed" ? (
        <Card>
          <Text style={s.h2}>Start a fixed deposit</Text>
          <Text style={s.muted}>Available balance: {usd(balance)}</Text>
          <Text style={s.muted}>Choose a term and lock at least $100. Principal and interest are paid at maturity.</Text>
          <Text style={s.label}>Investment term</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {TERMS.map((item) => (
              <Pressable key={item.days} onPress={() => setTerm(item.days)} style={{ flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: term === item.days ? colors.primary : colors.border, backgroundColor: term === item.days ? colors.primary : "transparent" }}>
                <Text style={{ color: term === item.days ? "#fff" : colors.text, fontWeight: "700" }}>{item.days}d</Text>
                <Text style={{ color: term === item.days ? "#fff" : colors.muted, fontSize: 11 }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={s.label}>Amount (USD)</Text>
            <Pressable onPress={fillMaximum}><Text style={{ color: colors.primary, fontWeight: "700" }}>USE MAX</Text></Pressable>
          </View>
          <Field label="" value={amount} onChangeText={(text: string) => setAmount(text.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" />
          {validAmount ? (
            <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.accent, gap: 4 }}>
              <Text style={s.muted}>Estimated interest</Text>
              <Text style={s.h2}>{usd(estimatedReturn - value)}</Text>
              <Text style={s.muted}>Estimated maturity value: {usd(estimatedReturn)}</Text>
            </View>
          ) : <Text style={s.muted}>Minimum investment: $100.</Text>}
          {(!biometricEnabled || usePin) && <PinField value={pin} onChange={setPin} />}
          {biometricEnabled && !usePin && <Text style={s.muted}>Fingerprint verification will open when you invest. You can choose Use PIN instead.</Text>}
          {biometricEnabled && usePin && <Pressable onPress={() => { setUsePin(false); setPin(""); setFormError(null); }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Use fingerprint instead</Text></Pressable>}
          <ErrorText>{formError}</ErrorText>
          <Button title={busy ? "Processing..." : "Lock investment"} onPress={submit} loading={busy} disabled={busy || !validAmount || ((!biometricEnabled || usePin) && pin.length !== 4)} />
          <Text style={s.muted}>Your PIN is checked by BIDEX. Fingerprint/face verification is also requested before the transaction is sent.</Text>
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          <Text style={s.h2}>Active deposits</Text>
          {activeInvestments.length === 0 ? <Text style={s.muted}>You have no active fixed deposits.</Text> : activeInvestments.map((investment) => (
            <InvestmentCard key={investment.id} investment={investment} withdrawId={withdrawId} setWithdrawId={setWithdrawId} withdrawPin={withdrawPin} setWithdrawPin={setWithdrawPin} busy={busy} biometricEnabled={biometricEnabled} usePin={withdrawUsePin} setUsePin={setWithdrawUsePin} onWithdraw={() => withdraw(investment)} />
          ))}
          <Text style={s.h2}>Completed</Text>
          {completedInvestments.length === 0 ? <Text style={s.muted}>No completed deposits yet.</Text> : completedInvestments.map((investment) => (
            <Card key={investment.id}>
              <View style={s.row}><Text style={s.h2}>{usd(investment.amount)}</Text><Text style={s.muted}>{investment.status}</Text></View>
              <Text style={s.muted}>{investment.term_days}-day fixed deposit · {Number(investment.apy)}% APY</Text>
              <Text style={s.muted}>Matured {new Date(investment.maturity_at).toLocaleDateString()}</Text>
              <Text style={s.h2}>Paid value: {usd(investment.total_return)}</Text>
            </Card>
          ))}
          <ErrorText>{formError}</ErrorText>
        </View>
      )}
    </ScrollView>
  );
}

function InvestmentCard({ investment, withdrawId, setWithdrawId, withdrawPin, setWithdrawPin, busy, biometricEnabled, usePin, setUsePin, onWithdraw }: {
  investment: Investment;
  withdrawId: string | null;
  setWithdrawId: (id: string | null) => void;
  withdrawPin: string;
  setWithdrawPin: (pin: string) => void;
  busy: boolean;
  biometricEnabled: boolean;
  usePin: boolean;
  setUsePin: (value: boolean) => void;
  onWithdraw: () => void;
}) {
  const matured = new Date(investment.maturity_at).getTime() <= Date.now();
  const selected = withdrawId === investment.id;
  return (
    <Card>
      <View style={s.row}><Text style={s.h2}>{usd(investment.amount)}</Text><Text style={s.muted}>{investment.status}</Text></View>
      <Text style={s.muted}>{investment.term_days}-day fixed deposit · {Number(investment.apy)}% APY</Text>
      <Text style={s.muted}>Maturity date: {new Date(investment.maturity_at).toLocaleDateString()}</Text>
      <Text style={s.muted}>Maturity value: {usd(investment.total_return)}</Text>
      {matured ? (
        selected ? (
          <View style={{ gap: 8 }}>
            {(!biometricEnabled || usePin) && <PinField value={withdrawPin} onChange={setWithdrawPin} label="Enter PIN to withdraw" />}
            {biometricEnabled && !usePin && <Text style={s.muted}>Fingerprint verification will open to withdraw. You can choose Use PIN instead.</Text>}
            {biometricEnabled && usePin && <Pressable onPress={() => { setUsePin(false); setWithdrawPin(""); }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Use fingerprint instead</Text></Pressable>}
            <Button title="Confirm withdrawal" onPress={onWithdraw} loading={busy} disabled={busy || ((!biometricEnabled || usePin) && withdrawPin.length !== 4)} />
            <Button title="Cancel" variant="outline" onPress={() => { setWithdrawId(null); setWithdrawPin(""); setUsePin(false); }} disabled={busy} />
          </View>
        ) : <Button title="Withdraw to USD balance" onPress={() => setWithdrawId(investment.id)} />
      ) : <Text style={s.muted}>Locked until maturity.</Text>}
    </Card>
  );
}
