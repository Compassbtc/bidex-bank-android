import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { assertOk, nativeAction } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, ErrorText, s } from "@/components/ui";
import { Empty, Select } from "@/components/pickers";
import PaymentAuthorizationModal from "@/components/PaymentAuthorizationModal";
import { colors, usd } from "@/lib/theme";
import { completeNativePaymentAuthorization, prepareNativePaymentAuthorization, isNativePaymentEnabled, type PreparedNativePaymentAuthorization } from "@/lib/native-payment";

type SmsOrder = { id: string; service_name: string; number: string | null; code: string | null; state: string; price_usd: number; created_at: string; ends_at?: string | null; refunded?: boolean };
type SmsService = { name: string; label: string };
type SocialLog = { id: string; name: string; description: string; platform: string; available: number; stock: number; priceKobo: number; priceNgn: number; priceUsd: number };
type SocialOrder = { id: string; kind: string; service_name: string; platform: string | null; charged_usd: number; status: string; delivery: unknown; created_at: string };

const deliveryText = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap((item) => typeof item === "string" ? [item] : item && typeof item === "object" ? [Object.entries(item as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v ?? "")}`).join("\n")] : []);
  if (value && typeof value === "object") return [Object.entries(value as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v ?? "")}`).join("\n")];
  if (typeof value !== "string" || !value.trim()) return [];
  return value.trim().split(/\r?\n\s*\r?\n/).map((x) => x.trim()).filter(Boolean);
};

function credentialFields(batch: string): { label: string; value: string }[] {
  const aliases: Record<string, string> = {
    username: "Username", user: "Username", login: "Username", account: "Username", userid: "Username", handle: "Username",
    password: "Password", pass: "Password", pwd: "Password", loginpassword: "Password",
    authenticator: "Authenticator", authenticatorcode: "Authenticator", authenticationkey: "Authenticator",
    twofa: "Authenticator", twofactor: "Authenticator", secretkey: "Authenticator", otpsecret: "Authenticator",
    email: "Mail", mail: "Mail", emailaddress: "Mail", mailaddress: "Mail",
    mailpass: "Mail Pass", mailpassword: "Mail Pass", emailpass: "Mail Pass", emailpassword: "Mail Pass", mailboxpassword: "Mail Pass",
  };
  const parsed = batch.split(/\r?\n/).map((line) => {
    const m = line.trim().match(/^([^:=]+)\s*[:=]\s*(.+)$/);
    if (!m) return null;
    const key = m[1].toLowerCase().replace(/[^a-z0-9]/g, "");
    return aliases[key] ? { label: aliases[key], value: m[2].trim() } : null;
  }).filter((x): x is { label: string; value: string } => Boolean(x));
  if (parsed.length >= 2) return parsed;
  const separator = batch.includes("|") ? "|" : batch.includes("\t") ? "\t" : batch.includes(",") ? "," : "";
  if (separator) {
    const parts = batch.split(separator).map((x) => x.trim());
    const labels = ["Username", "Password", "Authenticator", "Mail", "Mail Pass"];
    return parts.map((value, i) => ({ label: labels[i] ?? `Detail ${i + 1}`, value })).filter((x) => x.value);
  }
  return [{ label: "Account details", value: batch }];
}

const formatPhone = (value: string | null) => {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  return value.startsWith("+") ? value : `+${value}`;
};

export default function Marketplace() {
  const [tab, setTab] = useState("media");
  return (
    <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -12 }] }]} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", borderRadius: 12, padding: 4, backgroundColor: "#E5E7EB", marginBottom: 16, transform: [{ translateY: -4 }] }}>
        <Pressable onPress={() => setTab("media")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: tab === "media" ? "#14532D" : "transparent", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: tab === "media" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>MEDIA STORE</Text>
        </Pressable>
        <Pressable onPress={() => setTab("numbers")} style={{ flex: 1, minHeight: 40, borderRadius: 9, backgroundColor: tab === "numbers" ? "#14532D" : "transparent", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: tab === "numbers" ? "#FFFFFF" : "#374151", fontSize: 14, fontWeight: "700" }}>VIRTUAL NUMBER</Text>
        </Pressable>
      </View>
      <View style={{ transform: [{ translateY: -16 }] }}>
        <View style={{ display: tab === "media" ? "flex" : "none" }}>
          <MediaStore />
        </View>
        <View style={{ display: tab === "numbers" ? "flex" : "none" }}>
          <VirtualNumbers />
        </View>
      </View>
    </ScrollView>
  );
}

