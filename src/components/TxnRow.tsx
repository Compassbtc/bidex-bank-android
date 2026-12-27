import { useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Txn } from "@/lib/api";
import { colors, usd } from "@/lib/theme";

const safe = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function TxnRow({ t }: { t: Txn }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareOptions, setShareOptions] = useState(false);
  const receiptScrollOffset = useRef(0);
  const receiptTouchStart = useRef<{ x: number; y: number; scrollY: number } | null>(null);
  const receiptContentRef = useRef<any>(null);
  const receiptExportContentRef = useRef<any>(null);
  const receiptScrollRef = useRef<any>(null);
  const credit = t.direction === "credit";
  const amount = `${credit ? "+" : "−"}${usd(t.amount)}`;
  const date = new Date(t.created_at).toLocaleString();
  const title = t.description || t.type || "Transaction";
  const reference = String(t.id);
  const details: [string, string][] = [
    ["Provider", "Bidex"],
    ["Amount", amount],
    ["Type", String(t.type || "—").replace(/_/g, " ")],
    ["Direction", credit ? "Credit" : "Debit"],
    ["Status", String(t.status || "—")],
    ["Date", date],
    ["Reference", reference],
  ];

  const receiptHtml = () => `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:28px}
    h1{font-size:32px;line-height:1.25;margin:0 0 12px}p{color:#666;font-size:20px;margin:0 0 28px}
    .amount{text-align:center;font-size:44px;font-weight:700;margin:32px 0}
    .row{display:flex;justify-content:space-between;gap:22px;border-bottom:1px solid #e5e7eb;padding:19px 6px;font-size:19px}
    .key{color:#666}.value{text-align:right;font-weight:600;overflow-wrap:anywhere}
    footer{text-align:center;color:#777;font-size:17px;margin-top:30px}
    </style></head><body><h1>${safe(title)}</h1><p>Transaction receipt</p><div class="amount">${safe(amount)}</div>
    ${details.map(([key, value]) => `<div class="row"><span class="key">${safe(key)}</span><span class="value">${safe(value)}</span></div>`).join("")}
    <footer>Bidex App · Transaction Receipt</footer></body></html>`;

  const createReceiptFile = async (format: "pdf" | "png") => {
    if (format === "pdf") return (await Print.printToFileAsync({ html: receiptHtml() })).uri;
    if (!receiptExportContentRef.current) throw new Error("Receipt image is not ready. Please try again.");
    const { captureRef } = await import("react-native-view-shot");
    return captureRef(receiptExportContentRef.current, { format: "png", quality: 1, result: "tmpfile" });
  };

  const share = async (format: "pdf" | "png") => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await createReceiptFile(format);
      const available = await Sharing.isAvailableAsync();
      if (!available) throw new Error("Sharing is not available on this device.");
      const isPdf = format === "pdf";
      await Sharing.shareAsync(uri, {
        mimeType: isPdf ? "application/pdf" : "image/png",
        dialogTitle: "Share Bidex transaction receipt",
        ...(isPdf ? { UTI: "com.adobe.pdf" } : { UTI: "public.png" }),
      });
      setShareOptions(false);
    } catch (error) {
      Alert.alert("Share failed", error instanceof Error ? error.message : "Unable to share receipt.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={() => { receiptScrollOffset.current = 0; setOpen(true); }}
        accessibilityRole="button"
        accessibilityLabel={`View receipt for ${title}`}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <View style={{
          width: 40,
          height: 40,
          flexShrink: 0,
          borderRadius: 9,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: credit ? "#DCFCE7" : colors.primary,
        }}>
          <Text style={{ color: credit ? "#14532D" : "#FFFFFF", fontSize: 18, fontWeight: "800" }}>
            {credit ? "+" : "−"}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }} numberOfLines={1}>{title}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
            {String(t.status).toLowerCase() === "pending" ? "Pending · " : ""}
            {String(t.status).toLowerCase() === "cancelled" ? "Cancelled · " : ""}
            {date}
          </Text>
        </View>
        <Text style={{ color: credit ? colors.success : colors.text, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{amount}</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" }}>
          <View style={{ maxHeight: "88%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 18, paddingBottom: Math.max(insets.bottom, 16) + 36 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16, paddingTop: 4 }}>
              <View style={{ flex: 1, minHeight: 32, justifyContent: "center" }}>
                <Text style={{ color: "#111111", fontSize: 19, fontWeight: "800" }}>Transaction receipt</Text>
              </View>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close receipt"
                hitSlop={8}
                style={{ minHeight: 38, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: "#FFFFFF" }}
              >
                <Text style={{ color: colors.primary, fontSize: 19, lineHeight: 22, fontWeight: "800" }}>×</Text>
                <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>Close</Text>
              </Pressable>
            </View>
            <View ref={receiptExportContentRef} collapsable={false} pointerEvents="none" style={{ position: "absolute", left: -10000, top: 0, width: "100%", backgroundColor: "#FFFFFF", paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40, borderRadius: 0, overflow: "hidden" }}>
              <Text style={{ color: "#111111", fontSize: 21, lineHeight: 27, fontWeight: "700", marginBottom: 8 }}>{title}</Text>
              <Text style={{ color: "#666666", fontSize: 15, marginBottom: 23 }}>Transaction details</Text>
              <Text style={{ color: credit ? "#15803D" : "#111111", fontSize: 36, lineHeight: 43, fontWeight: "800", textAlign: "center", marginBottom: 22 }}>{amount}</Text>
              {details.map(([key, value]) => (
                <View key={key} style={{ width: "100%", flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#E5E7EB" }}>
                  <Text style={{ color: "#666666", fontSize: 15, flexBasis: "30%", flexShrink: 0 }}>{key}</Text>
                  <Text selectable style={{ color: "#111111", fontSize: 15, lineHeight: 23, fontWeight: "600", flex: 1, flexShrink: 1, minWidth: 0, textAlign: "right" }}>{value}</Text>
                </View>
              ))}
              <Text style={{ color: "#777777", textAlign: "center", fontSize: 13, marginTop: 24, marginBottom: 18 }}>Bidex App · Transaction Receipt</Text>
            </View>
            <ScrollView
              ref={receiptScrollRef}
              onScroll={(event) => { receiptScrollOffset.current = event.nativeEvent.contentOffset.y; }}
              onTouchStart={(event) => {
                const { pageX, pageY } = event.nativeEvent;
                receiptTouchStart.current = { x: pageX, y: pageY, scrollY: receiptScrollOffset.current };
              }}
              onTouchEnd={(event) => {
                const start = receiptTouchStart.current;
                receiptTouchStart.current = null;
                if (!start || start.scrollY > 2 || receiptScrollOffset.current > 2) return;
                const dx = event.nativeEvent.pageX - start.x;
                const dy = event.nativeEvent.pageY - start.y;
                if (dy > 70 && dy > Math.abs(dx) * 1.25) {
                  receiptScrollOffset.current = 0;
                  setOpen(false);
                }
              }}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 4 }}
            >
              <View ref={receiptContentRef} collapsable={false} style={{ backgroundColor: "#FFFFFF", paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40, width: "100%", alignSelf: "stretch", overflow: "visible" }}>
              <Text style={{ color: "#111111", fontSize: 19, lineHeight: 25, fontWeight: "700", marginBottom: 7 }}>{title}</Text>
              <Text style={{ color: "#666666", fontSize: 14, marginBottom: 20 }}>Transaction details</Text>
              <Text style={{ color: credit ? "#15803D" : "#111111", fontSize: 32, lineHeight: 39, fontWeight: "800", textAlign: "center", marginBottom: 18 }}>{amount}</Text>
              {details.map(([key, value]) => (
                <View key={key} style={{ width: "100%", flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#E5E7EB" }}>
                  <Text style={{ color: "#666666", fontSize: 14, flexBasis: "30%", flexShrink: 0 }}>{key}</Text>
                  <Text selectable style={{ color: "#111111", fontSize: 14, lineHeight: 20, fontWeight: "600", flex: 1, flexShrink: 1, minWidth: 0, textAlign: "right" }}>{value}</Text>
                </View>
              ))}
              <Text style={{ color: "#777777", textAlign: "center", fontSize: 13, marginTop: 24, marginBottom: 18 }}>Bidex App · Transaction Receipt</Text>
              </View>
            </ScrollView>
            <Pressable
              onPress={() => { setShareOptions((value) => !value); }}
              disabled={busy}
              style={{ backgroundColor: colors.primary, borderColor: colors.primary, borderWidth: 1, borderRadius: 9, minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginTop: 9, opacity: busy ? 0.7 : 1 }}
            >
              <MaterialCommunityIcons name="share-variant" size={19} color="#FFFFFF" />
              <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Share receipt</Text>
            </Pressable>
            {shareOptions && (
              <View style={{ flexDirection: "row", gap: 9, marginTop: 8 }}>
                <Pressable onPress={() => share("pdf")} disabled={busy} style={{ flex: 1, backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, minHeight: 42, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>PDF</Text>
                </Pressable>
                <Pressable onPress={() => share("png")} disabled={busy} style={{ flex: 1, backgroundColor: colors.primary, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, minHeight: 42, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Image (PNG)</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
