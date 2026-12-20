import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { colors } from "@/lib/theme";

export function Button({ title, onPress, disabled, loading, variant = "primary", style }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean; variant?: "primary" | "outline"; style?: ViewStyle }) {
  const outline = variant === "outline";
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, outline && s.btnOutline, (disabled || loading) && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}
    >
      {loading ? <ActivityIndicator color={outline ? colors.primary : colors.primaryText} /> : <Text style={[s.btnText, outline && { color: colors.primary }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={s.input} {...props} />
    </View>
  );
}

export const ErrorText = ({ children }: { children?: string | null }) => (children ? <Text style={{ color: colors.danger }}>{children}</Text> : null);
export const Loading = () => <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>;
export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;

export const s = StyleSheet.create({
  screen: { flexGrow: 1, backgroundColor: colors.background, padding: 20, gap: 16 },
  h1: { fontSize: 26, fontWeight: "700", color: colors.text },
  h2: { fontSize: 18, fontWeight: "600", color: colors.text },
  muted: { color: colors.muted },
  label: { fontSize: 14, fontWeight: "500", color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text, backgroundColor: "#fff" },
  btn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  btnOutline: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.primary },
  btnText: { color: colors.primaryText, fontSize: 16, fontWeight: "600" },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});