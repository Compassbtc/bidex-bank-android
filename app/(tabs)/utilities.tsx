import { useEffect, useMemo, useState } from "react";
import { Alert, AppState, Pressable, ScrollView, Text, View } from "react-native";
import { nativeAction, uuid } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { Chips, Select } from "@/components/pickers";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";
import { usd } from "@/lib/theme";
import { authorizeNativePayment, isNativePaymentEnabled } from "@/lib/native-payment";

type Country = { code: string; name: string; prefix?: string };
type PType = { id: number; name: string };
type Operator = { id: string; name: string };
type Variation = { code: string; name: string; ngn: number; usd: number; baseUsd: number; markupUsd: number; markupPercent: number; fixed: boolean };
type VariationResponse = { rate: number; items: Variation[]; country: string; productType: number; operator: string };


// Keep the subscriber number in the local format expected by the selected VTpass operator.
function normalizeVtpassPhone(value: string) {
  return value.replace(/\D/g, "");
}

function currentVariationsHasCode(items: Variation[] | undefined, code: string) {
  return Boolean(items?.some((item) => item.code === code));
}

// Same rounding as the web app (src/lib/vtpass-pricing.ts) so the server accepts expectedUsd.
function vtPrice(baseUsd: number, markupPercent: number) {
  const base = Math.round(baseUsd * 100) / 100;
  const markup = Math.round(base * markupPercent) / 100;
  return Math.round((base + markup) * 100) / 100;
}


// VTpass occasionally returns transient gateway/availability errors. Retry
// Airtime catalogue reads before presenting an unavailable state to the user.
async function utilityCatalogueRequest<T>(action: string, data: Record<string, unknown>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await nativeAction<T>(action, data);
    } catch (error) {
      lastError = error;
      const status = error && typeof error === "object" && "status" in error
        ? Number((error as { status?: unknown }).status)
        : 0;
      const message = error instanceof Error ? error.message : String(error);
      const transient = status >= 500 || status === 0 || /temporar|unavailable|network|timeout|fetch failed|try again/i.test(message);
      if (!transient || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError ?? "VTpass catalogue is unavailable."));
}

