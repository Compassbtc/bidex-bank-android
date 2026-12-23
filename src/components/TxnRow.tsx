import { useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Txn } from "@/lib/api";
import { colors, usd } from "@/lib/theme";

const safe = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function TxnRow({ t }: { t: Txn }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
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
    body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:24px}
    h1{font-size:22px;margin:0 0 6px}p{color:#666;font-size:13px;margin:0 0 22px}
    .amount{text-align:center;font-size:30px;font-weight:700;margin:24px 0}
    .row{display:flex;justify-content:space-between;gap:18px;border-bottom:1px solid #e5e7eb;padding:13px 0;font-size:13px}
    .key{color:#666}.value{text-align:right;font-weight:600;overflow-wrap:anywhere}
    footer{text-align:center;color:#777;font-size:11px;margin-top:22px}
    </style></head><body><h1>${safe(title)}</h1><p>Transaction receipt</p><div class="amount">${safe(amount)}</div>
    ${details.map(([key, value]) => `<div class="row"><span class="key">${safe(key)}</span><span class="value">${safe(value)}</span></div>`).join("")}
    <footer>Bidex App · Transaction Receipt</footer></body></html>`;

  const download = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const pdf = await Print.printToFileAsync({ html: receiptHtml() });
      const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted) return;
      const base64 = await FileSystem.readAsStringAsync(pdf.uri, { encoding: FileSystem.EncodingType.Base64 });
      const target = await FileSystem.StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        `bidex-receipt-${reference.slice(0, 8)}.pdf`,
        "application/pdf",
      );
      await FileSystem.writeAsStringAsync(target, base64, { encoding: FileSystem.EncodingType.Base64 });
      Alert.alert("Receipt downloaded", "Your PDF receipt has been saved to the selected folder.");
    } catch (error) {
      Alert.alert("Download failed", error instanceof Error ? error.message : "Unable to download receipt. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const pdf = await Print.printToFileAsync({ html: receiptHtml() });
      const available = await Sharing.isAvailableAsync();
      if (!available) throw new Error("Sharing is not available on this device.");
      await Sharing.shareAsync(pdf.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share Bidex transaction receipt",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      Alert.alert("Share failed", error instanceof Error ? error.message : "Unable to share receipt.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`View receipt for ${title}`}
        style={({ pressed }) => ({
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: colors.text, fontWeight: "500" }} numberOfLines={1}>{title}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{date} · {t.status}</Text>
        </View>
        <Text style={{ fontWeight: "600", color: credit ? colors.success : colors.text }}>{amount}</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" }}>
          <View style={{ maxHeight: "88%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <Text style={{ color: "#111111", fontSize: 19, fontWeight: "800", flex: 1 }}>Transaction receipt</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close receipt">
                <MaterialCommunityIcons name="close" size={24} color="#111111" />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ color: "#111111", fontSize: 17, fontWeight: "700", marginBottom: 5 }}>{title}</Text>
              <Text style={{ color: "#666666", fontSize: 13, marginBottom: 18 }}>Transaction details</Text>
              <Text style={{ color: credit ? "#15803D" : "#111111", fontSize: 28, fontWeight: "800", textAlign: "center", marginBottom: 18 }}>{amount}</Text>
              {details.map(([key, value]) => (
                <View key={key} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#E5E7EB" }}>
                  <Text style={{ color: "#666666", fontSize: 13 }}>{key}</Text>
                  <Text selectable style={{ color: "#111111", fontSize: 13, fontWeight: "600", flex: 1, textAlign: "right" }}>{value}</Text>
                </View>
              ))}
              <Text style={{ color: "#777777", textAlign: "center", fontSize: 11, marginTop: 18, marginBottom: 14 }}>Bidex App · Transaction Receipt</Text>
            </ScrollView>
            <Pressable
              onPress={download}
              disabled={busy}
              style={{ backgroundColor: "#14532D", borderRadius: 9, minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginTop: 10, opacity: busy ? 0.7 : 1 }}
            >
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <MaterialCommunityIcons name="download" size={19} color="#FFFFFF" />}
              <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>{busy ? "Preparing receipt…" : "Download PDF receipt"}</Text>
            </Pressable>
            <Pressable
              onPress={share}
              style={{ backgroundColor: "#FFFFFF", borderColor: "#D1D5DB", borderWidth: 1, borderRadius: 9, minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginTop: 9 }}
            >
              <MaterialCommunityIcons name="share-variant" size={19} color="#111111" />
              <Text style={{ color: "#111111", fontWeight: "700" }}>Share receipt</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
