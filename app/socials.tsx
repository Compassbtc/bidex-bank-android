import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Card, s } from "@/components/ui";
import { colors } from "@/lib/theme";

// Same links as the web app's Socials page (src/lib/bidex.ts).
const LINKS = [
  { label: "Website", handle: "bidexbank.com", href: "https://bidexbank.com" },
  { label: "Telegram", handle: "t.me/bidexmobileapp", href: "https://t.me/bidexmobileapp" },
  { label: "X (Twitter)", handle: "@bidexmobileapp", href: "https://x.com/bidexmobileapp" },
  { label: "Customer service", handle: "Chat with us on WhatsApp", href: "https://wa.me/6282144261382" },
  { label: "Email", handle: "support@bidexbank.com", href: "mailto:support@bidexbank.com" },
  { label: "Instagram", handle: "@bidexmobileapp", href: "https://instagram.com/bidexmobileapp" },
  { label: "TikTok", handle: "@bidexmobileapp", href: "https://www.tiktok.com/@bidexmobileapp" },
];

export default function Socials() {
  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.muted}>Follow us for updates, market news and announcements — or contact support directly.</Text>
      <Card style={{ padding: 0, gap: 0 }}>
        {LINKS.map((l, i) => (
          <Pressable key={l.label} onPress={() => Linking.openURL(l.href)} style={({ pressed }) => [{ padding: 16, borderTopWidth: i ? 1 : 0, borderColor: colors.border }, pressed && { backgroundColor: colors.accent }]}>
            <View style={s.row}>
              <View><Text style={s.label}>{l.label}</Text><Text style={s.muted}>{l.handle}</Text></View>
              <Text style={{ color: colors.primary, fontSize: 18 }}>›</Text>
            </View>
          </Pressable>
        ))}
      </Card>
    </ScrollView>
  );
}