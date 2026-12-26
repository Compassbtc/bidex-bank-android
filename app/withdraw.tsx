import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { nativeAction } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { Select } from "@/components/pickers";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";
import { FLW_PAYOUT_COUNTRY, countriesForCurrency } from "@/lib/payout";
import { colors, usd } from "@/lib/theme";
import { completeNativePaymentAuthorization, prepareNativePaymentAuthorization, isNativePaymentEnabled, type PreparedNativePaymentAuthorization } from "@/lib/native-payment";

type Rate = { code: string; name: string; symbol: string | null; withdraw_rate: number; withdraw_enabled: boolean };
type Beneficiary = { id: string; label: string | null; account_name: string; account_number: string; bank_name: string; bank_code: string; swift_code: string; routing_number: string; country: string; currency: string };
const ORDER = ["USD", "EUR", "GBP", "NGN"];

// Withdraw USD balance to a bank account (transfer.bank). Mirrors the web app's
// bank payout: NGN is entered in naira and verified; other currencies in USD.
export default function Withdraw() {
  const rates = useAsync(async () => {
    const { data, error } = await supabase.from("fx_rates").select("code,name,symbol,withdraw_rate,withdraw_enabled").order("code");
    if (error) throw error;
    return ((data ?? []) as Rate[])
      .filter((r) => r.code !== "USDT" && r.withdraw_enabled !== false)
      .sort((a, b) => (ORDER.indexOf(a.code) + 100) % 100 - (ORDER.indexOf(b.code) + 100) % 100);
  });
  const saved = useAsync(() => nativeAction<Beneficiary[]>("beneficiaries.list"));

  const [code, setCode] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [swift, setSwift] = useState("");
  const [routing, setRouting] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [preparedAuthorization, setPreparedAuthorization] = useState<PreparedNativePaymentAuthorization | null>(null);
  const [save, setSave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currency = rates.data?.find((r) => r.code === code) ?? rates.data?.[0];
  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);
  useEffect(() => { if (!code && rates.data?.[0]) setCode(rates.data[0].code); }, [rates.data, code]);
  const isNgn = currency?.code === "NGN";
  const bankCountry = currency ? FLW_PAYOUT_COUNTRY[currency.code] ?? "" : "";
  const country = currency ? countriesForCurrency(currency.code)[0] : undefined;

  const banks = useAsync(async () => {
    if (!bankCountry) return [] as { code: string; name: string }[];
    const r = await nativeAction<{ banks: { code: string; name: string }[] }>("payout.banks", { country: bankCountry });
    return r.banks ?? [];
  }, [bankCountry]);

  const fxRate = useAsync(async () => {
    if (!currency || isNgn) return null;
    const r = await nativeAction<{ rate: number | null }>("payout.rate", { to: currency.code, kind: "withdraw" });
    return r.rate;
  }, [currency?.code]);

  // Verify NGN account names with the bank before paying.
  const [verified, setVerified] = useState<{ number: string; name: string } | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  useEffect(() => {
    setVerified(null); setVerifyError(null);
    if (!isNgn || !/^\d{10}$/.test(accountNumber) || !/^\d+$/.test(bankCode)) return;
    let live = true;
    nativeAction<{ ok: boolean; accountName?: string; accountNumber?: string; error?: string }>("payout.resolve-ngn-account", { accountNumber, bankCode })
      .then((r) => { if (!live) return; if (r.ok && r.accountName) { setVerified({ number: accountNumber, name: r.accountName }); setAccountName(r.accountName); } else setVerifyError(r.error ?? "We couldn't verify this account."); })
      .catch((e) => live && setVerifyError(e.message));
    return () => { live = false; };
  }, [isNgn, accountNumber, bankCode]);

  const perUsd = isNgn ? Number(currency?.withdraw_rate) || 0 : fxRate.data && fxRate.data > 0 ? fxRate.data : Number(currency?.withdraw_rate) || 1;
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;
  const debit = valid ? Number((isNgn ? value / (perUsd || 1) : value).toFixed(2)) : 0;
  const local = valid ? Number((isNgn ? value : value * perUsd).toFixed(2)) : 0;
  const finalName = isNgn ? verified?.name ?? "" : accountName.trim();
  const selectedBank = banks.data?.find((b) => b.code === bankCode);

  const ready = Boolean(currency) && valid && accountNumber.trim() && finalName &&
    (bankCountry ? bankCode : bankName.trim() && swift.trim()) && (!isNgn || perUsd > 0);

  function pickBeneficiary(b: Beneficiary) {
    setCode(b.currency); setAccountNumber(b.account_number); setAccountName(b.account_name);
    setBankCode(b.bank_code); setBankName(b.bank_name); setSwift(b.swift_code ?? ""); setRouting(b.routing_number ?? "");
  }

  async function openAuthorization() {
    if (!currency) return;
    setError(null); setUsePin(false); setBusy(true);
    const meta = {
      account_name: finalName, account_number: accountNumber.trim(), bank_name: selectedBank?.name ?? bankName.trim(),
      bank_code: bankCode || swift.trim() || bankName.trim(), swift_code: swift.trim(), routing_number: routing.trim(),
      country: country?.name ?? "", country_code: bankCountry || country?.code || "", payout_currency: currency.code,
      payout_amount: local, payout_rate: perUsd,
    };
    try {
      const prepared = await prepareNativePaymentAuthorization("bank_transfer", { amount: debit, meta });
      setPreparedAuthorization(prepared);
      setAuthorizationOpen(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!currency) return;
    setBusy(true); setError(null);
    const meta = {
      account_name: finalName,
      account_number: accountNumber.trim(),
      bank_name: selectedBank?.name ?? bankName.trim(),
      bank_code: bankCode || swift.trim() || bankName.trim(),
      swift_code: swift.trim(),
      routing_number: routing.trim(),
      country: country?.name ?? "",
      country_code: bankCountry || country?.code || "",
      payout_currency: currency.code,
      payout_amount: local,
      payout_rate: perUsd,
    };
    try {
      const beneficiary = { label: finalName, account_name: finalName, account_number: meta.account_number, bank_name: meta.bank_name, bank_code: bankCode, swift_code: meta.swift_code, routing_number: meta.routing_number, country: meta.country };
      let r: { transactionId: string; payout: { ok: boolean; error?: string } };
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          r = await nativeAction<{ transactionId: string; payout: { ok: boolean; error?: string } }>("transfer.bank-biometric", { amount: debit, meta, authorizationId, saveBeneficiary: save, beneficiary });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") {
            setUsePin(true);
            setError("Enter your transaction PIN to continue.");
            return;
          }
          throw e;
        }
      } else {
        r = await nativeAction("transfer.bank", { amount: debit, pin, meta, saveBeneficiary: save, beneficiary });
      }
      const msg = r.payout?.ok
        ? `Your withdrawal to ${finalName} was submitted and is awaiting bank confirmation.`
        : `${r.payout?.error ?? "The payout provider didn't confirm yet."} Your withdrawal is pending review.`;
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      Alert.alert(r.payout?.ok ? "Withdrawal submitted" : "Withdrawal pending", msg, [{ text: "Done", onPress: () => router.back() }]);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }

  if (rates.loading && !rates.data) return <Loading />;
  if (!rates.data?.length) return <View style={s.screen}><ErrorText>{rates.error ?? "Withdrawals are not available right now."}</ErrorText></View>;

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Text style={s.label}>Receive in</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {rates.data.map((r) => {
          const selected = r.code === (currency?.code ?? "");
          return (
            <Pressable key={r.code} onPress={() => { setCode(r.code); setBankCode(""); setVerified(null); }}
              accessibilityRole="button" accessibilityState={{ selected }}
              style={{ width: 64, height: 36, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: selected ? colors.primary : colors.accent }}>
              <Text style={{ color: selected ? "#fff" : colors.primary, fontWeight: "600" }}>{r.code}</Text>
            </Pressable>
          );
        })}
      </View>

      {(saved.data ?? []).filter((b) => b.currency === currency?.code).length > 0 && (
        <Card>
          <Text style={s.label}>Saved accounts</Text>
          {saved.data!.filter((b) => b.currency === currency?.code).map((b) => (
            <Pressable key={b.id} onPress={() => pickBeneficiary(b)} onLongPress={() => Alert.alert("Remove saved account?", b.label ?? b.account_name, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: async () => { await nativeAction("beneficiaries.delete", { id: b.id }); saved.reload(); } }])} style={{ paddingVertical: 8 }}>
              <Text style={{ color: colors.text, fontWeight: "600" }}>{b.label || b.account_name}</Text>
              <Text style={s.muted}>{b.bank_name} · {b.account_number}</Text>
            </Pressable>
          ))}
          <Text style={[s.muted, { fontSize: 12 }]}>Tap to use · long-press to remove</Text>
        </Card>
      )}

      {bankCountry ? (
        <Select label="Bank" loading={banks.loading} value={bankCode} onChange={setBankCode} options={(banks.data ?? []).map((b) => ({ value: b.code, label: b.name }))} />
      ) : (
        <>
          <Field label="Bank name" value={bankName} onChangeText={setBankName} />
          <Field label="SWIFT / BIC" value={swift} onChangeText={(t) => setSwift(t.toUpperCase())} autoCapitalize="characters" />
          <Field label={currency?.code === "USD" ? "Routing number (ABA)" : "Routing / sort code (optional)"} value={routing} onChangeText={setRouting} />
        </>
      )}
      <Field label={isNgn ? "Account number (10 digits)" : "Account number / IBAN"} value={accountNumber} onChangeText={(t) => setAccountNumber(isNgn ? t.replace(/\D/g, "").slice(0, 10) : t)} keyboardType={isNgn ? "number-pad" : "default"} autoCapitalize="characters" />
      {isNgn ? (
        verified ? <Text style={{ color: colors.success, fontWeight: "600" }}>✓ {verified.name}</Text> : <ErrorText>{verifyError}</ErrorText>
      ) : (
        <Field label="Account holder name" value={accountName} onChangeText={setAccountName} />
      )}

      <Field label={isNgn ? "Amount (NGN)" : "Amount (USD)"} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      {valid && (
        <Card>
          <View style={s.row}><Text style={s.muted}>Debited from balance</Text><Text style={s.label}>{usd(debit)}</Text></View>
          <View style={s.row}><Text style={s.muted}>Recipient gets</Text><Text style={s.label}>{currency?.code} {local.toLocaleString()}</Text></View>
          <View style={s.row}><Text style={s.muted}>Rate</Text><Text style={s.muted}>1 USD = {perUsd.toLocaleString()} {currency?.code}</Text></View>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
      <Button title="Withdraw" onPress={openAuthorization} loading={busy} disabled={busy || !biometricReady || !ready} />
      <View style={s.row}><Text style={s.label}>Save this account</Text><Switch value={save} onValueChange={setSave} trackColor={{ true: colors.primary }} /></View>
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={submit} onConfirmPin={submit} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setPreparedAuthorization(null); setUsePin(false); setPin(""); setError(null); }} error={error} title="Authorize withdrawal" />
    </ScrollView>
  );
}