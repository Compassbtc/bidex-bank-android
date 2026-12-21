import "react-native-url-polyfill/auto";
import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";

// The BIDEX web and Android apps share this Supabase project. This is a
// publishable client key (not a service-role/secret key); database access is
// still restricted by Supabase Auth and Row Level Security.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://oazghlxerfvghbtpdine.supabase.co";
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_zjp4Sbxi6nbBfBfwWyazcw_lxiV_-i1";

// SecureStore keeps the session encrypted on the device. Values over 2 KB are
// split into chunks because SecureStore has a per-item size limit.
const CHUNK = 1800;
const secureStorage = {
  async getItem(key: string) {
    const count = await SecureStore.getItemAsync(`${key}.n`);
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: Number(count) }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    return parts.map((part) => part ?? "").join("");
  },
  async setItem(key: string, value: string) {
    const n = Math.ceil(value.length / CHUNK);
    await Promise.all(
      Array.from({ length: n }, (_, i) =>
        SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK)),
      ),
    );
    await SecureStore.setItemAsync(`${key}.n`, String(n));
  },
  async removeItem(key: string) {
    const count = Number((await SecureStore.getItemAsync(`${key}.n`)) ?? 0);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

export const supabase = createClient(url, key, {
  auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
