import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "@/lib/theme";
import { s } from "./ui";

export type Option = { value: string; label: string; hint?: string };

/** Horizontal row of pill buttons for short lists. */
export function Chips({ options, value, onChange }: { options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityState={{ selected: on }}
            style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? colors.primary : colors.accent }}>
            <Text style={{ color: on ? "#fff" : colors.primary, fontWeight: "600" }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Tappable field that opens a searchable list, for long lists (banks, plans, services). */
export function Select({ label, options, value, onChange, placeholder = "Choose…", loading, modalTopOffset = 0, listTopOffset = 0, compact = false }: { label: string; options: Option[]; value: string; onChange: (v: string) => void; placeholder?: string; loading?: boolean; modalTopOffset?: number; listTopOffset?: number; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find((o) => o.value === value);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [q, options]);
  return (
    <View style={{ gap: compact ? 0 : 6 }}>
      {!compact ? <Text style={s.label}>{label}</Text> : null}
      <Pressable onPress={() => setOpen(true)} disabled={loading} style={[s.input, compact ? { height: 36, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12 } : null, { opacity: loading ? 0.6 : 1 }]}>
        <Text style={{ fontSize: compact ? 14 : 16, color: current ? colors.text : colors.muted }} numberOfLines={1}>
          {loading ? "Loading…" : current?.label ?? (options.length ? placeholder : "Nothing available")}
        </Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, padding: 16, paddingTop: 16 + modalTopOffset, gap: 12, backgroundColor: colors.background }}>
          <View style={s.row}>
            <Text style={s.h2}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={12}><Text style={{ color: colors.primary, fontWeight: "600" }}>Close</Text></Pressable>
          </View>
          {options.length > 8 && <TextInput placeholder="Search" value={q} onChangeText={setQ} style={s.input} placeholderTextColor={colors.muted} />}
          <FlatList
            contentContainerStyle={{ paddingTop: listTopOffset }}
            data={list}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={s.muted}>No matches.</Text>}
            renderItem={({ item }) => (
              <Pressable onPress={() => { onChange(item.value); setOpen(false); setQ(""); }}
                style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.border }}>
                <Text style={{ fontSize: 16, color: colors.text, fontWeight: item.value === value ? "700" : "400" }}>{item.label}</Text>
                {item.hint ? <Text style={s.muted}>{item.hint}</Text> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

/** Four-digit transaction PIN, matching the server's PIN rules. */
export function PinField({ value, onChange, label = "Transaction PIN", showToggle = false, initiallyVisible = false }: { value: string; onChange: (v: string) => void; label?: string; showToggle?: boolean; initiallyVisible?: boolean }) {
  const [showPin, setShowPin] = useState(initiallyVisible);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ position: "relative", justifyContent: "center" }}>
        <TextInput value={value} onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" secureTextEntry={!showPin} autoComplete="off" importantForAutofill="no" textContentType="none" maxLength={4} placeholder="••••" placeholderTextColor={colors.muted} style={[s.input, { letterSpacing: 8, textAlign: "center", paddingRight: showToggle ? 48 : undefined }]} />
        {showToggle ? (
          <Pressable onPress={() => setShowPin((v) => !v)} accessibilityRole="button" accessibilityLabel={showPin ? "Hide transaction PIN" : "Show transaction PIN"} style={{ position: "absolute", right: 10, padding: 8 }}>
            <MaterialCommunityIcons name={showPin ? "eye" : "eye-off"} size={23} color="#4B4B4B" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export const Empty = ({ children }: { children: string }) => <Text style={[s.muted, { textAlign: "center", paddingVertical: 12 }]}>{children}</Text>;