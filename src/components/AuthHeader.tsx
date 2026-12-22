import { Pressable, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { colors } from "@/lib/theme";

export function AuthHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname.includes("sign-up") ? "register" : "login";

  return (
    <View style={{ width: "100%", alignItems: "center", gap: 14, marginBottom: 8 }}>
      <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 18 }}>
        <View style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
          <Text style={{ color: "#fff", fontSize: 42, fontWeight: "900", lineHeight: 48 }}>B</Text>
        </View>
        <Text style={{ color: colors.primary, fontSize: 27, fontWeight: "900", letterSpacing: 1.1 }}>BIDEX BANK</Text>
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 4 }}>Secure digital banking</Text>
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