function MediaStore() {
  const catalogue = useAsync(() => nativeAction<{ logs: SocialLog[]; boost?: unknown[]; catalogueError: string | null }>("marketplace.social.catalogue"));
  const orders = useAsync(async () => ((await supabase.from("social_orders").select("*").order("created_at", { ascending: false }).limit(20)).data ?? []) as SocialOrder[]);
  const [pickedId, setPickedId] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [biometricPreparing, setBiometricPreparing] = useState(false);
  const [preparedAuthorization, setPreparedAuthorization] = useState<PreparedNativePaymentAuthorization | null>(null);
  const [openOrders, setOpenOrders] = useState<Record<string, boolean>>({});
  const logs = catalogue.data?.logs ?? [];
  const selected = logs.find((x) => x.id === pickedId);
  const options = useMemo(() => logs.map((x) => ({ value: x.id, label: `${x.name} (${usd(x.priceUsd)})`, hint: x.description || `${x.stock} in stock` })), [logs]);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);
  useEffect(() => {
    if (!pickedId && logs.length) {
      const instagram = logs.find((x) => x.name.toLowerCase().includes("instagram"));
      setPickedId((instagram ?? logs[0]).id);
    }
  }, [logs, pickedId]);

  async function openPurchaseAuthorization() {
    if (!selected) return;
    setError(null); setUsePin(false); setPreparedAuthorization(null);
    setAuthorizationOpen(true);
    setBiometricPreparing(biometricEnabled);
    if (!biometricEnabled) return;
    try {
      const prepared = await prepareNativePaymentAuthorization("marketplace_purchase", {
        kind: "social", order_kind: "log", service_id: selected.id, service_name: selected.name,
        platform: selected.platform, target: "", quantity: 1, charged_usd: selected.priceUsd, base_ngn: selected.priceNgn,
      });
      setPreparedAuthorization(prepared);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBiometricPreparing(false); }
  }

  async function buy() {
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      let result: { error?: string; delivery?: unknown };
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          result = assertOk(await nativeAction<{ error?: string; delivery?: unknown }>("marketplace.social.order", {
            kind: "log", serviceId: selected.id, serviceName: selected.name, platform: selected.platform,
            quantity: 1, priceUsd: selected.priceUsd, priceNgn: selected.priceNgn, priceKobo: selected.priceKobo, authorizationId,
          }));
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        result = assertOk(await nativeAction<{ error?: string; delivery?: unknown }>("marketplace.social.order", {
          kind: "log", serviceId: selected.id, serviceName: selected.name, platform: selected.platform,
          quantity: 1, priceUsd: selected.priceUsd, priceNgn: selected.priceNgn, priceKobo: selected.priceKobo, pin,
        }));
      }
      if (result.error) throw new Error(result.error);
      const credentials = deliveryText(result.delivery).join("\n\n");
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      Alert.alert("Account purchased", credentials ? `Your login details:\n\n${credentials}` : "Your details will appear in Your Social Orders.");
      setPin(""); setUsePin(false); setPickedId(""); orders.reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function refreshOrder(order: SocialOrder) {
    try {
      const result = assertOk(await nativeAction<{ error?: string; status?: string; delivery?: unknown }>("marketplace.social.refresh", { orderId: order.id }));
      const credentials = deliveryText(result.delivery).join("\n\n");
      Alert.alert(order.service_name, credentials || `Status: ${result.status ?? order.status}`);
      orders.reload();
    } catch (e) { Alert.alert("Couldn't refresh order", e instanceof Error ? e.message : String(e)); }
  }

  return (
    <>
      <Card>
        <Select label="Select Account Package" options={options} value={pickedId} onChange={(v) => { setPickedId(v); setPin(""); setUsePin(false); }} placeholder="Search accounts (Twitter, Facebook, Instagram…)" loading={catalogue.loading} />
        <View style={{ backgroundColor: colors.accent, borderRadius: 12, padding: 12, minHeight: 88, gap: 5 }}>
          {selected ? <>
            <Text style={s.label}>{selected.name}</Text>
            <Text style={s.muted}>{selected.description || "Verified social media account."}</Text>
            <Text style={s.muted}>In stock: {selected.stock}</Text>
          </> : <Text style={s.muted}>Select an account package to view details.</Text>}
        </View>
        <View style={s.row}><Text style={s.muted}>Price USD</Text><Text style={s.h2}>{selected ? usd(selected.priceUsd) : "—"}</Text></View>
        <ErrorText>{catalogue.error ?? catalogue.data?.catalogueError ?? error}</ErrorText>
        <Button title={selected ? `Confirm Purchase · ${usd(selected.priceUsd)}` : "Confirm Purchase"} onPress={openPurchaseAuthorization} loading={busy} disabled={busy || !selected || selected.stock <= 0 || !biometricReady} />
        <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} biometricPreparing={biometricPreparing} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={buy} onConfirmPin={buy} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setPreparedAuthorization(null); setUsePin(false); setPin(""); setError(null); }} error={error} title="Authorize purchase" />
      </Card>
      <View style={{ transform: [{ translateY: 8 }] }}>
      <Card>
        <View style={s.row}><Text style={s.h2}>Your Social Orders</Text><Pressable onPress={() => void orders.reload()}><Text style={{ color: colors.primary }}>Refresh</Text></Pressable></View>
        {(orders.data ?? []).length === 0 ? <Empty>No social orders placed yet.</Empty> : (orders.data ?? []).map((order) => {
          const batches = deliveryText(order.delivery);
          const opened = Boolean(openOrders[order.id]);
          return (
            <View key={order.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border, gap: 8 }}>
              <View style={s.row}>
                <View style={{ flex: 1, gap: 3 }}><Text style={s.label}>{order.service_name}</Text><Text style={s.muted}>Account Purchase · {new Date(order.created_at).toLocaleDateString()}</Text></View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ alignItems: "flex-end", gap: 3 }}><Text style={s.label}>{usd(order.charged_usd)}</Text><Text style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}>{order.status.toUpperCase()}</Text></View>
                  {batches.length > 0 && <Pressable onPress={() => setOpenOrders((v) => ({ ...v, [order.id]: !v[order.id] }))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, height: 32, borderRadius: 6, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>{opened ? "Close" : "Open"}</Text>
                    <Text style={{ color: colors.primary, fontSize: 13 }}>{opened ? "⌃" : "⌄"}</Text>
                  </Pressable>}
                </View>
              </View>
              
              {opened && batches.map((batch, i) => (
                <View key={i} style={{ backgroundColor: colors.accent, borderRadius: 10, padding: 10, gap: 8 }}>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>Account Batch {i + 1}</Text>
                  {credentialFields(batch).map((field, j) => (
                    <View key={j} style={{ gap: 3 }}>
                      <Text style={[s.muted, { fontSize: 11, textTransform: "uppercase" }]}>{field.label}</Text>
                      <Text selectable style={{ color: colors.text, fontFamily: "monospace" }}>{field.value}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          );
        })}
      </Card>
      </View>
    </>
  );
}

function VirtualNumbers() {
  const services = useAsync(async () => (await nativeAction<{ services: SmsService[] }>("marketplace.sms.services")).services ?? []);
  const [service, setService] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [usePin, setUsePin] = useState(false);
  const [authorizationOpen, setAuthorizationOpen] = useState(false);
  const [biometricPreparing, setBiometricPreparing] = useState(false);
  const [preparedAuthorization, setPreparedAuthorization] = useState<PreparedNativePaymentAuthorization | null>(null);
  const [code, setCode] = useState<{ code: string | null; sms?: string | null } | null>(null);
  const price = useAsync(async () => service ? assertOk(await nativeAction<{ price: number | null; error: string | null }>("marketplace.sms.price", { serviceName: service })).price : null, [service]);
  const active = useAsync(async () => {
    const { data, error: queryError } = await supabase.from("sms_orders").select("*").eq("state", "active").eq("refunded", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (queryError) throw queryError;
    const order = data as SmsOrder | null;
    if (!order || order.code) return null;
    if (order.ends_at && new Date(order.ends_at).getTime() < Date.now()) return null;
    if (Date.now() - new Date(order.created_at).getTime() > 15 * 60 * 1000) return null;
    return order;
  });
  const history = useAsync(async () => ((await supabase.from("sms_orders").select("*").order("created_at", { ascending: false }).limit(20)).data ?? []) as SmsOrder[]);

  useEffect(() => { isNativePaymentEnabled().then(setBiometricEnabled).catch(() => setBiometricEnabled(false)).finally(() => setBiometricReady(true)); }, []);
  useEffect(() => {
    if (service || !services.data?.length) return;
    const whatsapp = services.data.find((x) => x.name.toLowerCase() === "whatsapp") ?? services.data.find((x) => x.name.toLowerCase().includes("whatsapp"));
    setService((whatsapp ?? services.data[0]).name);
  }, [services.data, service]);
  useEffect(() => {
    const orderId = active.data?.id;
    if (!orderId || code) return;
    const timer = setInterval(async () => {
      try {
        const result = await nativeAction<{ code: string | null; sms?: string | null; state: string; refunded?: boolean }>("marketplace.sms.poll", { orderId });
        if (result.code || result.sms) { setCode(result); active.reload(); history.reload(); }
        else if (result.state === "cancelled" || result.refunded) { active.reload(); history.reload(); Alert.alert("Number expired", "No code arrived. Your payment was refunded."); }
      } catch { /* Poll quietly; manual refresh remains available. */ }
    }, 3000);
    return () => clearInterval(timer);
  }, [active.data?.id, code]);

  async function openNumberAuthorization() {
    if (!service || price.data == null) return;
    setError(null); setUsePin(false); setPreparedAuthorization(null);
    setAuthorizationOpen(true);
    setBiometricPreparing(biometricEnabled);
    if (!biometricEnabled) return;
    try {
      const prepared = await prepareNativePaymentAuthorization("marketplace_purchase", { kind: "sms", service_name: service, amount: price.data });
      setPreparedAuthorization(prepared);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBiometricPreparing(false); }
  }

  async function buy() {
    if (!service || price.data == null) return;
    setBusy(true); setError(null);
    try {
      if (biometricEnabled && !usePin) {
        try {
          if (!preparedAuthorization) throw new Error("Biometric authorization is still preparing. Please try again.");
          const authorizationId = await completeNativePaymentAuthorization(preparedAuthorization);
          assertOk(await nativeAction<{ error?: string | null }>("marketplace.sms.create", { serviceName: service, amount: price.data, authorizationId }));
        } catch (e) {
          if (e instanceof Error && e.message === "USE_PIN_INSTEAD") { setUsePin(true); setError("Enter your transaction PIN to continue."); return; }
          throw e;
        }
      } else {
        assertOk(await nativeAction<{ error?: string | null }>("marketplace.sms.create", { serviceName: service, amount: price.data, pin }));
      }
      setAuthorizationOpen(false);
      setPreparedAuthorization(null);
      setPin(""); setUsePin(false); setCode(null); active.reload(); history.reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function checkStatus() {
    if (!active.data) return;
    setBusy(true);
    try {
      const result = await nativeAction<{ code: string | null; sms?: string | null; state: string; refunded?: boolean }>("marketplace.sms.poll", { orderId: active.data.id });
      if (result.code || result.sms) setCode(result);
      active.reload(); history.reload();
      if (!result.code && !result.sms && result.state !== "cancelled") Alert.alert("Still waiting", "No verification code has arrived yet.");
    } catch (e) { Alert.alert("Couldn't check status", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function cancel() {
    if (!active.data) return;
    setBusy(true);
    try {
      assertOk(await nativeAction<{ error?: string | null }>("marketplace.sms.cancel", { orderId: active.data.id }));
      setCode(null); active.reload(); history.reload();
      Alert.alert("Cancelled", "The number was cancelled and the payment refunded.");
    } catch (e) { Alert.alert("Couldn't cancel", e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <Card>
        <Text style={s.h2}>Temporary SMS Numbers</Text>
        <Text style={s.muted}>Rent numbers for one-time SMS verification from services like WhatsApp, Telegram, OpenAI, and Google.</Text>
        <Select label="Select Service" options={(services.data ?? []).map((x) => ({ value: x.name, label: x.label || x.name }))} value={service} onChange={(v) => { setService(v); setPin(""); setUsePin(false); }} placeholder="Search service…" loading={services.loading} />
        <View style={s.row}><Text style={s.muted}>Price</Text><Text style={s.h2}>{price.loading ? "…" : price.data != null ? usd(price.data) : "—"}</Text></View>
        <ErrorText>{services.error ?? price.error ?? error}</ErrorText>
        <Button title="Buy Number" onPress={openNumberAuthorization} loading={busy} disabled={busy || !biometricReady || !service || price.data == null} />
        <PaymentAuthorizationModal visible={authorizationOpen} biometricEnabled={biometricEnabled} biometricPreparing={biometricPreparing} usePin={usePin} busy={busy} pin={pin} onPinChange={setPin} onBiometric={buy} onConfirmPin={buy} onUsePin={() => setUsePin(true)} onBackToBiometrics={() => { setUsePin(false); setPin(""); setError(null); }} onClose={() => { setAuthorizationOpen(false); setPreparedAuthorization(null); setUsePin(false); setPin(""); setError(null); }} error={error} title="Authorize number purchase" />
        <View style={{ paddingTop: 8, gap: 4 }}>
          <Text style={s.label}>Receive SMS & OTP from 1,900+ services</Text>
          <Text style={s.muted}>Use a BIDEX verification number instead of sharing your personal phone number.</Text>
        </View>
      </Card>
      {active.data && (
        <Card>
          <View style={s.row}><Text style={s.label}>Active Number: {active.data.service_name}</Text><Text style={{ color: colors.primary, fontWeight: "700" }}>WAITING FOR CODE</Text></View>
          <Text selectable style={{ fontSize: 24, fontWeight: "700", color: colors.text }}>{formatPhone(active.data.number) || "Allocating number…"}</Text>
          {code ? <>
            <Text style={s.label}>Your verification code</Text>
            <Text selectable style={{ color: colors.success, fontSize: 30, fontWeight: "800" }}>{code.code ?? "SMS received"}</Text>
            {code.sms ? <Text selectable style={s.muted}>{code.sms}</Text> : null}
            <Button title="Done" onPress={() => { setCode(null); active.reload(); history.reload(); }} />
          </> : <>
            <Text style={s.muted}>Waiting for the SMS code. The number stays active for up to 15 minutes.</Text>
            <View style={s.row}>
              <Button title="Check Status" variant="outline" onPress={checkStatus} loading={busy} style={{ flex: 1 }} />
              <Button title="Cancel & Refund" variant="outline" onPress={cancel} loading={busy} style={{ flex: 1 }} />
            </View>
          </>}
        </Card>
      )}
      <View style={{ transform: [{ translateY: 8 }] }}>
      <Card>
        <View style={s.row}><Text style={s.h2}>Your Number History</Text><Pressable onPress={() => void history.reload()}><Text style={{ color: colors.primary }}>Refresh</Text></Pressable></View>
        {(history.data ?? []).length === 0 ? <Empty>No SMS numbers ordered yet.</Empty> : (history.data ?? []).map((order) => (
          <View key={order.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border, gap: 4 }}>
            <View style={s.row}><View style={{ flex: 1 }}><Text style={s.label}>{order.service_name}</Text><Text selectable style={s.muted}>{formatPhone(order.number) || "No number"}</Text></View><View style={{ alignItems: "flex-end" }}><Text style={s.label}>{usd(order.price_usd)}</Text><Text style={{ color: order.refunded ? colors.danger : order.state === "completed" ? colors.success : colors.primary, fontSize: 11, fontWeight: "700" }}>{order.refunded ? "REFUNDED" : order.state.toUpperCase()}</Text></View></View>
            {order.code ? <Text selectable style={{ color: colors.success, fontWeight: "700" }}>Code: {order.code}</Text> : null}
          </View>
        ))}
      </Card>
      </View>
    </>
  );
}
