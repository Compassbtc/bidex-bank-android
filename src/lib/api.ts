import { supabase } from "./supabase";
import * as LocalAuthentication from "expo-local-authentication";

const BASE = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://web.bidexmobileapp.com").replace(/\/$/, "");

/** Require a strong enrolled biometric before a financial operation is sent. */
export async function authorizeTransaction() {
  const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  if (!hardware || !enrolled) throw new Error("A fingerprint or face must be enrolled on this device before you can make a transaction.");
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Confirm this transaction with your fingerprint",
    cancelLabel: "Cancel transaction",
    disableDeviceFallback: true,
    biometricsSecurityLevel: "strong",
  });
  if (!result.success) throw new Error("Biometric verification failed or was cancelled. The transaction was not sent.");
}

async function token() {
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error("Please sign in again.");
  return t;
}

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = `Bearer ${await token()}`;
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...headers, ...(init.headers as object) } });
  let body: any = null;
  try { body = await res.json(); } catch { /* empty body */ }
  if (!res.ok || body?.success === false) {
    const message = body?.error && typeof body.error === "string" && !body.message ? body.error : body?.message ?? "Something went wrong. Please try again."; 
    throw Object.assign(new Error(message), { status: res.status });
  }
  return body as T;
}

/** Payment screens use server-verified Keystore signatures or the server-validated PIN fallback. */
export async function nativeAction<T = unknown>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  try {
    const body = await request<{ success: true; data: T }>("/api/native", { method: "POST", body: JSON.stringify({ action, data }) });
    return body.data;
  } catch (error) {
    // Some server-side PIN validation failures are returned with a generic message.
    const status = error && typeof error === "object" && "status" in error ? Number((error as { status?: unknown }).status) : 0;
    const message = error instanceof Error ? error.message : String(error);
    if (typeof data.pin === "string" && data.pin.length > 0 && [200, 400, 401, 403].includes(status) && /request could not be completed|something went wrong|unable to process/i.test(message)) {
      throw new Error("Incorrect PIN. Please try again.");
    }
    throw error;
  }
}


let cachedMemberSince: string | null = null;
let cachedMemberSinceUserId: string | null = null;

export const getCachedMemberSince = () => cachedMemberSince;

export async function prefetchMemberSince() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  cachedMemberSinceUserId = user.id;
  cachedMemberSince = user.created_at ?? null;
  const { data: profile } = await supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle();
  if (cachedMemberSinceUserId === user.id) cachedMemberSince = profile?.created_at ?? user.created_at ?? null;
}

export type Profile = { id: string; full_name: string | null; email: string; balance: number; frozen: boolean; country: string | null; phone: string | null; referral_code: string | null };
export type Txn = { id: string; type: string; direction: "credit" | "debit" | string; amount: number; status: string; description: string | null; created_at: string };
export type Investment = { id: string; amount: number; term_days: number; apy: number; total_return: number; maturity_at: string; status: string; created_at: string };
export type Dashboard = { profile: Profile; transactions: Txn[]; investments: Investment[]; beneficiaries: any[]; wallet: { address: string } | null };
import * as SecureStore from "expo-secure-store";

let prefetchedDashboard: Promise<Dashboard> | null = null;
let cachedDashboard: Dashboard | null = null;
let cachedDashboardUserId: string | null = null;

const dashboardCacheKey = (userId: string) => `bidex.dashboard.cache.${userId}`;

const refreshDashboard = (userId: string) => {
  if (prefetchedDashboard) return prefetchedDashboard;
  prefetchedDashboard = request<Dashboard>("/api/native/v1/dashboard")
    .then(async (dashboard) => {
      cachedDashboard = dashboard;
      cachedDashboardUserId = userId;
      await SecureStore.setItemAsync(dashboardCacheKey(userId), JSON.stringify(dashboard)).catch(() => {});
      return dashboard;
    })
    .catch((error) => {
      throw error;
    })
    .finally(() => { prefetchedDashboard = null; });
  return prefetchedDashboard;
};

// Restore the last dashboard snapshot before Home mounts. A background refresh
// then updates the saved snapshot, while Home can render the cached data at once.
export const prefetchDashboard = async () => {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Please sign in again.");

  if (cachedDashboardUserId !== userId || !cachedDashboard) {
    cachedDashboard = null;
    cachedDashboardUserId = userId;
    try {
      const saved = await SecureStore.getItemAsync(dashboardCacheKey(userId));
      if (saved) cachedDashboard = JSON.parse(saved) as Dashboard;
    } catch { /* Fetch a fresh dashboard if the saved snapshot is unavailable. */ }
  }

  if (cachedDashboard) {
    void refreshDashboard(userId).catch(() => {});
    return cachedDashboard;
  }
  return refreshDashboard(userId);
};

export const getCachedDashboard = () => cachedDashboard;

/** Return the History-page ledger for admin home, or null for regular users. */
export const getAdminHomeTransactions = async (): Promise<Txn[] | null> => {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Please sign in again.");
  const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: authData.user.id,
    _role: "admin",
  });
  if (roleError) throw roleError;
  if (!isAdmin) return null;
  const adminData = await adminGet<{ transactions?: Txn[] }>();
  return (Array.isArray(adminData.transactions) ? adminData.transactions : [])
    .filter((t) =>
      (t.direction === "credit" || t.direction === "debit") &&
      !(t.type === "deposit" && t.status !== "completed")
    )
    .sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
      a.id.localeCompare(b.id)
    );
};

