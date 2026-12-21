import { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { Card, s } from "@/components/ui";
import { colors } from "@/lib/theme";

// Support and official BIDEX contact channels.
const LINKS = [
  { label: "Customer service", handle: "Chat with us on WhatsApp", href: "https://wa.me/6282144261382" },
  { label: "Live chat", handle: "Chat with BIDEX Support", href: "https://tawk.to/chat/6b03db477939353cb51537c3/default", liveChat: true },
  { label: "Telegram", handle: "t.me/bidexmobileapp", href: "https://t.me/bidexmobileapp" },
  { label: "Email", handle: "support@bidexbank.com", href: "mailto:support@bidexbank.com" },
  { label: "Website", handle: "bidexbank.com", href: "https://bidexbank.com" },
  { label: "X (Twitter)", handle: "@bidexmobileapp", href: "https://x.com/bidexmobileapp" },
  { label: "Instagram", handle: "@bidexmobileapp", href: "https://instagram.com/bidexmobileapp" },
  { label: "TikTok", handle: "@bidexmobileapp", href: "https://www.tiktok.com/@bidexmobileapp" },
];

export default function Support() {
  const [liveChatVisible, setLiveChatVisible] = useState(false);

  return (
    <>
      <ScrollView contentContainerStyle={[s.screen, { transform: [{ translateY: -12 }] }]}>
        <Text style={s.h2}>BIDEX Support</Text>
        <Text style={s.muted}>Need help with your account or a transaction? Contact our team, or follow BIDEX for updates and announcements.</Text>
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
        </Card>
      </ScrollView>

      <Modal
        visible={liveChatVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setLiveChatVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}>BIDEX Live Chat</Text>
            <Pressable onPress={() => setLiveChatVisible(false)} hitSlop={12} style={{ padding: 8 }}>
              <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>Close</Text>
            </Pressable>
          </View>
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
