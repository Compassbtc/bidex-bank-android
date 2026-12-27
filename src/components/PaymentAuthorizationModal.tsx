import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { Button, ErrorText, s } from "@/components/ui";
import { PinField } from "@/components/pickers";
import { colors } from "@/lib/theme";

type Props = {
  visible: boolean;
  biometricEnabled: boolean;
  usePin: boolean;
  busy: boolean;
  biometricPreparing?: boolean;
  pin: string;
  onPinChange: (value: string) => void;
  onBiometric: () => void | Promise<void>;
  onConfirmPin: () => void;
  onUsePin: () => void;
  onBackToBiometrics: () => void;
  onClose: () => void;
  error?: string | null;
  title?: string;
};

export default function PaymentAuthorizationModal({
  visible, biometricEnabled, usePin, busy, biometricPreparing = false, pin, onPinChange,
  onBiometric, onConfirmPin, onUsePin, onBackToBiometrics, onClose, error, title = "Authorize transaction",
}: Props) {
  const [method, setMethod] = useState<"choice" | "pin">("choice");

  useEffect(() => {
    setMethod(visible && usePin ? "pin" : "choice");
  }, [visible, usePin]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 18, padding: 20, gap: 14, borderWidth: 1, borderColor: colors.border }}>
          <Text style={[s.h2, { textAlign: "center" }]}>{method === "choice" ? title : "Authorize with Transaction PIN"}</Text>
          {method === "choice" ? (
            <>
              <Text style={[s.muted, { textAlign: "center" }]}>Choose how you want to authorize this transaction.</Text>
              {biometricPreparing && (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 2 }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[s.muted, { fontSize: 13 }]}>Preparing biometric authorization…</Text>
                </View>
              )}
              {biometricEnabled && <Button title="Authorize with Biometrics" onPress={onBiometric} disabled={busy || biometricPreparing} />}
              {!biometricEnabled && <Text style={[s.muted, { textAlign: "center" }]}>Biometrics are unavailable. You can use your Transaction PIN.</Text>}
              <Button title="Authorize with Transaction PIN" variant="outline" onPress={() => { onUsePin(); setMethod("pin"); }} disabled={busy} />
            </>
          ) : (
            <>
              <Text style={[s.muted, { textAlign: "center" }]}>Enter your 4-digit Transaction PIN to continue.</Text>
              <PinField value={pin} onChange={onPinChange} />
              <Button title="Confirm" onPress={onConfirmPin} loading={busy} disabled={busy || pin.length !== 4} />
              <Pressable onPress={() => { onBackToBiometrics(); setMethod("choice"); }} disabled={busy} style={{ padding: 8 }}>
                <Text style={{ color: colors.primary, fontWeight: "700", textAlign: "center" }}>Back to authorization options</Text>
              </Pressable>
            </>
          )}
          <ErrorText>{error}</ErrorText>
          <Pressable onPress={onClose} disabled={busy} style={{ padding: 6 }}>
            <Text style={{ color: colors.muted, textAlign: "center" }}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