let cachedTransactionHistory: Txn[] | null = null;
let cachedTransactionHistoryUserId: string | null = null;
const transactionHistoryCacheKey = (userId: string) => `bidex.transaction-history.cache.${userId}`;

/** Return the last saved ledger snapshot for instant screen rendering. */
export const getCachedTransactionHistory = async (): Promise<Txn[] | null> => {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return null;
  if (cachedTransactionHistoryUserId === userId && cachedTransactionHistory) return cachedTransactionHistory;
  try {
    const saved = await SecureStore.getItemAsync(transactionHistoryCacheKey(userId));
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        cachedTransactionHistory = parsed as Txn[];
        cachedTransactionHistoryUserId = userId;
        return cachedTransactionHistory;
      }
    }
  } catch { /* Fetch a fresh ledger when no valid snapshot is available. */ }
  return null;
};

/** Load the same transaction set and ordering used by the BIDEX web history. */
export const getTransactionHistory = async (): Promise<Txn[]> => {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Please sign in again.");

  const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: authData.user.id,
    _role: "admin",
  });
  if (roleError) throw roleError;

  let rows: Txn[];
  if (isAdmin) {
    // Use the same server-authorised, service-role ledger source as the native
    // admin dashboard. A direct client query can be incomplete under table RLS.
    const adminData = await adminGet<{ transactions?: Txn[] }>();
    rows = Array.isArray(adminData.transactions) ? adminData.transactions : [];
  } else {
    rows = [];
    const pageSize = 500;
    for (let start = 0; ; start += pageSize) {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .or("type.neq.deposit,status.eq.completed")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .eq("user_id", authData.user.id)
        .range(start, start + pageSize - 1);
      if (error) throw error;
      const page = (data ?? []) as Txn[];
      rows.push(...page);
      if (page.length < pageSize) break;
    }
  }

  // Match the web History page: newest first, stable ascending ID tie-break,
  // only credit/debit ledger entries, and completed deposits only.
  const history = rows
    .filter((t) =>
      (t.direction === "credit" || t.direction === "debit") &&
      !(t.type === "deposit" && t.status !== "completed")
    )
    .sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
      a.id.localeCompare(b.id)
    );

  cachedTransactionHistory = history;
  cachedTransactionHistoryUserId = authData.user.id;
  void SecureStore.setItemAsync(transactionHistoryCacheKey(authData.user.id), JSON.stringify(history)).catch(() => {});
  return history;
};


export const getDashboard = async () => {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Please sign in again.");
  if (cachedDashboard && cachedDashboardUserId === userId) {
    return refreshDashboard(userId);
  }
  return prefetchDashboard();
};
export type AccountRate = { code: string; name: string; symbol: string | null; deposit_rate: number; withdraw_rate: number; deposit_enabled: boolean; withdraw_enabled: boolean };
export type AccountRates = { rates: AccountRate[]; crypto: { BIDEX: number | null; SOL: number | null } };
export const getAccountRates = () => nativeAction<AccountRates>("account.rates");


export type DepositSetup = {
  rates: { code: string; name: string; symbol: string | null; deposit_rate: number; deposit_enabled: boolean }[];
  settings: { deposit_enabled: boolean; deposit_fee_percent: number | null; deposit_fee_flat: number | null } | null;
  virtualAccount: { account_number: string; bank_name: string; account_name: string | null } | null;
  wallet: { address: string } | null;
};
export const getDepositSetup = () => request<DepositSetup>("/api/native/v1/deposit");
export const depositAction = <T = any>(action: string, data: Record<string, unknown>) => request<T>("/api/native/v1/deposit", { method: "POST", body: JSON.stringify({ action, ...data }) });
export const signupAction = (body: Record<string, unknown>) => request<{ ok: true; message?: string; userId?: string }>("/api/native/v1/signup", { method: "POST", body: JSON.stringify(body) }, false);
export const emailChangeAction = (body: Record<string, unknown>) => request<{ ok: true; email?: string; message?: string }>("/api/native/v1/email-change", { method: "POST", body: JSON.stringify(body) });
export async function recoveryAction(email: string): Promise<{ success: true }> {
  // Reuse one request ID for every retry. The server passes it to Resend as
  // the idempotency key, so a lost response cannot send duplicate emails.
  const requestId = uuid();
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await request<{ success: true }>("/api/native/v1/recovery", {
        method: "POST",
        body: JSON.stringify({ email, requestId }),
      }, false);
    } catch (error) {
      lastError = error;
      const status = error && typeof error === "object" && "status" in error
        ? Number((error as { status?: unknown }).status)
        : 0;
      const retryable = status === 0 || status >= 500;
      if (!retryable || attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 800));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Could not send the recovery email. Please try again.");
}
export const adminGet = async <T = any>(): Promise<T> => {
  // The admin API performs the server-side admin-role check and returns the
  // complete, paginated transaction history alongside users and settings.
  // Use that authorized result directly instead of a client-side query that
  // may be restricted by transaction-table row-level security.
  return request<T>("/api/native/v1/admin");
};
export async function adminAction<T = any>(action: string, data: Record<string, unknown> = {}) {
  await authorizeTransaction();
  return request<T>("/api/native/v1/admin", { method: "POST", body: JSON.stringify({ action, ...data }) });
}

export function uuid(): string {
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export function assertOk<T extends { error?: string | null; ok?: boolean }>(r: T): T {
  if (r && typeof r === "object" && (r.error || r.ok === false)) throw new Error(r.error || "The request could not be completed.");
  return r;
}
