import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { syncBiometricSession } from "./biometric";

const Ctx = createContext<{ session: Session | null; loading: boolean }>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data }) => { setSession(data.session); })
      .catch((error) => { console.warn("BIDEX session restore failed:", error); setSession(null); })
      .finally(() => setLoading(false));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      void syncBiometricSession(s, event).catch((error) => console.warn("BIDEX biometric session sync failed:", error));
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return <Ctx.Provider value={{ session, loading }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);