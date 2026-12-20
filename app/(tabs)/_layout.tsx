import { Tabs } from "expo-router";
import { Text, type ColorValue } from "react-native";
import { colors } from "@/lib/theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.primary, headerShadowVisible: false, headerTintColor: colors.text }}>
      <Tabs.Screen name="index" options={{ title: "Home", headerShown: false, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: icon("☰") }} />
      <Tabs.Screen name="support" options={{ title: "Support", tabBarIcon: icon("💬") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("◉") }} />
    </Tabs>
  );
}
