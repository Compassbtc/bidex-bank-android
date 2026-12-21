import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { assertOk, nativeAction } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, s } from "@/components/ui";
import { Chips, Empty, PinField, Select } from "@/components/pickers";
import { colors, usd } from "@/lib/theme";
import { createNativePaymentAuthorization, isNativePaymentEnabled } from "@/lib/native-payment";

type SmsOrder = { id: string; service_name: string; number: string | null; code: string | null; state: string; price_usd: number; created_at: string; ends_at?: string | null; refunded?: boolean };
type SocialLog = { id: string; name: string; description: string; platform: string; available: number; stock: number; priceKobo: number; priceNgn: number; priceUsd: number };
type SocialOrder = { id: string; kind: string; service_name: string; platform: string | null; charged_usd: number; status: string; delivery: unknown; created_at: string };

const delivery = (d: unknown) => (Array.isArray(d) ? d.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n") : d ? String(d) : "");

// Marketplace: one-time SMS verification numbers (TextVerified) and social
// media accounts (Active Store), same as the web marketplace.
export default function Marketplace() {
  const [tab, setTab] = useState("sms");
  return (
    <ScrollView contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      <Chips options={[{ value: "sms", label: "SMS numbers" }, { value: "accounts", label: "Social accounts" }, { value: "orders", label: "My orders" }]} value={tab} onChange={setTab} />
      {tab === "sms" ? <Sms /> : tab === "accounts" ? <Accounts onBought={() => setTab("orders")} /> : <Orders />}
    </ScrollView>
  );
}

function Sms() {
  const services = useAsync(async () => (await nativeAction<{ services: { name: string; label: string }[] }>("marketplace.sms.services")).services);
  const [service, setService] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);
  const price = useAsync(async () => (service ? assertOk(await nativeAction<{ price: number | null; error: string | null }>("marketplace.sms.price", { serviceName: service })).price : null), [service]);

  // The active number lives in sms_orders so it survives leaving the screen.
  const active = useAsync(async () => {
    const { data } = await supabase.from("sms_orders").select("*").eq("state", "active").eq("refunded", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const o = data as SmsOrder | null;
    if (!o || o.code) return null;
    if (o.ends_at && new Date(o.ends_at).getTime() < Date.now()) return null;
    if (Date.now() - new Date(o.created_at).getTime() > 15 * 60 * 1000) return null;
    return o;
  });
  const [code, setCode] = useState<{ code: string | null; sms?: string | null } | null>(null);

  useEffect(() => {
    const id = active.data?.id;
    if (!id) return;
    setCode(null);
    const t = setInterval(async () => {
      try {
        const r = await nativeAction<{ code: string | null; sms?: string | null; state: string; refunded?: boolean }>("marketplace.sms.poll", { orderId: id });
        if (r.code || r.sms) { setCode(r); clearInterval(t); }
        else if (r.state === "cancelled" || r.refunded) { clearInterval(t); Alert.alert("Number expired", "No code arrived. Your payment was refunded."); active.reload(); }
      } catch { /* keep polling */ }
    }, 5000);
    return () => clearInterval(t);
  }, [active.data?.id]);

  async function buy() {
    if (price.data == null) return;
    setBusy(true); setError(null);
    try {
      if (biometricEnabled && !usePin) {
        try {
          const authorizationId = await createNativePaymentAuthorization("marketplace_purchase", { kind: "sms", service_name: service, amount: price.data });
          assertOk(await nativeAction<{ error: string | null }>("marketplace.sms.create", { serviceName: service, amount: price.data, authorizationId }));
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        assertOk(await nativeAction<{ error: string | null }>("marketplace.sms.create", { serviceName: service, amount: price.data, pin }));
      }
      setPin(""); setUsePin(false); active.reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!active.data) return;
    try { assertOk(await nativeAction<{ error: string | null }>("marketplace.sms.cancel", { orderId: active.data.id })); Alert.alert("Cancelled", "Your payment was refunded."); active.reload(); }
    catch (e) { Alert.alert("Couldn't cancel", (e as Error).message); }
  }

  if (active.data) {
    return (
      <Card>
        <Text style={s.muted}>{active.data.service_name}</Text>
        <Text selectable style={{ fontSize: 26, fontWeight: "700", color: colors.text }}>{active.data.number}</Text>
        {code ? (
          <>
            <Text style={s.label}>Your code</Text>
            <Text selectable style={{ fontSize: 30, fontWeight: "800", color: colors.success }}>{code.code ?? ""}</Text>
            {code.sms ? <Text selectable style={s.muted}>{code.sms}</Text> : null}
            <Button title="Done" onPress={() => { setCode(null); active.reload(); }} />
          </>
        ) : (
          <>
            <Text style={s.muted}>Waiting for the SMS code… Use this number now in the app you're verifying. It stays active for up to 15 minutes.</Text>
            <Button title="Cancel & refund" variant="outline" onPress={cancel} />
          </>
        )}
      </Card>
    );
  }

  return (
    <>
      <Select label="Service" loading={services.loading} value={service} onChange={setService} options={(services.data ?? []).map((x) => ({ value: x.name, label: x.label }))} />
      {service ? (
        <Card><View style={s.row}><Text style={s.muted}>Price</Text><Text style={s.h2}>{price.loading ? "…" : price.data != null ? usd(price.data) : "Unavailable"}</Text></View></Card>
      ) : null}
      <ErrorText>{services.error ?? price.error ?? error}</ErrorText>
      {(!biometricEnabled || usePin) && <PinField value={pin} onChange={setPin} />}
      {biometricEnabled && !usePin && <Text style={s.muted}>Fingerprint verification will open when you buy. You can choose Use PIN instead.</Text>}
      {biometricEnabled && usePin && <Pressable onPress={() => { setUsePin(false); setPin(""); setError(null); }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Use fingerprint instead</Text></Pressable>}
      <Button title="Get number" onPress={buy} loading={busy} disabled={!biometricReady || !service || price.data == null || ((!biometricEnabled || usePin) && pin.length !== 4)} />
    </>
  );
}

function Accounts({ onBought }: { onBought: () => void }) {
  const cat = useAsync(() => nativeAction<{ logs: SocialLog[]; catalogueError: string | null }>("marketplace.social.catalogue"));
  const platforms = useMemo(() => Array.from(new Set((cat.data?.logs ?? []).map((l) => l.platform))), [cat.data]);
  const [platform, setPlatform] = useState("");
  const [picked, setPicked] = useState<SocialLog | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);
  useEffect(() => { if (!platform && platforms[0]) setPlatform(platforms[0]); }, [platforms, platform]);
  const list = (cat.data?.logs ?? []).filter((l) => l.platform === platform);

  async function buy() {
    if (!picked) return;
    setBusy(true); setError(null);
    try {
      let r: { error?: string; delivery?: unknown };
      if (biometricEnabled && !usePin) {
        try {
          const authorizationId = await createNativePaymentAuthorization("marketplace_purchase", {
            kind: "social", order_kind: "log", service_id: picked.id, service_name: picked.name,
            platform: picked.platform, target: "", quantity: 1, charged_usd: picked.priceUsd, base_ngn: picked.priceNgn,
          });
          r = assertOk(await nativeAction<{ error?: string; delivery?: unknown }>("marketplace.social.order", {
            kind: "log", serviceId: picked.id, serviceName: picked.name, platform: picked.platform, quantity: 1,
            priceUsd: picked.priceUsd, priceNgn: picked.priceNgn, priceKobo: picked.priceKobo, authorizationId,
          }));
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        r = assertOk(await nativeAction<{ error?: string; delivery?: unknown }>("marketplace.social.order", {
          kind: "log", serviceId: picked.id, serviceName: picked.name, platform: picked.platform, quantity: 1,
          priceUsd: picked.priceUsd, priceNgn: picked.priceNgn, priceKobo: picked.priceKobo, pin,
        }));
      }
      const text = delivery(r.delivery);
      Alert.alert("Account purchased", text ? `Your login details:\n\n${text}` : "Your details will appear in My orders shortly.");
      setPicked(null); setPin(""); setUsePin(false); onBought();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  if (cat.loading && !cat.data) return <Empty>Loading catalogue…</Empty>;
  return (
    <>
      <ErrorText>{cat.error ?? cat.data?.catalogueError}</ErrorText>
      {platforms.length > 0 && <Chips options={platforms.map((p) => ({ value: p, label: p }))} value={platform} onChange={(p) => { setPlatform(p); setPicked(null); }} />}
      {list.length === 0 ? <Empty>No accounts available right now.</Empty> : list.map((l) => {
        const on = picked?.id === l.id; const out = l.stock <= 0;
        return (
          <Pressable key={l.id} disabled={out} onPress={() => setPicked(l)}>
            <Card style={on ? { borderWidth: 2, borderColor: colors.primary } : out ? { opacity: 0.5 } : undefined}>
              <View style={s.row}><Text style={[s.label, { flex: 1 }]}>{l.name}</Text><Text style={s.h2}>{usd(l.priceUsd)}</Text></View>
              {l.description ? <Text style={s.muted} numberOfLines={3}>{l.description}</Text> : null}
              <Text style={s.muted}>{out ? "Out of stock" : `${l.stock} in stock`}</Text>
            </Card>
          </Pressable>
        );
      })}
      {picked && (
        <>
          {(!biometricEnabled || usePin) && <PinField value={pin} onChange={setPin} />}
          {biometricEnabled && !usePin && <Text style={s.muted}>Fingerprint verification will open when you buy. You can choose Use PIN instead.</Text>}
          {biometricEnabled && usePin && <Pressable onPress={() => { setUsePin(false); setPin(""); setError(null); }}><Text style={{ color: colors.primary, fontWeight: "700" }}>Use fingerprint instead</Text></Pressable>}
          <ErrorText>{error}</ErrorText>
          <Button title={`Buy for ${usd(picked.priceUsd)}`} onPress={buy} loading={busy} disabled={!biometricReady || ((!biometricEnabled || usePin) && pin.length !== 4)} />
        </>
      )}
    </>
  );
}

function Orders() {
  const sms = useAsync(async () => ((await supabase.from("sms_orders").select("*").order("created_at", { ascending: false }).limit(20)).data ?? []) as SmsOrder[]);
  const social = useAsync(async () => ((await supabase.from("social_orders").select("*").order("created_at", { ascending: false }).limit(20)).data ?? []) as SocialOrder[]);
  return (
    <>
      <Card>
        <Text style={s.h2}>Social accounts</Text>
        {(social.data ?? []).length === 0 ? <Empty>No account purchases yet.</Empty> : social.data!.map((o) => (
          <Pressable key={o.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}
            onPress={async () => {
              const text = delivery(o.delivery);
              if (text) return Alert.alert(o.service_name, text);
              try { const r = assertOk(await nativeAction<{ error?: string; status?: string; delivery?: unknown }>("marketplace.social.refresh", { orderId: o.id })); Alert.alert(o.service_name, delivery(r.delivery) || `Status: ${r.status}`); social.reload(); }
              catch (e) { Alert.alert("Couldn't refresh", (e as Error).message); }
            }}>
            <View style={s.row}><Text style={[s.label, { flex: 1 }]} numberOfLines={1}>{o.service_name}</Text><Text style={s.label}>{usd(o.charged_usd)}</Text></View>
            <Text style={s.muted}>{o.status} · {new Date(o.created_at).toLocaleDateString()} · tap for details</Text>
          </Pressable>
        ))}
      </Card>
      <Card>
        <Text style={s.h2}>SMS numbers</Text>
        {(sms.data ?? []).length === 0 ? <Empty>No numbers yet.</Empty> : sms.data!.map((o) => (
          <View key={o.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
            <View style={s.row}><Text style={s.label}>{o.service_name}</Text><Text style={s.label}>{usd(o.price_usd)}</Text></View>
            <Text selectable style={s.muted}>{o.number ?? "—"} · {o.code ? `Code ${o.code}` : o.refunded ? "Refunded" : o.state}</Text>
          </View>
        ))}
      </Card>
    </>
  );
}