// Airtime, data and bill payments via VTpass (utility.* actions).
export default function Utilities() {
  const [activeTab, setActiveTab] = useState<"data" | "airtime">("data");
  const [country, setCountry] = useState("NG");
  const [type, setType] = useState<number | null>(null);
  const [op, setOp] = useState("");
  const [airtimeOperator, setAirtimeOperator] = useState("");
  const [variation, setVariation] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);

  const countries = useAsync(() => nativeAction<Country[]>("utility.countries"));
  const types = useAsync(() => utilityCatalogueRequest<PType[]>("utility.product-types", { country }), [country]);
  const ops = useAsync(async () => (type === null ? [] : utilityCatalogueRequest<Operator[]>("utility.operators", { country, productType: type })), [country, type]);
  const isNigeriaDataType = country === "NG" && type === 4;
  const validNigeriaDataOperatorIds = ["1", "20", "19", "18"];
  const vars = useAsync(async () => {
    if (type === null || !op || (isNigeriaDataType && !validNigeriaDataOperatorIds.includes(op))) return null;
    const result = await utilityCatalogueRequest<{ rate: number; items: Variation[] }>("utility.variations", { operator: op, productType: type, country });
    return { ...result, country, productType: type, operator: op } satisfies VariationResponse;
  }, [country, type, op]);

  // Preload Airtime providers and plans in the background as soon as product types arrive.
  const airtimeTypeId = types.data?.find((t) => /airtime|top.?up|recharge/i.test(t.name))?.id ?? null;
  const airtimeOps = useAsync(async () => (airtimeTypeId === null ? [] : utilityCatalogueRequest<Operator[]>("utility.operators", { country, productType: airtimeTypeId })), [country, airtimeTypeId]);
  const airtimeDefaultOp = airtimeOps.data?.find((o) => /mtn/i.test(o.name))?.id ?? airtimeOps.data?.[0]?.id ?? "";
  useEffect(() => { if (airtimeOperator && !airtimeOps.data?.some((o) => o.id === airtimeOperator)) setAirtimeOperator(""); }, [airtimeOps.data, airtimeOperator]);
  const airtimeSelectedOp = airtimeOperator || airtimeDefaultOp;
  const airtimeVars = useAsync(async () => {
    if (airtimeTypeId === null || !airtimeSelectedOp) return null;
    const result = await utilityCatalogueRequest<{ rate: number; items: Variation[] }>("utility.variations", { operator: airtimeSelectedOp, productType: airtimeTypeId, country });
    return { ...result, country, productType: airtimeTypeId, operator: airtimeSelectedOp } satisfies VariationResponse;
  }, [country, airtimeTypeId, airtimeSelectedOp]);

  // Refresh both catalogues while the screen is open and when the app returns
  // from the background, so Data and Airtime choices stay current.
  useEffect(() => {
    const refreshCatalogues = () => {
      void types.reload(false);
      void ops.reload(false);
      void vars.reload(false);
      void airtimeOps.reload(false);
      void airtimeVars.reload(false);
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshCatalogues();
    });
    const interval = setInterval(refreshCatalogues, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [types.reload, ops.reload, vars.reload, airtimeOps.reload, airtimeVars.reload]);

  const availableTypes = (types.data ?? []).filter((t) => !/mobile\s*pin|voucher/i.test(t.name));
  useEffect(() => {
    const pattern = activeTab === "data" ? /mobile\s*data|\bdata\b/i : /airtime|top.?up|recharge/i;
    const matching = availableTypes.find((t) => pattern.test(t.name));
    if (matching && type !== matching.id) {
      setType(matching.id);
      setOp("");
      setVariation("");
    }
  }, [activeTab, availableTypes, type]);
  const activeOps = activeTab === "airtime" ? airtimeOps : ops;
  const activeVars = activeTab === "airtime" ? airtimeVars : vars;
  // Never display the previous network's plans while the newly selected network loads.
  const activeVarsData = activeTab === "airtime"
    ? (airtimeVars.data?.country === country && airtimeVars.data?.productType === airtimeTypeId && airtimeVars.data?.operator === airtimeSelectedOp ? airtimeVars.data : null)
    : (vars.data?.country === country && vars.data?.productType === type && vars.data?.operator === op ? vars.data : null);
  useEffect(() => {
    const list = activeOps.data ?? [];
    if (!list.length) return;
    const validList = country === "NG" && activeTab === "data"
      ? list.filter((item) => validNigeriaDataOperatorIds.includes(item.id))
      : list;
    if (!validList.length) return;
    if (!validList.some((item) => item.id === op)) {
      setOp((validList.find((item) => /mtn/i.test(item.name)) ?? validList[0]).id);
      setVariation("");
    }
  }, [activeOps.data, activeTab, country, op]);

  const plans = useMemo(() => {
    const items = activeVarsData?.items ?? [];
    const flex = items.find((v) => !v.fixed);
    const fixed = items.filter((v) => v.fixed);
    if (activeTab === "airtime" && country === "NG") {
      // Present the same Nigerian airtime denominations for every network.
      // Keep the provider's real VTpass variation codes for successful fulfilment.
      const denominations = [100,  200, 300, 500, 1000, 1500];
      const commonFixed = denominations.flatMap((naira) => {
        const match = fixed.find((item) => Math.round(item.ngn) === naira);
        return match ? [{ ...match, name: String(naira) }] : [];
      });
      return flex ? [...commonFixed, { ...flex, name: "Enter an amount" }] : commonFixed;
    }
    if (!flex) return fixed;
    const flexiblePlan = { ...flex, name: "Enter an amount" };
    return activeTab === "airtime" ? [...fixed, flexiblePlan] : [flexiblePlan, ...fixed];
  }, [activeVarsData, activeTab, country]);
  useEffect(() => { if (!variation && plans.length === 1) setVariation(plans[0].code); }, [plans, variation]);

  const isNg = country === "NG";
  // Nigerian airtime is amount-based: use the provider's flexible VTpass
  // variation internally, without asking the customer to select a plan.
  const nigeriaAirtime = activeTab === "airtime" && isNg;
  const selected = nigeriaAirtime ? plans.find((v) => !v.fixed) : plans.find((v) => v.code === variation);
  const effectiveVariationCode = nigeriaAirtime ? (selected?.code ?? "") : variation;
  const flexible = nigeriaAirtime || Boolean(selected && !selected.fixed);
  const ngnRate = activeVarsData?.rate ?? 0;
  // Nigerian airtime is entered and charged in whole naira. Keep the client quote
  // identical to the integer amount sent to the server.
  const parsedAmount = Math.max(0, Number(amount) || 0);
  const input = isNg ? Math.floor(parsedAmount) : parsedAmount;
  const baseUsd = flexible ? (isNg ? (input > 0 && ngnRate > 0 ? Math.ceil((input / ngnRate) * 100) / 100 : 0) : input) : selected?.baseUsd ?? 0;
  const price = selected ? vtPrice(baseUsd, selected.markupPercent) : 0;
  const typeName = types.data?.find((t) => t.id === (activeTab === "airtime" ? airtimeTypeId : type))?.name ?? "Top up";
  const opName = activeOps.data?.find((o) => o.id === (activeTab === "airtime" ? airtimeSelectedOp : op))?.name ?? "";
  const prefix = countries.data?.find((c) => c.code === country)?.prefix;

  async function buy() {
    const purchaseType = activeTab === "airtime" ? airtimeTypeId : type;
    const purchaseOperator = activeTab === "airtime" ? airtimeSelectedOp : op;
    const currentVariations = activeVarsData?.items ?? [];
    const currentVariation = currentVariations.find((item) => item.code === effectiveVariationCode);
    if (
      purchaseType === null || !purchaseOperator || !selected ||
      activeVars.loading || !activeVarsData || !currentVariation
    ) {
      setError("Please wait for the current provider's valid amounts to load, then choose an amount again.");
      return;
    }
    if (flexible && isNg && input < 100) {
      setError("Enter an amount of at least ₦100.");
      return;
    }
    if (flexible && !isNg && input < 0.5) {
      setError("Enter an amount of at least $0.50.");
      return;
    }
    setBusy(true); setError(null);
    try {
      const requestId = uuid();
      const purchase = {
        requestId, country, productType: purchaseType, productName: typeName.slice(0, 60), operator: purchaseOperator, operatorName: opName.slice(0, 80),
        variation: currentVariation.code, phone: normalizeVtpassPhone(phone.trim()), ...(flexible ? (isNg ? { amountNgn: input } : { amountUsd: baseUsd }) : {}), expectedUsd: price,
      };
      let r: { ok: boolean; error?: string; pins?: string; authorizationId?: string };
      if (biometricEnabled && !usePin) {
        try {
          const prepared = await nativeAction<{ ok: boolean; error?: string; authorizationId?: string; requestId?: string }>("utility.purchase", { ...purchase, prepareAuthorization: true });
          if (!prepared.ok || !prepared.authorizationId || !prepared.requestId) throw new Error(prepared.error ?? "Could not prepare biometric authorization.");
          await authorizeNativePayment(prepared.authorizationId, `Utility payment · ${price.toFixed(2)}`);
          r = await nativeAction<{ ok: boolean; error?: string; pins?: string; authorizationId?: string }>("utility.purchase", { ...purchase, requestId: prepared.requestId, authorizationId: prepared.authorizationId });
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        r = await nativeAction<{ ok: boolean; error?: string; pins?: string; authorizationId?: string }>("utility.purchase", { ...purchase, pin });
      }
      if (!r.ok) throw new Error(r.error ?? "Purchase failed.");
      setAuthorizationOpen(false);
      Alert.alert("Purchase successful", r.pins ? `Your PIN: ${r.pins}` : `${typeName} for ${phone.trim()} is on its way.`);
      setPin(""); setUsePin(false); setAmount(""); setVariation("");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); activeVars.reload(); }
    finally { setBusy(false); }
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -8 }] }}>
        {(["data", "airtime"] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => {
                if (activeTab === tab) return;
                setActiveTab(tab);
                setType(null);
                setOp("");
                setAirtimeOperator("");
                setVariation("");
                setAmount("");
              }}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: active ? "#14532D" : "transparent" }}
            >
              <Text style={{ color: active ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>
                {tab === "data" ? "DATA" : "AIRTIME"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ transform: [{ translateY: -16 }], gap: 16 }}>
      <Select label="Country" loading={countries.loading} value={country} onChange={(c) => { setCountry(c); setType(null); setOp(""); setVariation(""); }}
        options={(countries.data ?? [{ code: "NG", name: "Nigeria" }]).map((c) => ({ value: c.code, label: c.name }))} />
      {(types.loading || activeOps.loading || activeVars.loading) && <Text style={s.muted}>{activeOps.loading ? "Loading networks…" : "Loading services…"}</Text>}
      <ErrorText>{types.error ?? activeOps.error ?? (!activeVars.loading ? activeVars.error : null)}</ErrorText>
      <Select label="Network / provider" loading={activeOps.loading} value={activeTab === "airtime" ? airtimeSelectedOp : op} onChange={(v) => { if (activeTab === "airtime") setAirtimeOperator(v); else setOp(v); setVariation(""); setAmount(""); setError(null); }} modalTopOffset={16} listTopOffset={48} options={(activeOps.data ?? []).map((o) => ({ value: o.id, label: o.name }))} />
      {!nigeriaAirtime && <Select label="Plan" loading={activeVars.loading} value={variation} onChange={(value) => { setVariation(value); setError(null); }} modalTopOffset={activeTab === "airtime" ? 16 : 0} listTopOffset={activeTab === "airtime" ? 16 : 0}
        options={plans.map((p) => ({ value: p.code, label: p.name, hint: p.fixed ? usd(p.usd) : undefined }))} />}
      {Boolean(types.error || activeOps.error || activeVars.error) && (
        <Button
          title={activeVars.error ? "Retry loading plans" : activeOps.error ? "Retry loading networks" : "Retry loading services"}
          onPress={() => {
            if (types.error) void types.reload();
            if (activeOps.error) void activeOps.reload();
            if (activeVars.error) void activeVars.reload();
          }}
          disabled={types.loading || activeOps.loading || activeVars.loading}
        />
      )}
      {(nigeriaAirtime || flexible) && <Field label={isNg ? "Amount (NGN)" : "Amount (USD)"} value={amount} onChangeText={(value) => { setAmount(isNg ? value.replace(/[^0-9]/g, "") : value.replace(/[^0-9.]/g, "")); setError(null); }} keyboardType="decimal-pad" />}
      <Field label={`Phone number${prefix ? ` (+${prefix})` : ""}`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      {selected && price > 0 && (
        <Card><View style={s.row}><Text style={s.muted}>You pay</Text><Text style={s.h2}>{usd(price)}</Text></View></Card>
      )}
      <ErrorText>{error}</ErrorText>
      <View style={{ transform: [{ translateY: 16 }] }}>
        <Button title="Buy now" onPress={() => {
          setError(null);
          if (flexible && isNg && input < 100) { setError("Enter an amount of at least ₦100."); return; }
          if (flexible && !isNg && input < 0.5) { setError("Enter an amount of at least $0.50."); return; }
          if (phone.trim().length < 6) { setError("Enter a valid phone number."); return; }
          setAuthorizationOpen(true);
        }} disabled={!biometricReady || activeVars.loading || !selected || !currentVariationsHasCode(activeVarsData?.items, effectiveVariationCode) || !(price > 0) || phone.trim().length < 6 || (flexible && isNg && input < 100) || (flexible && !isNg && input < 0.5)} />
      </View>
      <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={buy} onConfirmPin={buy} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setUsePin(false); setPin(""); setError(null); }} error={error} title="Authorize purchase" />
      </View>
    </ScrollView>
  );
}