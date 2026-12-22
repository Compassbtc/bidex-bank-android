import { Tabs } from "expo-router";
import { Text, View, type ColorValue } from "react-native";
import { colors } from "@/lib/theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

const accountIcon = ({ color }: { color: ColorValue }) => (
  <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "flex-end", paddingBottom: 2 }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color, marginBottom: 2 }} />
    <View style={{ width: 16, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, backgroundColor: color }} />
  </View>
);

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: "#14532D",
      tabBarInactiveTintColor: "#14532D",
      tabBarStyle: {
        backgroundColor: colors.card,
        borderTopColor: colors.border,
        borderTopWidth: 1,
        height: 72,
        paddingTop: 5,
        paddingBottom: 20,
      },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      headerShadowVisible: false,
      headerTintColor: colors.text,
    }}>
      <Tabs.Screen name="index" options={{ title: "Home", headerShown: false, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: icon("☰") }} />
      <Tabs.Screen name="invest" options={{ href: null, headerShown: false }} />
      <Tabs.Screen name="support" options={{ title: "Support", tabBarIcon: icon("💬") }} />
      <Tabs.Screen name="security" options={{ title: "Security", tabBarIcon: icon("🔒") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: accountIcon }} />
    </Tabs>
  );
}
