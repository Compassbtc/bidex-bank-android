import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { getDashboard, getAccountRates, nativeAction, type AccountRate } from "@/lib/api";
import { completeNativePaymentAuthorization, prepareNativePaymentAuthorization, isNativePaymentEnabled, type PreparedNativePaymentAuthorization } from "@/lib/native-payment";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";

type Recipient = { id: string; recipient_email: string; label: string | null };
type Bank = { code: string; name: string };
type Beneficiary = { id: string; label?: string; account_name: string; account_number: string; bank_name: string; bank_code: string; swift_code?: string; routing_number?: string; country: string; currency: string };

function displayBankCurrency(code: string) {
  const normalized = String(code ?? "").toUpperCase();
  if (normalized === "EUR") return "GHC";
  if (normalized === "NGN") return "EUR";
  if (normalized === "GHS" || normalized === "GHC") return "NGN";
  return normalized;
}

function actualPayoutCurrency(displayCode: string) {
  const normalized = String(displayCode ?? "").toUpperCase();
  if (normalized === "GHC") return "EUR";
  if (normalized === "EUR") return "NGN";
  if (normalized === "NGN") return "GHS";
  return normalized;
}

const PAYOUT_COUNTRIES: Record<string, { code: string; name: string }> = {
  NGN: { code: "NG", name: "Nigeria" }, GHS: { code: "GH", name: "Ghana" }, KES: { code: "KE", name: "Kenya" },
  UGX: { code: "UG", name: "Uganda" }, TZS: { code: "TZ", name: "Tanzania" }, RWF: { code: "RW", name: "Rwanda" },
  ZAR: { code: "ZA", name: "South Africa" }, ZMW: { code: "ZM", name: "Zambia" }, MWK: { code: "MW", name: "Malawi" },
  XAF: { code: "CM", name: "Cameroon" }, XOF: { code: "SN", name: "Senegal" }, EGP: { code: "EG", name: "Egypt" },
  MAD: { code: "MA", name: "Morocco" }, SLL: { code: "SL", name: "Sierra Leone" }, ETB: { code: "ET", name: "Ethiopia" },
  CDF: { code: "CD", name: "DR Congo" }, GNF: { code: "GN", name: "Guinea" }, MZN: { code: "MZ", name: "Mozambique" },
  USD: { code: "US", name: "United States" }, CAD: { code: "CA", name: "Canada" }, GBP: { code: "GB", name: "United Kingdom" },
  EUR: { code: "DE", name: "Germany" }, BRL: { code: "BR", name: "Brazil" }, MXN: { code: "MX", name: "Mexico" }, COP: { code: "CO", name: "Colombia" },
};

