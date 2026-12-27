import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { nativeAction, uuid } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { Empty, Select } from "@/components/pickers";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";
import { colors, usd } from "@/lib/theme";
import { completeNativePaymentAuthorization, prepareNativePaymentAuthorization, isNativePaymentEnabled, type PreparedNativePaymentAuthorization } from "@/lib/native-payment";
import FootballLivescore from "@/components/FootballLivescore";

type Biller = { biller_id: string; biller_name: string; min_amount?: number; max_amount?: number };
type Item = { item_id: string; item_name: string };
type Quote = { usd: number; accountName: string; validationRef: string | null; billerName: string };
function friendlyBettingError(value: unknown): string | null {
  if (!value) return null;
  const raw = value instanceof Error ? value.message : String(value);
  try {
    const parsed = JSON.parse(raw);
    const issues = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.issues) ? parsed.issues : [];
    const amountIssue = issues.find((issue: any) =>
      issue?.path?.includes("amountNgn") || issue?.path?.includes("amount_ngn") || issue?.path?.includes("amount")
    );
    if (amountIssue?.code === "too_big") {
      return "That amount is too high. Please enter a smaller amount (maximum ₦2,147,483,647).";
    }
    if (amountIssue?.code === "too_small") {
      return "Please enter an amount that meets the minimum required.";
    }
    if (issues.length) return "Please check the betting account and amount, then try again.";
  } catch {}
  if (/too_big|maximum.*2147483647|amountNgn/i.test(raw)) {
    return "That amount is too high. Please enter a smaller amount (maximum ₦2,147,483,647).";
  }
  if (/too_small|minimum/i.test(raw) && /amount/i.test(raw)) {
    return "The amount is below the minimum. Please enter a higher amount.";
  }
  if (/^\\s*[\\[{]/.test(raw)) {
    return "Please check the betting account and amount, then try again.";
  }
  return raw;
}


// Fund betting wallets (betting.* actions). Amounts are in naira, charged in USD.
export default function Betting() {
  const [tab, setTab] = useState<"fund" | "livescore">("fund");
  const billers = useAsync(() => nativeAction<{ provider: "bigisub" | "payvessel"; billers: Biller[]; error: string | null }>("betting.billers"));
  const [billerId, setBillerId] = useState("");
  const [itemId, setItemId] = useState("");
  const [account, setAccount] = useState("");
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [pin, setPin] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [preparedPayment, setPreparedPayment] = useState<{ authorization: PreparedNativePaymentAuthorization; requestId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (billerId || !billers.data?.billers?.length) return;
    const sportyBet = billers.data.billers.find((b) => /sporty\s*bet/i.test(b.biller_name));
    if (sportyBet) setBillerId(sportyBet.biller_id);
  }, [billers.data?.billers, billerId]);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);

  const items = useAsync(async () => (billerId ? (await nativeAction<{ items: Item[] }>("betting.items", { billerId })).items : []), [billerId]);
  useEffect(() => { if (items.data?.length === 1) setItemId(items.data[0].item_id); }, [items.data]);
  useEffect(() => setQuote(null), [billerId, itemId, account, amount]);

  const provider = billers.data?.provider;
  const biller = billers.data?.billers.find((b) => b.biller_id === billerId);
  const ngn = Math.floor(Number(amount) || 0);

  async function getQuote() {
    setBusy(true); setError(null);
    try { setQuote(await nativeAction<Quote>("betting.quote", { provider, billerId, itemId, account: account.trim(), amountNgn: ngn })); }
    catch (e) { setError(friendlyBettingError(e)); }
    setBusy(false);
  }

  async function openPaymentAuthorization() {
    if (!quote) return;
    setBusy(true); setError(null); setUsePin(false);
    const requestId = uuid();
    const details = { provider, request_id: requestId, biller_id: billerId, item_id: itemId, account: account.trim(), account_name: quote.accountName, amount_ngn: ngn, expected_usd: quote.usd };
    try {
      const authorization = await prepareNativePaymentAuthorization("betting_purchase", details);
      setPreparedPayment({ authorization, requestId });
      setAuthorizationOpen(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function pay() {
    if (!quote) return;
    setBusy(true); setError(null);
    try {
      const requestId = preparedPayment?.requestId ?? uuid();
      let r: { status: string; orderId: string; error?: string };
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedPayment) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedPayment.authorization);
          r = await nativeAction<{ status: string; orderId: string; error?: string }>("betting.purchase", {
            provider, billerId, itemId, account: account.trim(), amountNgn: ngn, expectedUsd: quote.usd,
            accountName: quote.accountName, authorizationId, requestId, validationRef: quote.validationRef,
          });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        r = await nativeAction<{ status: string; orderId: string; error?: string }>("betting.purchase", {
          provider, billerId, itemId, account: account.trim(), amountNgn: ngn, expectedUsd: quote.usd,
          accountName: quote.accountName, pin, requestId, validationRef: quote.validationRef,
        });
      }
      if (r.error && r.status === "failed") throw new Error(r.error);
      setAuthorizationOpen(false);
      setPreparedPayment(null);
      Alert.alert(r.status === "completed" ? "Account funded" : "Payment processing", r.error ?? `₦${ngn.toLocaleString()} to ${quote.accountName} (${quote.billerName}) is ${r.status}.`);
      setQuote(null); setPin(""); setUsePin(false); setAmount(""); setTab("fund");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  if (tab === "livescore") {
    return (
      <View style={[s.screen, { flex: 1 }]}
      >
        <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -8 }] }}><Pressable onPress={() => setTab("fund")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#374151", fontSize: 14, fontWeight: "700" }}>BETTING</Text></Pressable><Pressable onPress={() => setTab("livescore")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: "#14532D", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>LIVESCORE</Text></Pressable></View>
        <View style={{ flex: 1, minHeight: 0, transform: [{ translateY: -20 }] }}>
          <FootballLivescore />
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -8 }] }}><Pressable onPress={() => setTab("fund")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: "#14532D", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>BETTING</Text></Pressable><Pressable onPress={() => setTab("livescore")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#374151", fontSize: 14, fontWeight: "700" }}>LIVESCORE</Text></Pressable></View>
      {tab === "fund" ? (
        <>
          <View style={{ transform: [{ translateY: -16 }] }}>
          <ErrorText>{friendlyBettingError(billers.data?.error ?? billers.error)}</ErrorText>
          <View style={{ gap: 32 }}>
          <Select label="Betting platform" loading={billers.loading} value={billerId} onChange={(v) => { setBillerId(v); setItemId(""); }} options={(billers.data?.billers ?? []).map((b) => ({ value: b.biller_id, label: b.biller_name }))} />
          {(items.data?.length ?? 0) > 1 && <Select label="Product" loading={items.loading} value={itemId} onChange={setItemId} options={(items.data ?? []).map((i) => ({ value: i.item_id, label: i.item_name }))} />}
          <Field label="Betting account / user ID" value={account} onChangeText={setAccount} autoCapitalize="none" maxLength={30} />
          <Field label={`Amount (NGN)${biller?.min_amount ? ` · min ₦${biller.min_amount.toLocaleString()}` : ""}`} value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ""))} keyboardType="number-pad" />
          {quote ? (
            <>
              <Card>
                <View style={s.row}><Text style={s.muted}>Account name</Text><Text style={s.label}>{quote.accountName}</Text></View>
                <View style={s.row}><Text style={s.muted}>You pay</Text><Text style={s.h2}>{usd(quote.usd)}</Text></View>
              </Card>
              <ErrorText>{friendlyBettingError(error)}</ErrorText>
              <Button title="Pay" onPress={openPaymentAuthorization} loading={busy} disabled={busy || !biometricReady} />
              <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={pay} onConfirmPin={pay} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setPreparedPayment(null); setUsePin(false); setPin(""); setError(null); }} error={error} title="Authorize betting payment" />
            </>
          ) : (
            <>
              <ErrorText>{error}</ErrorText>
              <View style={{ marginTop: 24, transform: [{ translateY: -4 }] }}><Button title="Verify account & get price" onPress={getQuote} loading={busy} disabled={!provider || !billerId || !itemId || !account.trim() || ngn <= 0} /></View>
            </>
          )}

          </View>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}