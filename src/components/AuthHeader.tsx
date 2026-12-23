import { Image, Pressable, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { colors } from "@/lib/theme";

export function AuthHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname.includes("sign-up") ? "register" : "login";

  return (
    <View style={{ width: "100%", alignItems: "center", gap: 14, marginBottom: 8 }}>
      <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 8 }}>
        <Image
          source={{ uri: "https://raw.githubusercontent.com/Compassbtc/bidex-bank/main/public/login-logo.webp" }}
          style={{ width: 124, height: 124 }}
          resizeMode="contain"
          accessibilityLabel="BIDEX Bank logo"
        />
      </View>

      <View style={{ width: "100%", flexDirection: "row", padding: 3, borderRadius: 10, backgroundColor: "#F1F5F2", borderWidth: 1, borderColor: "#E2E8F0" }}>
        <Pressable onPress={() => router.replace("/(auth)/sign-in")} style={{ flex: 1, minHeight: 42, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: active === "login" ? colors.primary : "transparent" }}>
          <Text style={{ color: active === "login" ? "#fff" : colors.text, fontSize: 14, fontWeight: "700" }}>LOGIN</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/(auth)/sign-up")} style={{ flex: 1, minHeight: 42, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: active === "register" ? colors.primary : "transparent" }}>
          <Text style={{ color: active === "register" ? "#fff" : colors.text, fontSize: 14, fontWeight: "700" }}>CREATE ACCOUNT</Text>
        </Pressable>
      </View>
    </View>
  );
}
