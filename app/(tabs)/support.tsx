import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { router } from "expo-router";
import { s } from "@/components/ui";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";

const LINKS = [
  { label: "Website", handle: "bidexmobileapp.com", href: "https://bidexmobileapp.com", icon: "◎" },
  { label: "Telegram", handle: "t.me/bidexmobileapp", href: "https://t.me/bidexmobileapp", icon: "➤" },
  { label: "X (Twitter)", handle: "@bidexmobileapp", href: "https://x.com/bidexmobileapp", icon: "𝕏" },
  { label: "Customer service", handle: "Chat with us on WhatsApp", href: "https://wa.me/6282144261382", icon: "◉" },
  { label: "Email", handle: "support@bidexbank.com", href: "mailto:support@bidexbank.com", icon: "✉" },
  { label: "Instagram", handle: "@bidexmobileapp", href: "https://instagram.com/bidexmobileapp", icon: "◎" },
  { label: "TikTok", handle: "@bidexmobileapp", href: "https://www.tiktok.com/@bidexmobileapp", icon: "♪" },
];

const LIVE_CHAT = "https://tawk.to/chat/6b03db477939353cb51537c3/default";

export default function Socials() {
  const [liveChatVisible, setLiveChatVisible] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
      if (active) setIsAdmin(Boolean(data));
    })().catch(() => undefined);
    return () => { active = false; };
  }, []);

  const openLiveChat = () => setLiveChatVisible(true);
  const rowStyle = ({ pressed }: { pressed: boolean }) => [
    { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    pressed && { backgroundColor: colors.accent },
  ];

  return (
    <>
      <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -27 }] }]}>
        <View style={{ paddingHorizontal: 5 }}>
          <Text style={[s.muted, { marginTop: 5 }]}>Follow us for updates, market news and announcements — contact support directly.</Text>
        </View>

        <View style={{ marginTop: 12, marginHorizontal: 5, transform: [{ translateY: -12 }], overflow: "hidden", borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          {LINKS.slice(0, 3).map((item, i) => (
            <Pressable key={item.label} onPress={() => void Linking.openURL(item.href)} style={rowStyle}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
                <Text style={{ color: colors.primary, fontSize: 21, fontWeight: "700" }}>{item.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{item.label}</Text>
                <Text numberOfLines={1} style={[s.muted, { fontFamily: "monospace", fontSize: 12 }]}>{item.handle}</Text>
              </View>
              <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1 }}>OPEN</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => void Linking.openURL(LINKS[3].href)} style={rowStyle}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
              <Text style={{ color: colors.primary, fontSize: 21, fontWeight: "700" }}>◉</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Customer service</Text>
              <Text style={[s.muted, { fontFamily: "monospace", fontSize: 12 }]}>Chat with us on WhatsApp</Text>
            </View>
            <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1 }}>OPEN</Text>
          </Pressable>
          <Pressable onPress={openLiveChat} style={rowStyle}>
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
              <Text style={{ color: colors.primary, fontSize: 21, fontWeight: "700" }}>◌</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Live chat</Text>
              <Text style={[s.muted, { fontFamily: "monospace", fontSize: 12 }]}>Chat with BIDEX Support</Text>
            </View>
            <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1 }}>OPEN</Text>
          </Pressable>
          {LINKS.slice(4).map((item) => (
            <Pressable key={item.label} onPress={() => void Linking.openURL(item.href)} style={rowStyle}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
                <Text style={{ color: colors.primary, fontSize: 21, fontWeight: "700" }}>{item.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{item.label}</Text>
                <Text numberOfLines={1} style={[s.muted, { fontFamily: "monospace", fontSize: 12 }]}>{item.handle}</Text>
              </View>
              <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1 }}>OPEN</Text>
            </Pressable>
          ))}
          {isAdmin ? (
            <Pressable onPress={() => router.push("/admin")} style={rowStyle}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent }}>
                <Text style={{ color: colors.primary, fontSize: 21 }}>▣</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Admin dashboard</Text>
                <Text style={[s.muted, { fontSize: 12 }]}>Manage accounts, money and rates</Text>
              </View>
              <Text style={{ color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1 }}>OPEN</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* Warm the Tawk.to page in the background so the chat opens faster when tapped. */}
      <View pointerEvents="none" style={{ position: "absolute", width: 1, height: 1, opacity: 0, left: 0, top: 0, overflow: "hidden" }}>
        <WebView
          source={{ uri: LIVE_CHAT }}
          style={{ width: 1, height: 1 }}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          cacheMode="LOAD_DEFAULT"
          setSupportMultipleWindows={false}
        />
      </View>

      <Modal visible={liveChatVisible} animationType="none" presentationStyle="fullScreen" onRequestClose={() => setLiveChatVisible(false)}>
        <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 36 }}>
          <View style={{ minHeight: 54, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", backgroundColor: colors.background }}>
            <Pressable
              onPress={() => setLiveChatVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="Close live chat"
              hitSlop={8}
              style={{ minHeight: 38, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: "#FFFFFF" }}
            >
              <Text style={{ color: colors.primary, fontSize: 19, lineHeight: 22, fontWeight: "800" }}>×</Text>
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}>Close</Text>
            </Pressable>
          </View>
          <WebView source={{ uri: LIVE_CHAT }} style={{ flex: 1, backgroundColor: colors.background }} javaScriptEnabled domStorageEnabled cacheEnabled cacheMode="LOAD_DEFAULT" startInLoadingState setSupportMultipleWindows={false} />
        </View>
      </Modal>
    </>
  );
}
