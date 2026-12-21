import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { router } from "expo-router";
import { Card, s } from "@/components/ui";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";

// Support and official BIDEX contact channels.
const LINKS = [
  { label: "Customer service", handle: "Chat with us on WhatsApp", href: "https://wa.me/6282144261382" },
  { label: "Live chat", handle: "Chat with BIDEX Support", href: "https://tawk.to/chat/6b03db477939353cb51537c3/default", liveChat: true },
  { label: "Telegram", handle: "t.me/bidexmobileapp", href: "https://t.me/bidexmobileapp" },
  { label: "Email", handle: "support@bidexbank.com", href: "mailto:support@bidexbank.com" },
  { label: "Website", handle: "bidexmobileapp.com", href: "https://bidexmobileapp.com" },
  { label: "X (Twitter)", handle: "@bidexmobileapp", href: "https://x.com/bidexmobileapp" },
  { label: "Instagram", handle: "@bidexmobileapp", href: "https://instagram.com/bidexmobileapp" },
  { label: "TikTok", handle: "@bidexmobileapp", href: "https://www.tiktok.com/@bidexmobileapp" },
];

export default function Support() {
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

  return (
    <>
      <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -12 }] }]}>
        <Card style={{ padding: 0, gap: 0 }}>
          {LINKS.map((l, i) => (
            <Pressable
              key={l.label}
              onPress={() => {
                if (l.liveChat) {
                  setLiveChatVisible(true);
                } else {
                  void Linking.openURL(l.href);
                }
              }}
              style={({ pressed }) => [{ padding: 16, borderTopWidth: i ? 1 : 0, borderColor: colors.border }, pressed && { backgroundColor: colors.accent }]}
            >
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>{l.label}</Text>
                  <Text style={s.muted}>{l.handle}</Text>
                </View>
                <Text style={{ color: colors.primary, fontSize: 18 }}>›</Text>
              </View>
            </Pressable>
          ))}
          {isAdmin ? (
            <Pressable
              onPress={() => router.push("/admin")}
              style={({ pressed }) => [{ padding: 16, borderTopWidth: 1, borderColor: colors.border }, pressed && { backgroundColor: colors.accent }]}
            >
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>Admin console</Text>
                  <Text style={s.muted}>Users, transactions, rates and settings</Text>
                </View>
                <Text style={{ color: colors.primary, fontSize: 18 }}>›</Text>
              </View>
            </Pressable>
          ) : null}
        </Card>
      </ScrollView>

      <Modal
        visible={liveChatVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setLiveChatVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 36 }}>
          <WebView
            source={{ uri: "https://tawk.to/chat/6b03db477939353cb51537c3/default" }}
            style={{ flex: 1, backgroundColor: colors.background }}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            setSupportMultipleWindows={false}
          />
        </View>
      </Modal>
    </>
  );
}
