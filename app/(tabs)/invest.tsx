import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { getDashboard, nativeAction, type Investment } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";
import { completeNativePaymentAuthorization, prepareNativePaymentAuthorization, isNativePaymentEnabled, type PreparedNativePaymentAuthorization } from "@/lib/native-payment";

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
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [preparedAuthorization, setPreparedAuthorization] = useState<PreparedNativePaymentAuthorization | null>(null);
  const [withdrawUsePin, setWithdrawUsePin] = useState(false);

  useEffect(() => {
    isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true));
  }, []);

  useEffect(() => {
    let active = true;
    nativeAction<{ annualRoi: number }>("investment.settings")
      .then((settings) => { if (active && Number.isFinite(settings?.annualRoi)) setRoi(settings.annualRoi); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const balance = Number(data?.profile?.balance ?? 0);
  const value = Number(amount);
  const validAmount = Number.isFinite(value) && value >= 100 && value <= balance;
  const estimatedReturn = validAmount ? maturityValue(value, term, roi) : 0;
  const estimatedInterest = validAmount ? estimatedReturn - value : 0;
  const activeInvestments = useMemo(() => (data?.investments ?? []).filter((item) => item.status === "active"), [data?.investments]);
  const completedInvestments = useMemo(() => (data?.investments ?? []).filter((item) => item.status !== "active"), [data?.investments]);

  function fillMaximum() {
    setAmount(balance > 0 ? balance.toFixed(2) : "");
  }

  async function openInvestmentAuthorization() {
    setFormError(null); setUsePin(false); setBusy(true);
    try {
      const prepared = await prepareNativePaymentAuthorization("investment", { amount: value, term_days: term });
      setPreparedAuthorization(prepared);
      setAuthorizationOpen(true);
    } catch (e) { setFormError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function submit() {
    setFormError(null);
    if (!Number.isFinite(value) || value < 100) { setFormError("The minimum investment is $100."); return; }
    if (value > balance) { setFormError("Your available balance is not enough."); return; }
    if ((!biometricEnabled || usePin) && pin.length !== 4) { setFormError("Enter your 4-digit transaction PIN."); return; }
    setBusy(true);
    try {
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          await nativeAction("investment.create-biometric", { amount: value, term_days: term, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setFormError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("investment.create", { amount: value, term_days: term, pin });
      }
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      setAmount("");
      setPin("");
      setUsePin(false);
      Alert.alert("Investment created", `${usd(value)} locked for ${term} days.`);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function prepareInvestmentWithdrawal(investment: Investment) {
    setFormError(null); setWithdrawUsePin(false); setBusy(true);
    try {
      const prepared = await prepareNativePaymentAuthorization("investment", { investment_id: investment.id, action: "withdraw" });
      setPreparedAuthorization(prepared);
    } catch (e) { setFormError(e instanceof Error ? e.message : String(e)); throw e; }
    finally { setBusy(false); }
  }

  async function withdraw(investment: Investment) {
    setBusy(true);
    setFormError(null);
    try {
      if (biometricEnabled && !withdrawUsePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          await nativeAction("investment.withdraw-biometric", { investment_id: investment.id, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setWithdrawUsePin(true); setFormError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("investment.withdraw", { investment_id: investment.id, pin: withdrawPin });
      }
      setWithdrawId(null);
      setPreparedAuthorization(null);
      setWithdrawPin("");
      setWithdrawUsePin(false);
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
      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -8 }] }}>
        <Pressable onPress={() => setTab("fixed")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: tab === "fixed" ? "#14532D" : "transparent" }}>
          <Text style={{ color: tab === "fixed" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>FIXED DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setTab("maturity")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: tab === "maturity" ? "#14532D" : "transparent" }}>
          <Text style={{ color: tab === "maturity" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>MATURITY</Text>
        </Pressable>
      </View>

      <View style={{ transform: [{ translateY: tab === "fixed" ? -16 : 0 }] }}>
      {tab === "fixed" ? (
        <View style={{ gap: 12 }}>
          <Text style={{ color: colors.muted, fontSize: 15, paddingHorizontal: 20, marginTop: 4, transform: [{ translateY: -4 }] }}>
            {"Lock USD for a fixed term of " + roi + "% ROI annually. Minimum $100 — principal and interest is paid after investment maturity."}
          </Text>
          <Card>
            <View style={{ transform: [{ translateY: 12 }], gap: 16, marginTop: 8 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {TERMS.map((item) => (
                  <Pressable key={item.days} onPress={() => setTerm(item.days)} disabled={busy} style={{ flex: 1, paddingHorizontal: 8, paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: term === item.days ? colors.primary : colors.border, backgroundColor: term === item.days ? colors.accent : colors.surface }}>
                    <Text style={{ color: term === item.days ? colors.primary : colors.text, fontSize: 18, fontWeight: "900", letterSpacing: -0.4 }}>{item.days}d</Text>
                    <Text style={{ color: colors.muted, fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6 }}>{item.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", transform: [{ translateY: 8 }] }}>
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>Amount (USD)</Text>
                  <Pressable onPress={fillMaximum} disabled={busy}>
                    <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "700", textTransform: "uppercase" }}>MAX {usd(balance)}</Text>
                  </Pressable>
                </View>
                <Field label="" value={amount} onChangeText={(text: string) => setAmount(text.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="100.00" editable={!busy} />
                {validAmount ? (
                  <View style={{ gap: 4 }}>
                    <Text style={{ color: colors.muted, fontSize: 14 }}>Maturity value: {usd(estimatedReturn)} · matures {new Date(Date.now() + term * 24 * 60 * 60 * 1000).toLocaleDateString()}</Text>
                  </View>
                ) : (
                  <Text style={{ color: colors.muted, fontSize: 14 }}>Minimum $100 to start a deposit.</Text>
                )}
              </View>
              <View style={{ transform: [{ translateY: 28 }] }}>
                <Button title={busy ? "Processing..." : "Lock " + (validAmount ? usd(value) : "deposit")} onPress={openInvestmentAuthorization} disabled={busy || !validAmount || !biometricReady} />
              </View>
              <ErrorText>{formError}</ErrorText>
              <View style={{ height: 32 }} />
            </View>
          </Card>
        </View>
      ) : (
        <View style={{ gap: 20, paddingHorizontal: 4, transform: [{ translateY: -20 }] }}>
          {activeInvestments.length > 0 && (
            <View style={{ gap: 12 }}>
              <Text style={[s.h2, { fontSize: 18, fontWeight: "800" }]}>Active deposits</Text>
              {activeInvestments.map((investment) => (
                <InvestmentCard key={investment.id} investment={investment} withdrawId={withdrawId} setWithdrawId={setWithdrawId} withdrawPin={withdrawPin} setWithdrawPin={setWithdrawPin} busy={busy} biometricEnabled={biometricEnabled} usePin={withdrawUsePin} setUsePin={setWithdrawUsePin} onWithdraw={() => withdraw(investment)} onPrepareWithdraw={() => prepareInvestmentWithdrawal(investment)} error={formError} />
              ))}
            </View>
          )}
          {completedInvestments.length > 0 && (
            <View style={{ gap: 12 }}>
              <Text style={[s.h2, { fontSize: 18, fontWeight: "800" }]}>Completed</Text>
              <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: "hidden" }}>
                {completedInvestments.map((investment, index) => (
                  <View key={investment.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: index === completedInvestments.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>{investment.term_days}-day fixed deposit</Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>Matured {new Date(investment.maturity_at).toLocaleDateString()} · {investment.status}</Text>
                    </View>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{usd(investment.total_return)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          {activeInvestments.length === 0 && completedInvestments.length === 0 && <Text style={s.muted}>You have no active or completed fixed deposits.</Text>}
          <ErrorText>{formError}</ErrorText>
        </View>
      )}
      </View>
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={submit} onConfirmPin={submit} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); }} onClose={() => { setAuthorizationOpen(false); setPreparedAuthorization(null); setUsePin(false); setPin(""); }} error={formError} title="Authorize investment" />
    </ScrollView>
  );
}

function InvestmentCard({ investment, withdrawId, setWithdrawId, withdrawPin, setWithdrawPin, busy, biometricEnabled, usePin, setUsePin, onWithdraw, onPrepareWithdraw, error }: {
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
  onPrepareWithdraw: () => Promise<void>;
  error?: string | null;
}) {
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const matured = new Date(investment.maturity_at).getTime() <= Date.now();
  const selected = withdrawId === investment.id;
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "800" }}>{investment.term_days}-day fixed deposit</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Matures {new Date(investment.maturity_at).toLocaleDateString()}</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 3 }}>
          <Text style={{ color: colors.muted, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}>Maturity value</Text>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{usd(investment.total_return)}</Text>
        </View>
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>{usd(investment.amount)} locked · {Number(investment.apy)}% APY</Text>
        {matured ? (
          selected ? (
            <View style={{ flex: 1, gap: 8 }}>
              <Button title="Confirm withdrawal" onPress={async () => { try { await onPrepareWithdraw(); setAuthorizationOpen(true); } catch { /* The parent displays the preparation error. */ } }} loading={busy} disabled={busy} />
              <Button title="Cancel" variant="outline" onPress={() => { setWithdrawId(null); setWithdrawPin(""); setUsePin(false); }} disabled={busy} />
              <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={withdrawPin} onPinChange={setWithdrawPin} onBiometric={onWithdraw} onConfirmPin={onWithdraw} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setWithdrawPin(""); }} onClose={() => { setAuthorizationOpen(false); setUsePin(false); setWithdrawPin(""); setWithdrawId(null); }} error={error} title="Withdraw deposit" />
            </View>
          ) : (
            <Pressable onPress={() => setWithdrawId(investment.id)} disabled={busy} style={{ borderWidth: 1, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>Withdraw</Text>
            </Pressable>
          )
        ) : (
          <Text style={{ color: colors.muted, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4 }}>Locked until maturity</Text>
        )}
      </View>
    </View>
  );
}
