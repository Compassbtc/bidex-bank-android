import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useEffect } from "react";
import { WebView } from "react-native-webview";
import { router } from "expo-router";
import { depositAction, getDepositSetup } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s } from "@/components/ui";
import { colors, usd } from "@/lib/theme";

const BIDEX_TOKEN_CONTRACT = "3DZkJb2jCSLkqXBZJvVGohzXg6CNeRq7mMfq2pADzQsZ";

// Mirrors the web deposit maths:
//  - NGN: user types Naira; USD credited = naira / rate; no fee.
//  - Other currencies: user types USD; fee added; pay = (usd + fee) * rate.
export default function Deposit() {
  const { data, error, loading } = useAsync(getDepositSetup);
  const [currency, setCurrency] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"fiat" | "crypto">("fiat");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [ngnDetails, setNgnDetails] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutTxRef, setCheckoutTxRef] = useState<string | null>(null);
  const [checkingCheckout, setCheckingCheckout] = useState(false);
  const [checkingTransfer, setCheckingTransfer] = useState(false);
  const [ngnTimeLeft, setNgnTimeLeft] = useState(0);
  const paymentCheckLock = useRef(false);


  const currencyOrder = ["USD", "GBP", "NGN", "EUR", "ZAR"];
  const currencies = (data?.rates ?? [])
    .filter((r) => r.deposit_enabled && r.code !== "USDT")
    .sort((a, b) => {
      const ai = currencyOrder.indexOf(a.code);
      const bi = currencyOrder.indexOf(b.code);
      return (ai < 0 ? currencyOrder.length : ai) - (bi < 0 ? currencyOrder.length : bi);
    });
  const isCrypto = activeTab === "crypto";
  const selected = currencies.find((c) => c.code === currency) ?? currencies[0];
  const isNgn = selected?.code === "NGN";

  useEffect(() => {
    if (!isCrypto) return;
    let active = true;
    setWalletLoading(true);
    setWalletError(null);
    depositAction<{ address: string | null; error?: string }>("wallet", {})
      .then((result) => {
        if (!active) return;
        setWalletAddress(result.address ?? null);
        if (!result.address) setWalletError(result.error ?? "Wallet address unavailable.");
      })
      .catch((e) => {
        if (active) setWalletError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => { if (active) setWalletLoading(false); });
    return () => { active = false; };
  }, [isCrypto]);

  useEffect(() => {
    const expiresAt = ngnDetails?.expiresAt;
    if (typeof expiresAt !== "string" || !expiresAt) {
      setNgnTimeLeft(0);
      return;
    }
    const expiry = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiry)) {
      setNgnTimeLeft(0);
      return;
    }
    const update = () => setNgnTimeLeft(Math.max(0, Math.ceil((expiry - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [ngnDetails?.expiresAt]);

  useEffect(() => {
    const txRef = typeof ngnDetails?.txRef === "string" ? ngnDetails.txRef : null;
    if (!txRef) return;
    let active = true;
    const verify = async () => {
      if (!active || paymentCheckLock.current) return;
      paymentCheckLock.current = true;
      try {
        const result = await depositAction<{ ok: boolean; error?: string }>("check_payment", { txRef });
        if (active && result.ok) {
          setStatus("Payment received. Your balance has been updated.");
          setNgnDetails(null);
          setValue("");
        }
      } catch {
        // Retry automatically; temporary provider lookup errors are expected.
      } finally {
        paymentCheckLock.current = false;
      }
    };
    void verify();
    const timer = setInterval(() => { void verify(); }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [ngnDetails?.txRef]);

  useEffect(() => {
    if (!isCrypto || !walletAddress) return;
    let active = true;
    let running = false;
    const sync = async () => {
      if (running) return;
      running = true;
      try {
        if (active) await depositAction("sync_crypto", {});
      } catch {
        // Retry on the next check; the server verifies deposits before crediting.
      } finally { running = false; }
    };
    void sync();
    const timer = setInterval(() => { void sync(); }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [isCrypto, walletAddress]);
  const rate = Number(selected?.deposit_rate) > 0 ? Number(selected?.deposit_rate) : 1;
  const n = Number(value);
  const valid = Number.isFinite(n) && n > 0;
  const quote = useMemo(() => {
    if (!valid) return { creditUsd: 0, fee: 0, pay: 0 };
    if (isNgn) return { creditUsd: +(n / rate).toFixed(2), fee: 0, pay: n };
    const fee = +((n * (data?.settings?.deposit_fee_percent ?? 0)) / 100 + (data?.settings?.deposit_fee_flat ?? 0)).toFixed(2);
    return { creditUsd: n, fee, pay: +((n + fee) * rate).toFixed(2) };
  }, [valid, isNgn, n, rate, data?.settings]);

  async function start() {
    if (!selected) return;
    setBusy(true); setFormError(null); setStatus(null);
    try {
      const result = await depositAction<{ txRef: string }>("create_request", { amount: quote.creditUsd, currency: selected.code, pay_amount: quote.pay });
      const txRef = result.txRef;
      if (isNgn) {
        setNgnDetails(await depositAction("start_ngn_transfer", { txRef, amount: quote.pay }));
        setStatus("Transfer the exact amount below. Your balance updates once the payment is confirmed.");
      } else {
        const { link } = await depositAction<{ link: string }>("start_checkout", { txRef, amount: quote.pay, currency: selected.code, paymentMethod: "card" });
        setCheckoutTxRef(txRef);
        setCheckoutUrl(link);
      }
    } catch (e) { setFormError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  if (loading) return <Loading />;
  if (checkoutUrl && checkoutTxRef) return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: 14, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Text style={s.h2}>Secure card checkout</Text>
        <Text style={s.muted}>Complete your payment securely. BIDEX will verify it with the payment provider before updating your balance.</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Check payment" loading={checkingCheckout} disabled={checkingCheckout} onPress={async () => {
            setCheckingCheckout(true);
            try {
              const result = await depositAction<{ ok: boolean; error?: string }>("check_payment", { txRef: checkoutTxRef });
              if (result.ok) {
                setStatus("Payment confirmed. Your balance has been updated.");
                setCheckoutUrl(null);
                setCheckoutTxRef(null);
              } else {
                setFormError(result.error ?? "Payment is not confirmed yet. If you have just paid, wait a moment and check again.");
              }
            } catch (e) {
              setFormError(e instanceof Error ? e.message : String(e));
            } finally { setCheckingCheckout(false); }
          }} style={{ flex: 1 }} />
          <Button title="Close" variant="outline" onPress={() => { setCheckoutUrl(null); setCheckoutTxRef(null); }} style={{ flex: 1 }} />
        </View>
        <ErrorText>{formError}</ErrorText>
      </View>
      <WebView
        source={{ uri: checkoutUrl }}
        style={{ flex: 1 }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        startInLoadingState
        onError={({ nativeEvent }) => setFormError(nativeEvent.description || "Could not load the secure checkout page.")}
      />
    </View>
  );
  if (isCrypto) return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -16 }] }]} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 18, padding: 4, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, transform: [{ translateY: -12 }] }}>
        <Pressable onPress={() => setActiveTab("fiat")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "transparent", borderWidth: 1, borderColor: "transparent" }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>BANK DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setActiveTab("crypto")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.primary }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>CRYPTO</Text>
        </Pressable>
      </View>
      <View style={{ transform: [{ translateY: -12 }] }}>
      <Card style={{ backgroundColor: "#14532D", padding: 20, gap: 12 }}>
        <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 11, letterSpacing: 2, fontWeight: "700" }}>SOLANA (SPL) NETWORK</Text>
        <Text selectable style={{ color: "#FFFFFF", fontFamily: "monospace", fontSize: 13, lineHeight: 21 }}>{walletLoading ? "Creating your wallet address…" : walletAddress ?? walletError ?? "Wallet address unavailable"}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={!walletAddress}
          onPress={() => walletAddress && Share.share({ message: walletAddress })}
          style={({ pressed }) => ({
            width: "100%",
            marginTop: 0,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 7,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.25)",
            backgroundColor: "rgba(255,255,255,0.10)",
            paddingHorizontal: 12,
            paddingVertical: 9,
            opacity: !walletAddress ? 0.5 : pressed ? 0.8 : 1,
          })}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: "#FFFFFF", fontFamily: "sans-serif", fontSize: 20, fontWeight: "800", letterSpacing: 0.2, textAlign: "center", includeFontPadding: false }}>Share / Copy wallet address</Text>
        </Pressable>
      </Card>
      <Card>
        <Text style={s.label}>How to deposit</Text>
        <Text style={s.muted}>1. Copy or share the Solana wallet address above.</Text>
        <Text style={s.muted}>2. Send $BIDEX or $USDT on the Solana network only.</Text>
        <Text style={s.muted}>3. Your deposit is added to your USD balance after confirmations.</Text>
      </Card>
      <Card>
        <Text style={s.label}>$BIDEX BANK Contract Address</Text>
        <Text selectable style={{ color: colors.text, fontFamily: "monospace", fontSize: 13 }}>{BIDEX_TOKEN_CONTRACT}</Text>
        <Text style={s.muted}>Buy $BIDEX on Solana decentralized exchanges. Do not send crypto assets to the contract address.</Text>
      </Card>
      <ErrorText>{walletError}</ErrorText>
      </View>
    </ScrollView>
  );
  if (data?.settings?.deposit_enabled === false) return <View style={s.screen}><Text style={s.muted}>Deposits are currently disabled.</Text></View>;
  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -16 }] }]} keyboardShouldPersistTaps="handled">
      <ErrorText>{error}</ErrorText>
      <View style={{ transform: [{ translateY: 8 }] }}>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 18, padding: 4, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, transform: [{ translateY: -20 }] }}>
        <Pressable onPress={() => setActiveTab("fiat")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.primary }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>BANK DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setActiveTab("crypto")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "transparent", borderWidth: 1, borderColor: "transparent" }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>CRYPTO</Text>
        </Pressable>
      </View>
      <View style={{ transform: [{ translateY: -8 }] }}>
      <Card style={{ gap: 12 }}>
        <Text style={s.label}>Select currency</Text>
        <View style={{ flexDirection: "row", flexWrap: "nowrap", gap: 6 }}>
          {currencies.map((c) => {
            const on = c.code === selected?.code;
            return <Pressable key={c.code} onPress={() => { setCurrency(c.code); setNgnDetails(null); setStatus(null); }} style={{ flex: 1, minWidth: 0, alignItems: "center", paddingVertical: 10, paddingHorizontal: 2, borderRadius: 10, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.background }}><Text style={{ color: on ? "#fff" : colors.text, fontWeight: "700", fontSize: 12 }}>{c.code}</Text></Pressable>;
          })}
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 4 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Live deposit rate</Text>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>1 USD = {rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} {selected?.code ?? ""}</Text>
        </View>
      </Card>
      <View style={{ transform: [{ translateY: 20 }] }}>
        <Field label={isNgn ? "Amount (NGN)" : "Amount to receive (USD)"} value={value} onChangeText={setValue} keyboardType="decimal-pad" />
      </View>
      {valid && <View style={{ transform: [{ translateY: 24 }] }}><Card style={{ borderWidth: 1, borderColor: colors.border, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.muted, { flex: 1, flexShrink: 1 }]}>You receive</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right", fontSize: 16 }]}>{usd(quote.creditUsd)}</Text></View>
        {quote.fee > 0 && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.muted, { flex: 1, flexShrink: 1 }]}>Fee</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right" }]}>{usd(quote.fee)}</Text></View>}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.label, { flex: 1, flexShrink: 1 }]}>You pay</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right", fontSize: 16 }]}>{selected?.symbol ?? ""}{quote.pay.toLocaleString("en-US", { maximumFractionDigits: 2 })} {selected?.code}</Text></View>
      </Card></View>}
      <ErrorText>{formError}</ErrorText>
      <View style={{ transform: [{ translateY: 60 }] }}>
        <Button title="Continue to payment" onPress={start} loading={busy} disabled={!valid || !selected} />
      </View>
      </View>
      </View>
      {status && <Text style={{ color: colors.text }}>{status}</Text>}
      {status && <Button title="Back to home" variant="outline" onPress={() => router.back()} />}
      <Modal visible={Boolean(ngnDetails)} transparent animationType="slide" statusBarTranslucent onRequestClose={() => {}}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.62)", padding: 16 }}>
          <View style={{ maxHeight: "90%", borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 18 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800", flex: 1 }}>Bank Transfer Details</Text>
                <Button title="Cancel" variant="outline" onPress={() => { setNgnDetails(null); setValue(""); setCurrency("NGN"); }} />
              </View>
              <View style={{ borderRadius: 12, borderWidth: 1, borderColor: "#FDBA74", backgroundColor: "#FFF7ED", padding: 14, gap: 5 }}>
                <Text style={{ color: "#9A3412", fontSize: 13, fontWeight: "700" }}>TRANSFER SESSION</Text>
                <Text style={{ color: "#7C2D12", fontSize: 28, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{String(Math.floor(ngnTimeLeft / 60)).padStart(2, "0")}:{String(ngnTimeLeft % 60).padStart(2, "0")}</Text>
                <Text style={{ color: "#9A3412", fontSize: 12 }}>{ngnTimeLeft > 0 ? "Complete your transfer before the displayed time expires." : "The session timer has expired. Payment checks will continue while this page remains open."}</Text>
              </View>
              <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, padding: 14, gap: 5 }}>
                <Text style={s.muted}>Amount to Pay</Text>
                <Text selectable style={{ color: colors.text, fontSize: 22, fontWeight: "800" }}>₦{Number(ngnDetails?.amount ?? quote.pay).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
              </View>
              {[
                ["Account Number", ngnDetails?.accountNumber],
                ["Bank Name", ngnDetails?.bankName],
                ["Beneficiary", ngnDetails?.beneficiary],
                ["Transfer Reference", ngnDetails?.transferReference],
              ].filter((item) => item[1] !== undefined && item[1] !== null && String(item[1]) !== "").map(([label, value]) => (
                <View key={String(label)} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, padding: 14, gap: 5 }}>
                  <Text style={s.muted}>{String(label)}</Text>
                  <Text selectable style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>{String(value)}</Text>
                </View>
              ))}
              <Text style={s.muted}>Transfer the exact amount to the account above. Your USD balance will update automatically after the payment is confirmed.</Text>
              <Button title="Share / Copy transfer details" onPress={() => Share.share({ message: [
                "BIDEX BANK — NGN BANK TRANSFER",
                "Amount: ₦" + Number(ngnDetails?.amount ?? quote.pay).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                "Account Number: " + String(ngnDetails?.accountNumber ?? ""),
                "Bank Name: " + String(ngnDetails?.bankName ?? ""),
                "Beneficiary: " + String(ngnDetails?.beneficiary ?? ""),
                ngnDetails?.transferReference ? "Transfer Reference: " + String(ngnDetails.transferReference) : "",
              ].filter(Boolean).join("\\n") })} />
              <Button title={checkingTransfer ? "Verifying Payment…" : "Check Payment Status"} loading={checkingTransfer} disabled={checkingTransfer} onPress={async () => {
                const txRef = typeof ngnDetails?.txRef === "string" ? ngnDetails.txRef : null;
                if (!txRef || paymentCheckLock.current) return;
                paymentCheckLock.current = true;
                setCheckingTransfer(true);
                try {
                  const result = await depositAction<{ ok: boolean; error?: string }>("check_payment", { txRef });
                  if (result.ok) {
                    setStatus("Payment received. Your balance has been updated.");
                    setNgnDetails(null);
                    setValue("");
                  } else {
                    setFormError(result.error ?? "Payment is not confirmed yet. Please check again shortly.");
                  }
                } catch (e) {
                  setFormError(e instanceof Error ? e.message : String(e));
                } finally {
                  paymentCheckLock.current = false;
                  setCheckingTransfer(false);
                }
              }} />
              <Text style={{ color: colors.muted, fontSize: 11, textAlign: "center" }}>Keep this screen open while BIDEX checks your transfer.</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
