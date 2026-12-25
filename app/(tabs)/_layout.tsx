import { Tabs } from "expo-router";
import { Text, View } from "react-native";
import { colors } from "@/lib/theme";

const navIcon = (glyph: string, size = 20) => ({ focused }: { focused: boolean }) => (
  <Text style={{ color: colors.primary, fontSize: size, fontWeight: focused ? "700" : "400", lineHeight: size + 3 }}>{glyph}</Text>
);

const historyIcon = ({ focused }: { focused: boolean }) => (
  <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center", opacity: focused ? 1 : 0.78 }}>
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", width: 2, height: 5, backgroundColor: colors.primary, top: 2, left: 6 }} />
      <View style={{ position: "absolute", width: 4, height: 2, backgroundColor: colors.primary, top: 7, left: 6 }} />
    </View>
  </View>
);

const accountIcon = ({ focused }: { focused: boolean }) => (
  <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "flex-end", paddingBottom: 2 }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, marginBottom: 2 }} />
    <View style={{ width: 16, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, backgroundColor: colors.primary, opacity: focused ? 1 : 0.78 }} />
  </View>
);

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.primary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarItemStyle: { transform: [{ translateY: -12 }] },
        tabBarStyle: { backgroundColor: "#FFFFFF", borderTopWidth: 0, overflow: "visible" },
        tabBarBackground: () => (
          <View pointerEvents="none" style={{ position: "absolute", top: -12, left: 0, right: 0, bottom: 0, backgroundColor: "#FFFFFF", overflow: "visible" }}>
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 1, backgroundColor: colors.border }} />
          </View>
        ),
        headerShadowVisible: false,
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", headerShown: false, tabBarIcon: navIcon("⌂"), lazy: false }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: historyIcon, lazy: false }} />
      <Tabs.Screen name="invest" options={{ href: null, title: "Invest 20% ROI", lazy: false }} />
      <Tabs.Screen name="deposit" options={{ href: null, title: "Deposit", lazy: false }} />
      <Tabs.Screen name="transfer" options={{ href: null, title: "Send money", lazy: false }} />
      <Tabs.Screen name="marketplace" options={{ href: null, title: "Marketplace", lazy: false }} />
      <Tabs.Screen name="utilities" options={{ href: null, title: "Mobile Topup", lazy: false }} />
      <Tabs.Screen name="betting" options={{ href: null, title: "Betting", lazy: false }} />
      <Tabs.Screen name="support" options={{ title: "Support", tabBarIcon: navIcon("@"), lazy: false }} />
      <Tabs.Screen name="security" options={{ title: "Security", tabBarIcon: navIcon("⬡", 26), lazy: false }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: accountIcon, lazy: false }} />
    </Tabs>
  );
}
