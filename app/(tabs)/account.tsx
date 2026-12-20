import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { getDashboard } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/useAsync";
import { Button, Card, Loading, s } from "@/components/ui";
import { colors } from "@/lib/theme";

export default function Account() {
  const { data, loading } = useAsync(getDashboard);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    // Only shows the link; the admin API re-checks the role on every request.
    supabase.auth.getUser().then(async ({ data: u }) => {
      if (!u.user) return;
      const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      setIsAdmin(Boolean(ok));
    });
  }, []);
  if (loading && !data) return <Loading />;
  const p = data?.profile;
  const links = [
    { href: "/security", title: "Security", sub: "PIN, password, fingerprint unlock, saved recipients" },
    { href: "/withdraw", title: "Withdraw to bank", sub: "Send your balance to a bank account" },
    { href: "/socials", title: "Socials & support", sub: "Contact us or follow BIDEX" },
    ...(isAdmin ? [{ href: "/admin", title: "Admin console", sub: "Users, transactions, rates and settings" }] : []),
  ] as const;
  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Card>
        <Text style={s.h2}>{p?.full_name ?? "Your account"}</Text>
        <Text style={s.muted}>{p?.email}</Text>
        {p?.phone ? <Text style={s.muted}>{p.phone}</Text> : null}
        {p?.country ? <Text style={s.muted}>{p.country}</Text> : null}
        {p?.referral_code ? <Text selectable style={s.muted}>Referral code: {p.referral_code}</Text> : null}
      </Card>
      <Card style={{ padding: 0, gap: 0 }}>
        {links.map((l, i) => (
          <Pressable key={l.href} onPress={() => router.push(l.href)} style={({ pressed }) => [{ padding: 16, borderTopWidth: i ? 1 : 0, borderColor: colors.border }, pressed && { backgroundColor: colors.accent }]}>
            <View style={s.row}>
              <View style={{ flex: 1 }}><Text style={s.label}>{l.title}</Text><Text style={s.muted}>{l.sub}</Text></View>
              <Text style={{ color: colors.primary, fontSize: 18 }}>›</Text>
            </View>
          </Pressable>
        ))}
      </Card>
      {data?.wallet?.address ? (
        <Card>
          <Text style={s.h2}>Solana wallet</Text>
          <Text selectable style={s.muted}>{data.wallet.address}</Text>
        </Card>
      ) : null}
      <Button
        title="Sign out"
        variant="outline"
        onPress={() => Alert.alert("Sign out?", "", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: () => supabase.auth.signOut() }])}
      />
    </ScrollView>
  );
}