export default function Transfer() {
  const dashboard = useAsync(getDashboard);
  const rateState = useAsync(getAccountRates);
  const recipients = useAsync(() => nativeAction<Recipient[]>("recipients.list"));
  const beneficiaries = useAsync(() => nativeAction<Beneficiary[]>("beneficiaries.list"));
  const savedBeneficiaries = beneficiaries?.data ?? [];
  const savedRecipients = recipients?.data ?? [];
  const [tab, setTab] = useState<"bank" | "internal">("bank");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [save, setSave] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [bankCurrency, setBankCurrency] = useState("USD");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [swiftCode, setSwiftCode] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [bankAmount, setBankAmount] = useState("");
  const [saveBank, setSaveBank] = useState(false);
  const [saveBankLabel, setSaveBankLabel] = useState("");
  const [banks, setBanks] = useState<Bank[]>([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [verifiedAccountName, setVerifiedAccountName] = useState("");
  const [accountChecking, setAccountChecking] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const [bankSearchOpen, setBankSearchOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [preparedAuthorization, setPreparedAuthorization] = useState<PreparedNativePaymentAuthorization | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);

  const profile = dashboard.data?.profile;
  const availableBalance = Number(profile?.balance ?? 0);
  const currencyOptions = (rateState.data?.rates ?? []).filter((r: AccountRate) => r.withdraw_enabled && r.code !== "USDT");
  const displayCurrencyOptions = currencyOptions.map((rate: AccountRate) => ({ ...rate, code: displayBankCurrency(rate.code) }));
  const eurIndex = displayCurrencyOptions.findIndex((r: AccountRate) => r.code === "EUR");
  const usdIndex = displayCurrencyOptions.findIndex((r: AccountRate) => r.code === "USD");
  if (eurIndex !== -1 && usdIndex !== -1) {
    [displayCurrencyOptions[eurIndex], displayCurrencyOptions[usdIndex]] = [displayCurrencyOptions[usdIndex], displayCurrencyOptions[eurIndex]];
  }
  const payoutCurrency = actualPayoutCurrency(bankCurrency);
  const selectedCurrency = currencyOptions.find((r: AccountRate) => r.code === payoutCurrency);
  const country = PAYOUT_COUNTRIES[payoutCurrency];
  const needsWire = !country;
  const isNgn = payoutCurrency === "NGN";
  const bankValue = Number(bankAmount);
  const debitAmount = Number.isFinite(bankValue) && bankValue > 0 ? Number((isNgn ? bankValue / (Number(selectedCurrency?.withdraw_rate) || 1) : bankValue).toFixed(2)) : 0;
  const localAmount = Number.isFinite(bankValue) && bankValue > 0 ? Number((isNgn ? bankValue : bankValue * (Number(selectedCurrency?.withdraw_rate) || 1)).toFixed(2)) : 0;
  const internalValue = Number(amount);

  useEffect(() => {
    if (!currencyOptions.length) return;
    if (!displayCurrencyOptions.some((r: AccountRate) => r.code === bankCurrency)) setBankCurrency(displayBankCurrency(currencyOptions[0].code));
  }, [rateState.data]);

  useEffect(() => {
    let active = true;
    setBanks([]);
    setBankCode("");
    if (!country || bankCurrency === "USD" || bankCurrency === "ZAR") return;
    setBanksLoading(true);
    nativeAction<{ banks: Bank[] }>("payout.banks", { country: country.code })
      .then((r) => { if (active) setBanks(r.banks ?? []); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (active) setBanksLoading(false); });
    return () => { active = false; };
  }, [payoutCurrency]);

  useEffect(() => {
    let active = true;
    setVerifiedAccountName("");
    if (!isNgn || !/^\d{10}$/.test(accountNumber) || !/^\d+$/.test(bankCode)) return;
    setAccountChecking(true);
    nativeAction<{ ok: boolean; accountName?: string; accountNumber?: string; error?: string }>("payout.resolve-ngn-account", { accountNumber, bankCode })
      .then((r) => {
        if (!active) return;
        if (r.ok && r.accountNumber === accountNumber && r.accountName) {
          setVerifiedAccountName(r.accountName);
          setError((current) => current && /invalid.*account|account.*invalid/i.test(current) ? null : current);
        } else setError(r.error || "Could not verify this Nigerian bank account.");
      })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (active) setAccountChecking(false); });
    return () => { active = false; };
  }, [isNgn, accountNumber, bankCode]);

  function chooseBeneficiary(b: Beneficiary) {
    setAccountName(b.account_name); setAccountNumber(b.account_number); setBankName(b.bank_name);
    setBankCode(b.bank_code); setSwiftCode(b.swift_code ?? ""); setRoutingNumber(b.routing_number ?? "");
    setBankCurrency(displayBankCurrency(b.currency));
  }

  async function openAuthorization() {
    setError(null); setUsePin(false); setBusy(true);
    try {
      const prepared = tab === "internal"
        ? await prepareNativePaymentAuthorization("internal_transfer", { email: email.trim().toLowerCase(), amount: internalValue, currency: "USD", note })
        : await prepareNativePaymentAuthorization("bank_transfer", { amount: debitAmount, meta: {
            account_name: finalAccountName, account_number: accountNumber, bank_name: banks.find((b) => b.code === bankCode)?.name ?? bankName,
            bank_code: bankCode || swiftCode || bankName, swift_code: swiftCode, routing_number: routingNumber,
            country: country?.name ?? "International", country_code: country?.code ?? "", payout_currency: payoutCurrency,
            payout_amount: localAmount, payout_rate: Number(selectedCurrency?.withdraw_rate) || 1,
          } });
      setPreparedAuthorization(prepared);
      setAuthorizationOpen(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function submitInternal() {
    setBusy(true); setError(null);
    try {
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          await nativeAction("transfer.internal-biometric", { email: email.trim(), amount: internalValue, note, saveRecipient: save, label: saveLabel, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("transfer.internal", { email: email.trim(), amount: internalValue, pin, note, saveRecipient: save, label: saveLabel });
      }
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      if (save) {
        await recipients.reload(false);
        setSave(false);
        setSaveLabel("");
      }
      Alert.alert("Sent", `${usd(internalValue)} sent to ${email.trim()}.`, [{ text: "Done" }]);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function submitBank() {
    setBusy(true); setError(null);
    try {
      const meta = {
        account_name: finalAccountName, account_number: accountNumber, bank_name: banks.find((b) => b.code === bankCode)?.name ?? bankName,
        bank_code: bankCode || swiftCode || bankName, swift_code: swiftCode, routing_number: routingNumber,
        country: country?.name ?? "International", country_code: country?.code ?? "",
        payout_currency: payoutCurrency, payout_amount: localAmount, payout_rate: Number(selectedCurrency?.withdraw_rate) || 1,
      };
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          await nativeAction("transfer.bank-biometric", { amount: debitAmount, meta, authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        await nativeAction("transfer.bank", { amount: debitAmount, pin, meta });
      }
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      let beneficiarySaveFailed = false;
      if (saveBank) {
        try {
          await nativeAction("beneficiaries.save", {
            label: saveBankLabel.trim() || finalAccountName,
            account_name: finalAccountName,
            account_number: accountNumber,
            bank_name: banks.find((b) => b.code === bankCode)?.name ?? bankName,
            bank_code: bankCode || swiftCode || bankName,
            swift_code: swiftCode,
            routing_number: routingNumber,
            country: country?.name ?? "International",
            currency: payoutCurrency,
          });
          await beneficiaries.reload(false);
          setSaveBank(false);
          setSaveBankLabel("");
        } catch {
          beneficiarySaveFailed = true;
        }
      }
      Alert.alert(
        "Transfer submitted",
        beneficiarySaveFailed
          ? "Your bank transfer was submitted, but this account could not be saved. The Save this account toggle is still on; please try again."
          : saveBank
            ? "Your bank transfer was submitted and the account was saved for next time."
            : "Your bank transfer has been submitted for processing.",
        [{ text: "Done" }]
      );
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  const finalAccountName = isNgn ? verifiedAccountName : accountName;
  const canSubmitBank = Boolean(accountNumber && bankAmount && debitAmount > 0 && debitAmount <= availableBalance && (needsWire ? bankName && accountName && swiftCode : ["USD", "ZAR"].includes(payoutCurrency) ? bankName && finalAccountName && swiftCode : bankCode && finalAccountName) && (!isNgn || verifiedAccountName) && (!isNgn || Number(selectedCurrency?.withdraw_rate) > 0));
  if (dashboard.loading && !dashboard.data) return <Loading />;

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -8 }] }}>
        <Pressable onPress={() => { setTab("bank"); setError(null); }} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: tab === "bank" ? "#14532D" : "transparent" }}>
          <Text style={{ color: tab === "bank" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>BANK TRANSFER</Text>
        </Pressable>
        <Pressable onPress={() => { setTab("internal"); setError(null); }} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: tab === "internal" ? "#14532D" : "transparent" }}>
          <Text style={{ color: tab === "internal" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>BIDEX USER</Text>
        </Pressable>
      </View>

      {tab === "bank" ? (
        <View style={{ gap: 14, transform: [{ translateY: 0 }] }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, transform: [{ translateY: -12 }, { translateX: 18 }] }}>
            {displayCurrencyOptions.map((r: AccountRate) => <Pressable key={r.code} onPress={() => { setBankCurrency(r.code); setAccountName(""); setAccountNumber(""); setBankName(""); setBankCode(""); setBankSearch(""); setBankSearchOpen(false); setSwiftCode(""); setRoutingNumber(""); setVerifiedAccountName(""); }} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: bankCurrency === r.code ? colors.primary : colors.border, backgroundColor: bankCurrency === r.code ? colors.accent : "#fff" }}><Text style={{ color: colors.primary, fontWeight: "700" }}>{r.code}</Text></Pressable>)}
          </View>

          <Field label={bankCurrency === "EUR" ? "Account number / IBAN" : "Account number"} value={accountNumber} onChangeText={(v) => setAccountNumber(bankCurrency === "EUR" ? v.replace(/[^a-zA-Z0-9]/g, "").slice(0, 34).toUpperCase() : v.replace(/\D/g, "").slice(0, bankCurrency === "NGN" ? 10 : 34))} keyboardType="default" autoCapitalize="characters" />
          {["EUR", "GBP", "USD", "ZAR"].includes(bankCurrency) ? <Field label="SWIFT / BIC code" value={swiftCode} onChangeText={setSwiftCode} autoCapitalize="characters" /> : null}
          {bankCurrency === "USD" ? <Field label="Routing number" value={routingNumber} onChangeText={setRoutingNumber} keyboardType="number-pad" /> : null}
          {["USD", "ZAR"].includes(bankCurrency) ? (
            <Field label="Bank Name" value={bankName} onChangeText={(value) => { setBankName(value); setBankCode(""); }} autoCapitalize="words" />
          ) : country && !["USD", "ZAR"].includes(bankCurrency) && (banksLoading || banks.length > 0) ? (
            <View style={{ gap: 8 }}>
              <Field label="Bank Name" value={bankSearch} onChangeText={(value) => { setBankSearch(value); setBankSearchOpen(value.trim().length > 0); setBankCode(""); setBankName(""); }} onFocus={() => { if (bankSearch.trim()) setBankSearchOpen(true); }} onPressIn={() => { if (bankSearch.trim()) setBankSearchOpen(true); }} />
              {bankSearchOpen ? (
                <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: "#fff", overflow: "hidden" }}>
                  <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ maxHeight: 240 }}>
                    {banks.filter((b) => b.name.toLowerCase().includes(bankSearch.toLowerCase())).slice(0, 40).map((b, index, filtered) => (
                      <Pressable key={b.code} onPress={() => { setBankCode(b.code); setBankName(b.name); setBankSearch(b.name); setBankSearchOpen(false); }} style={{ paddingVertical: 13, paddingHorizontal: 12, borderBottomWidth: index === filtered.length - 1 ? 0 : 1, borderBottomColor: colors.border, backgroundColor: bankCode === b.code ? colors.accent : "#fff" }}>
                        <Text style={{ color: colors.text, fontSize: 14, fontWeight: bankCode === b.code ? "700" : "400" }}>{b.name}</Text>
                      </Pressable>
                    ))}
                    {banks.filter((b) => b.name.toLowerCase().includes(bankSearch.toLowerCase())).length === 0 ? <Text style={{ color: colors.muted, padding: 12, fontSize: 13 }}>No bank found</Text> : null}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          ) : <Field label="Bank Name" value={bankName} onChangeText={(value) => { setBankName(value); setBankCode(""); }} autoCapitalize="words" />}
          {isNgn ? (
            <View style={{ gap: 6 }}>
              <Text style={s.label}>Verified account name</Text>
              <View style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 9, backgroundColor: colors.surface }}>
                <Text style={{ color: verifiedAccountName ? colors.text : colors.muted, fontSize: 14 }}>
                  {accountChecking ? "Verifying account..." : verifiedAccountName || "Enter account number and select bank"}
                </Text>
              </View>
            </View>
          ) : <Field label="Account name" value={accountName} onChangeText={setAccountName} />}
          {needsWire ? <Field label="SWIFT / BIC code" value={swiftCode} onChangeText={setSwiftCode} autoCapitalize="characters" /> : null}
          <Field label={isNgn ? "Amount (NGN)" : `Amount (${bankCurrency})`} value={bankAmount} onChangeText={(v) => setBankAmount(v.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" />
          <Text style={s.muted}>Available USD balance: {usd(availableBalance)}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Recipient gets {selectedCurrency?.symbol ?? ""}{localAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })} · Estimated debit {usd(debitAmount)}</Text>
          <ErrorText>{error}</ErrorText>
          <View style={s.row}><Text style={s.label}>Save this account for next time</Text><Switch value={saveBank} onValueChange={setSaveBank} trackColor={{ true: colors.primary }} /></View>
          {saveBank ? <Field label="Nickname (optional)" value={saveBankLabel} onChangeText={setSaveBankLabel} /> : null}
          <Button title="Send to bank" onPress={openAuthorization} loading={busy} disabled={busy || !biometricReady || !canSubmitBank} />
          {savedBeneficiaries.filter((b) => displayBankCurrency(b.currency) === bankCurrency).length ? <Card><Text style={s.label}>Saved accounts</Text><View style={{ gap: 8 }}>{savedBeneficiaries.filter((b) => displayBankCurrency(b.currency) === bankCurrency).map((b) => <View key={b.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}><Pressable onPress={() => chooseBeneficiary(b)} style={{ flex: 1, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 9, backgroundColor: colors.accent }}><Text style={{ color: colors.primary, fontWeight: "600" }}>{b.label || b.account_name}</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{b.bank_name} · {b.account_number} · {b.currency}</Text></Pressable><Pressable onPress={() => Alert.alert("Delete saved account?", b.label || b.account_name, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { await nativeAction("beneficiaries.delete", { id: b.id }); beneficiaries.reload(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } } }])} style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: "#DC2626" }}><Text style={{ color: "#DC2626", fontWeight: "700", fontSize: 12 }}>DELETE</Text></Pressable></View>)}</View></Card> : null}
        </View>
      ) : (
        <View style={{ gap: 18, transform: [{ translateY: -16 }] }}>
          <Field label="Recipient email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Amount (USD)" value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" />
          <Text style={s.muted}>Available USD balance: {availableBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={240} />
          <View style={s.row}><Text style={s.label}>Save this user for next time</Text><Switch value={save} onValueChange={setSave} trackColor={{ true: colors.primary }} /></View>
          {save ? <Field label="Nickname (optional)" value={saveLabel} onChangeText={setSaveLabel} /> : null}
          <ErrorText>{error}</ErrorText>
          <View style={{ transform: [{ translateY: 16 }] }}><Button title="Send instantly" onPress={openAuthorization} loading={busy} disabled={busy || !biometricReady || !email.trim() || !(internalValue > 0) || internalValue > availableBalance} /></View>
          {savedRecipients.length > 0 && <View style={{ transform: [{ translateY: 8 }] }}><Card><Text style={s.label}>Saved users</Text><View style={{ gap: 8 }}>{savedRecipients.map((r) => <View key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}><Pressable onPress={() => setEmail(r.recipient_email)} style={{ flex: 1, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 9, backgroundColor: colors.accent }}><Text style={{ color: colors.primary, fontWeight: "600" }}>{r.label || r.recipient_email}</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{r.recipient_email}</Text></Pressable><Pressable onPress={() => Alert.alert("Delete saved user?", r.label || r.recipient_email, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { await nativeAction("recipients.delete", { id: r.id }); recipients.reload(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } } }])} style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: "#DC2626" }}><Text style={{ color: "#DC2626", fontWeight: "700", fontSize: 12 }}>DELETE</Text></Pressable></View>)}</View></Card></View>}
        </View>
      )}
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={tab === "bank" ? submitBank : submitInternal} onConfirmPin={tab === "bank" ? submitBank : submitInternal} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setPreparedAuthorization(null); setUsePin(false); setPin(""); setError(null); }} error={error} title={tab === "bank" ? `Authorize ${usd(debitAmount)} bank transfer` : "Authorize transfer"} />
    </ScrollView>
  );
}
