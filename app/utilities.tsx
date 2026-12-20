import { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { nativeAction, uuid } from "@/lib/api";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, Field, s } from "@/components/ui";
import { Chips, PinField, Select } from "@/components/pickers";
import { usd } from "@/lib/theme";

type Country = { code: string; name: string; prefix?: string };
type PType = { id: number; name: string };
type Operator = { id: string; name: string };
type Variation = { code: string; name: string; ngn: number; usd: number; baseUsd: number; markupUsd: number; markupPercent: number; fixed: boolean };

// Same rounding as the web app (src/lib/vtpass-pricing.ts) so the server accepts expectedUsd.
function vtPrice(baseUsd: number, markupPercent: number) {
  const base = Math.round(baseUsd * 100) / 100;
  const markup = Math.round(base * markupPercent) / 100;
  return Math.round((base + markup) * 100) / 100;
}

// Airtime, data and bill payments via VTpass (utility.* actions).
export default function Utilities() {
  const [country, setCountry] = useState("NG");
  const [type, setType] = useState<number | null>(null);
  const [op, setOp] = useState("");
  const [variation, setVariation] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countries = useAsync(() => nativeAction<Country[]>("utility.countries"));
  const types = useAsync(() => nativeAction<PType[]>("utility.product-types", { country }), [country]);
  const ops = useAsync(async () => (type === null ? [] : nativeAction<Operator[]>("utility.operators", { country, productType: type })), [country, type]);
  const vars = useAsync(async () => (type === null || !op ? null : nativeAction<{ rate: number; items: Variation[] }>("utility.variations", { operator: op, productType: type, country })), [country, type, op]);

  const availableTypes = (types.data ?? []).filter((t) => !/mobile\s*pin|voucher/i.test(t.name));
  useEffect(() => { if (type === null && availableTypes.length) setType(availableTypes[0].id); }, [availableTypes, type]);
  useEffect(() => { if (!op && ops.data?.length) setOp((ops.data.find((o) => /mtn/i.test(o.name)) ?? ops.data[0]).id); }, [ops.data, op]);

  const plans = useMemo(() => {
    const items = vars.data?.items ?? [];
    const flex = items.find((v) => !v.fixed);
    const fixed = items.filter((v) => v.fixed);
    return flex ? [{ ...flex, name: "Enter an amount" }, ...fixed] : fixed;
  }, [vars.data]);
  useEffect(() => { if (!variation && plans.length === 1) setVariation(plans[0].code); }, [plans, variation]);

  const selected = plans.find((v) => v.code === variation);
  const flexible = Boolean(selected && !selected.fixed);
  const isNg = country === "NG";
  const ngnRate = vars.data?.rate ?? 0;
  const input = Math.max(0, Number(amount) || 0);
  const baseUsd = flexible ? (isNg ? (input > 0 && ngnRate > 0 ? Math.round((input / ngnRate) * 100) / 100 : 0) : input) : selected?.baseUsd ?? 0;
  const price = selected ? vtPrice(baseUsd, selected.markupPercent) : 0;
  const typeName = types.data?.find((t) => t.id === type)?.name ?? "Top up";
  const opName = ops.data?.find((o) => o.id === op)?.name ?? "";
  const prefix = countries.data?.find((c) => c.code === country)?.prefix;

  async function buy() {
    if (type === null || !selected) return;
    setBusy(true); setError(null);
    try {
      const r = await nativeAction<{ ok: boolean; error?: string; pins?: string }>("utility.purchase", {
        pin, requestId: uuid(), country, productType: type, productName: typeName.slice(0, 60), operator: op, operatorName: opName.slice(0, 80),
        variation, phone: phone.trim(), ...(flexible ? { amountUsd: baseUsd } : {}), expectedUsd: price,
      });
      if (!r.ok) throw new Error(r.error ?? "Purchase failed.");
      Alert.alert("Purchase successful", r.pins ? `Your PIN: ${r.pins}` : `${typeName} for ${phone.trim()} is on its way.`);
      setPin(""); setAmount(""); setVariation("");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); vars.reload(); }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Select label="Country" loading={countries.loading} value={country} onChange={(c) => { setCountry(c); setType(null); setOp(""); setVariation(""); }}
        options={(countries.data ?? [{ code: "NG", name: "Nigeria" }]).map((c) => ({ value: c.code, label: c.name }))} />
      <Text style={s.label}>Service</Text>
      {types.loading ? <Text style={s.muted}>Loading services…</Text> : <Chips options={availableTypes.map((t) => ({ value: String(t.id), label: t.name }))} value={String(type)} onChange={(v) => { setType(Number(v)); setOp(""); setVariation(""); }} />}
      <ErrorText>{types.error ?? ops.error ?? vars.error}</ErrorText>
      <Select label="Network / provider" loading={ops.loading} value={op} onChange={(v) => { setOp(v); setVariation(""); }} options={(ops.data ?? []).map((o) => ({ value: o.id, label: o.name }))} />
      <Select label="Plan" loading={vars.loading} value={variation} onChange={setVariation}
        options={plans.map((p) => ({ value: p.code, label: p.name, hint: p.fixed ? usd(p.usd) : undefined }))} />
      {flexible && <Field label={isNg ? "Amount (NGN)" : "Amount (USD)"} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />}
      <Field label={`Phone number${prefix ? ` (+${prefix})` : ""}`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      {selected && price > 0 && (
        <Card><View style={s.row}><Text style={s.muted}>You pay</Text><Text style={s.h2}>{usd(price)}</Text></View></Card>
      )}
      <PinField value={pin} onChange={setPin} />
      <ErrorText>{error}</ErrorText>
      <Button title="Buy now" onPress={buy} loading={busy} disabled={!selected || !(price > 0) || phone.trim().length < 6 || pin.length !== 4} />
    </ScrollView>
  );
}