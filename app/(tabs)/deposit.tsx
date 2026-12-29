import { useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { Alert, BackHandler, Modal, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useEffect } from "react";
import { WebView } from "react-native-webview";
import { depositAction, getDepositSetup } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, Loading, s, useAppErrorAlert } from "@/components/ui";
import { colors, usd } from "@/lib/theme";

const BIDEX_TOKEN_CONTRACT = "3DZkJb2jCSLkqXBZJvVGohzXg6CNeRq7mMfq2pADzQsZ";

// Mirrors the web deposit maths:
//  - NGN: user types Naira; USD credited = naira / rate; no fee.
//  - Other currencies: user types USD; fee added; pay = (usd + fee) * rate.
export default function Deposit() {
  const showError = useAppErrorAlert();
  const { data, error, loading } = useAsync(getDepositSetup);
  const [currency, setCurrency] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"fiat" | "crypto">("fiat");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [ngnDetails, setNgnDetails] = useState<Record<string, unknown> | null>(null);
  const [ghsDetails, setGhsDetails] = useState<Record<string, unknown> | null>(null);
  const [ghsLoading, setGhsLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutTxRef, setCheckoutTxRef] = useState<string | null>(null);
  const [ngnTimeLeft, setNgnTimeLeft] = useState(0);
  const paymentCheckLock = useRef(false);


  const currencyOrder = ["USD", "GBP", "NGN", "EUR", "GHC", "ZAR"];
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
  const isGhc = selected?.code === "GHC" || selected?.code === "GHS";

  // Load the crypto wallet as soon as Deposit mounts, in the background.
  useEffect(() => {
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
  }, []);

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
          router.replace("/(tabs)");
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
    if (!checkoutTxRef || !checkoutUrl) return;
    let active = true;
    let running = false;
    const verify = async () => {
      if (!active || running) return;
      running = true;
      try {
        const result = await depositAction<{ ok: boolean; error?: string }>("check_payment", { txRef: checkoutTxRef });
        if (active && result.ok) {
          setStatus("Payment confirmed. Your balance has been updated.");
          setCheckoutUrl(null);
          setCheckoutTxRef(null);
          setValue("");
          router.replace("/(tabs)");
        }
      } catch {
        // Keep checking in the background if the provider is temporarily unavailable.
      } finally {
        running = false;
      }
    };
    void verify();
    const timer = setInterval(() => { void verify(); }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [checkoutTxRef, checkoutUrl]);

  useEffect(() => {
    if (!walletAddress) return;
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
  }, [walletAddress]);
  const rate = Number(selected?.deposit_rate) > 0 ? Number(selected.deposit_rate) : 1;
  const n = Number(value);
  const valid = Number.isFinite(n) && n > 0;
  const quote = useMemo(() => {
    if (!valid) return { creditUsd: 0, fee: 0, pay: 0 };
    if (isNgn) return { creditUsd: +(n / rate).toFixed(2), fee: 0, pay: n };
    const fee = +((n * (data?.settings?.deposit_fee_percent ?? 0)) / 100 + (data?.settings?.deposit_fee_flat ?? 0)).toFixed(2);
    return { creditUsd: n, fee, pay: +((n + fee) * rate).toFixed(2) };
  }, [valid, isNgn, n, rate, data?.settings]);

  function cancelNgnCheckout() {
    setNgnDetails(null);
    setValue("");
    setCurrency("NGN");
  }

  useEffect(() => {
    if (!ngnDetails) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      cancelNgnCheckout();
      return true;
    });
    return () => subscription.remove();
  }, [ngnDetails]);

  async function start() {
    if (!selected) return;
    setBusy(true); setFormError(null); setStatus(null);
    try {
      const result = await depositAction<{ txRef: string }>("create_request", { amount: quote.creditUsd, currency: selected.code, pay_amount: quote.pay });
      const txRef = result.txRef;
      if (isNgn) {
        setNgnDetails(await depositAction("start_ngn_transfer", { txRef, amount: quote.pay }));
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
    <View style={{ flex:  1, backgroundColor: colors.background }}>
        <WebView
        source={{ uri: checkoutUrl }}
        style={{ flex: 1 }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(request) => {
          const url = request.url;
          // Flutterwave returns to BIDEX's website after cancellation. Keep that
          // redirect inside the native app by closing the checkout WebView.
          if (/^https?:/i.test(url) && (url.toLowerCase().includes("bidexbank.com") || url.toLowerCase().includes("bidexmobileapp.com"))) {
            setCheckoutUrl(null);
            setCheckoutTxRef(null);
            return false;
          }
          return true;
        }}
        startInLoadingState
        onError={({ nativeEvent }) => setFormError(nativeEvent.description || "Could not load the secure checkout page.")}
      />
    </View>
  );
  if (isCrypto) return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -16 }] }]} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginTop: 16, marginBottom: 18, transform: [{ translateY: -12 }] }}>
        <Pressable onPress={() => setActiveTab("fiat")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "transparent" }}>
          <Text style={{ color: "#374151", fontSize: 14, fontWeight: "700" }}>BANK DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setActiveTab("crypto")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#14532D" }}>
          <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>CRYPTO</Text>
        </Pressable>
      </View>
      <View style={{ transform: [{ translateY: -20 }] }}>
      <Card style={{ backgroundColor: "#14532D", borderRadius: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, marginHorizontal: 1, gap: 12 }}>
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
            borderColor: "#FFFFFF",
            backgroundColor: "#FFFFFF",
            paddingHorizontal: 12,
            paddingVertical: 9,
            opacity: !walletAddress ? 0.5 : pressed ? 0.8 : 1,
          })}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: "#14532D", fontFamily: "sans-serif", fontSize: 12, fontWeight: "800", letterSpacing: 0.2, textAlign: "center", includeFontPadding: false }}>Share / Copy wallet address</Text>
        </Pressable>
      </Card>
      <View style={{ transform: [{ translateY: 12 }] }}>
      <Card>
        <Text style={s.label}>How to deposit</Text>
        <Text style={s.muted}>1. Copy or share the Solana wallet address above.</Text>
        <Text style={s.muted}>2. Send $BIDEX and $USDT on the Solana network only.</Text>
        <Text style={s.muted}>3. Your deposit is added to your USD balance after confirmations.</Text>
      </Card>
      </View>
      <View style={{ transform: [{ translateY: 24 }] }}>
      <Card>
        <Text style={s.label}>$BIDEX BANK Contract Address</Text>
        <Text selectable style={{ color: colors.text, fontFamily: "monospace", fontSize: 13 }}>{BIDEX_TOKEN_CONTRACT}</Text>
        <Text style={s.muted}>Buy $BIDEX on Solana Decentralized Exchanges. Don't send crypto asset on the contract address.</Text>
      </Card>
      </View>
      <ErrorText>{walletError}</ErrorText>
      </View>
    </ScrollView>
  );
  if (data?.settings?.deposit_enabled === false) return <View style={s.screen}><Text style={s.muted}>Deposits are currently disabled.</Text></View>;
  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -16 }] }]} keyboardShouldPersistTaps="handled">
      <ErrorText>{error}</ErrorText>
      <View style={{ transform: [{ translateY: 8 }] }}>
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginTop: 16, marginBottom: 18, transform: [{ translateY: -20 }] }}>
        <Pressable onPress={() => setActiveTab("fiat")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#14532D" }}>
          <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>BANK DEPOSIT</Text>
        </Pressable>
        <Pressable onPress={() => setActiveTab("crypto")} style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "transparent" }}>
          <Text style={{ color: "#374151", fontSize: 14, fontWeight: "700" }}>CRYPTO</Text>
        </Pressable>
      </View>
      <View style={{ transform: [{ translateY: -8 }] }}>
      <Card style={{ gap: 12 }}>
        <Text style={s.label}>Select currency</Text>
        <View style={{ flexDirection: "row", flexWrap: "nowrap", gap: 6 }}>
          {currencies.map((c) => {
            const on = c.code === selected?.code;
            return <Pressable key={c.code} onPress={() => { setCurrency(c.code); setNgnDetails(null); setGhsDetails(null); setStatus(null); if (c.code === "GHC" || c.code === "GHS") { setGhsLoading(true); setFormError(null); depositAction<{ account: Record<string, unknown> }>("ghs_virtual_account", {}).then((r) => setGhsDetails(r.account)).catch((e) => setFormError(e instanceof Error ? e.message : String(e))).finally(() => setGhsLoading(false)); } }} style={{ flex: 1, minWidth: 0, alignItems: "center", paddingVertical: 10, paddingHorizontal: 2, borderRadius: 10, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.background }}><Text style={{ color: on ? "#fff" : colors.text, fontWeight: "700", fontSize: 12 }}>{c.code}</Text></Pressable>;
          })}
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 4 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Live deposit rate</Text>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>1 USD = {rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} {selected?.code ?? ""}</Text>
        </View>
      </Card>
      {isGhc ? (
        <View style={{ transform: [{ translateY: 20 }] }}>
          <Card style={{ gap: 14 }}>
            <Text style={s.label}>Your permanent GHS virtual account</Text>
            {ghsLoading ? <Text style={s.muted}>Creating or loading your Ghana virtual account…</Text> : ghsDetails ? (
              <>
                <Text style={s.muted}>Send Ghanaian cedis to this account. You can reuse these details for future deposits.</Text>
                {[
                  ["Account Number", ghsDetails.account_number],
                  ["Bank Name", ghsDetails.bank_name],
                  ["Account Name", ghsDetails.account_name],
                ].map(([label, detail]) => (
                  <View key={String(label)} style={{ borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, padding: 13, gap: 7 }}>
                    <Text style={s.muted}>{String(label)}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <Text selectable style={{ color: colors.text, fontSize: 16, fontWeight: "700", flex: 1 }}>{String(detail ?? "")}</Text>
                      {label === "Account Number" && <Pressable onPress={() => { void (async () => { try { const Clipboard = await import("expo-clipboard"); await Clipboard.setStringAsync(String(detail), { android: { isSensitive: true } }); } catch { showError("Copy unavailable", "Please copy the account number manually."); } })(); }} style={{ borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Copy</Text></Pressable>}
                    </View>
                  </View>
                ))}
                <Text style={s.muted}>Your BIDEX USD balance is credited after Flutterwave confirms the bank transfer.</Text>
              </>
            ) : <Text style={s.muted}>Your Ghana virtual account is not available yet.</Text>}
            <ErrorText>{formError}</ErrorText>
          </Card>
        </View>
      ) : (<>      <View style={{ transform: [{ translateY: 20 }] }}>
        <Field label={isNgn ? "Amount (NGN)" : "Amount to receive (USD)"} value={value} onChangeText={setValue} keyboardType="decimal-pad" />
      </View>
      <View style={{ transform: [{ translateY: 24 }] }}><Card style={{ borderWidth: 1, borderColor: colors.border, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.muted, { flex: 1, flexShrink: 1 }]}>You receive</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right", fontSize: 16 }]}>{usd(quote.creditUsd)}</Text></View>
        {quote.fee > 0 && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.muted, { flex: 1, flexShrink: 1 }]}>Fee</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right" }]}>{usd(quote.fee)}</Text></View>}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}><Text style={[s.label, { flex: 1, flexShrink: 1 }]}>You pay</Text><Text style={[s.label, { flexShrink: 0, textAlign: "right", fontSize: 16 }]}>{selected?.symbol ?? ""}{quote.pay.toLocaleString("en-US", { maximumFractionDigits: 2 })} {selected?.code}</Text></View>
      </Card></View>
      <ErrorText>{formError}</ErrorText>
      <View style={{ transform: [{ translateY: 60 }] }}>
        <Button title="Continue to payment" onPress={start} loading={busy} disabled={!valid || !selected} />
      </View></>)}
      </View>
      </View>
      <Modal visible={Boolean(ngnDetails)} transparent animationType="slide" statusBarTranslucent onRequestClose={cancelNgnCheckout}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.62)", padding: 16 }}>
          <View style={{ maxHeight: "90%", borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 18 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <Text style={{ color: colors.text, fontSize: 20, fontWeight: "800", flex: 1 }}>Bank Transfer Details</Text>
                <Pressable accessibilityRole="button" onPress={cancelNgnCheckout} style={{ borderWidth: 1, borderColor: colors.primary, backgroundColor: "#FFFFFF", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9 }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Cancel</Text></Pressable>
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
                <View key={String(label)} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, padding: 14, gap: 8 }}>
                  <Text style={s.muted}>{String(label)}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <Text selectable style={{ color: colors.text, fontSize: 16, fontWeight: "700", flex: 1 }}>{String(value)}</Text>
                    {label === "Account Number" && (
                      <Pressable accessibilityRole="button" onPress={() => { void (async () => { try { const Clipboard = await import("expo-clipboard"); await Clipboard.setStringAsync(String(value), { android: { isSensitive: true } }); } catch { showError("Update required", "Please install the latest BIDEX app to use automatic copying."); } })(); }} style={{ borderWidth: 1, borderColor: colors.primary, backgroundColor: "#FFFFFF", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 5 }}>
                        <Text style={{ color: colors.primary, fontWeight: "700" }}>Copy</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
