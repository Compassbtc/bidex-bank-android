import { requireOptionalNativeModule } from "expo-modules-core";
import { supabase } from "./supabase";

type EdgeResult<T> = T & { error?: string };

type NativePaymentModule = {
  getDeviceId(): Promise<string>;
  getPublicKey(): Promise<{ kty: string; crv: string; x: string; y: string; ext: boolean; key_ops: string[] }>;
  signPayload(payload: string, reason: string): Promise<string>;
  isAvailable(): Promise<{ available: boolean; status: number }>;
  deleteKey(): Promise<{ deleted: boolean }>;
};

// Older installed APKs may not contain this custom native module yet.
// Resolve it optionally so opening Marketplace never crashes the whole app.
const NativePayment = requireOptionalNativeModule<NativePaymentModule>("BidexNativePayment");

function getNativePayment(): NativePaymentModule {
  if (!NativePayment) {
    throw new Error("Biometric payment support is not installed in this app build. Please update BIDEX or use your Transaction PIN.");
  }
  return NativePayment;
}


async function edge<T>(body: Record<string, unknown>): Promise<EdgeResult<T>> {
  const { data, error } = await supabase.functions.invoke("native-biometric-payments", { body });
  if (error) {
    // FunctionsHttpError keeps the Edge Function response in context. Read its
    // JSON body so users see the actual authorization failure, not only the
    // generic "non-2xx status code" message from supabase-js.
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === "function") {
      let payload: { error?: unknown; message?: unknown } | null = null;
      try {
        payload = await response.clone().json() as { error?: unknown; message?: unknown };
      } catch {
        // Keep the SDK message when the response has no JSON body.
      }
      if (typeof payload?.error === "string" && payload.error.trim()) {
        throw new Error(payload.error);
      }
      if (typeof payload?.message === "string" && payload.message.trim()) {
        throw new Error(payload.message);
      }
    }
    throw new Error(error.message || "Biometric payment service is unavailable.");
  }
  if (!data || data.error) throw new Error(data?.error || "Biometric authorization failed.");
  return data as EdgeResult<T>;
}

export async function nativeBiometricStatus() {
  return getNativePayment().isAvailable();
}

export async function registerNativePaymentDevice() {
  const deviceId = await getNativePayment().getDeviceId();
  const publicKeyJwk = await getNativePayment().getPublicKey();
  const challenge = await edge<{ challengeId: string; payload: string }>({
    action: "begin-registration",
    deviceId,
  });
  const signature = await getNativePayment().signPayload(
    challenge.payload,
    "Enable fingerprint payment authorization",
  );
  const result = await edge<{ success: boolean; deviceRecordId: string }>({
    action: "complete-registration",
    deviceId,
    challengeId: challenge.challengeId,
    publicKeyJwk,
    signature,
    label: "BIDEX Android device",
  });
  if (!result.success || !result.deviceRecordId) {
    throw new Error("BIDEX could not register this device for payment authorization.");
  }
  return result;
}

export type PreparedNativePaymentAuthorization = {
  authorizationId: string;
  deviceId: string;
  challengeId: string;
  payload: string;
  reason: string;
};

export async function prepareNativePaymentAuthorization(
  purpose: "bank_transfer" | "internal_transfer" | "investment" | "deposit_request" | "betting_purchase" | "marketplace_purchase",
  details: Record<string, unknown>,
): Promise<PreparedNativePaymentAuthorization> {
  // These operations are independent: overlap the database authorization
  // request with native device-ID retrieval to reduce preparation latency.
  const [authorizationResult, deviceId] = await Promise.all([
    supabase.rpc("create_payment_authorization", {
      _purpose: purpose,
      _details: details,
    }),
    getNativePayment().getDeviceId(),
  ]);
  const { data, error } = authorizationResult;
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Could not create payment authorization.");

  const amount = Number(details.amount ?? details.expected_usd ?? 0);
  const amountText = Number.isFinite(amount) && amount > 0 ? ` · ${amount.toFixed(2)}` : "";
  const recipient = typeof details.email === "string" ? ` to ${details.email}` : typeof details.meta === "object" && details.meta && "account_name" in details.meta ? ` to ${String((details.meta as Record<string, unknown>).account_name)}` : "";
  const reason = `${purpose.replace(/_/g, " ")}${amountText}${recipient}`;
  const challenge = await edge<{ challengeId: string; payload: string }>({
    action: "create-payment-challenge",
    deviceId,
    authorizationId: data,
  });
  return { authorizationId: data, deviceId, challengeId: challenge.challengeId, payload: challenge.payload, reason };
}

export async function completeNativePaymentAuthorization(prepared: PreparedNativePaymentAuthorization): Promise<string> {
  let signature: string;
  try {
    // The challenge has already been fetched before the user taps the biometric
    // button, so Android can display its system prompt without waiting on HTTP.
    signature = await getNativePayment().signPayload(prepared.payload, prepared.reason);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/E_USE_PIN|Use PIN instead/i.test(message)) throw new Error("USE_PIN_INSTEAD");
    throw error;
  }
  try {
    const result = await edge<{ success: boolean; authorizationId: string }>({
      action: "verify-payment",
      deviceId: prepared.deviceId,
      challengeId: prepared.challengeId,
      signature,
    });
    if (!result.success || result.authorizationId !== prepared.authorizationId) {
      throw new Error("The server did not verify this payment signature.");
    }
    return prepared.authorizationId;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/Biometric payment signature verification failed/i.test(message)) {
      throw error;
    }

    // Marketplace and other prepared-payment screens call this function
    // directly. If the server's registered public key is stale, refresh the
    // device registration with a fresh biometric signature and retry using a
    // newly issued challenge for the same pending authorization.
    await registerNativePaymentDevice();
    await createAndVerifyNativePayment(prepared.authorizationId, prepared.deviceId, prepared.reason);
    return prepared.authorizationId;
  }
}

async function createAndVerifyNativePayment(authorizationId: string, deviceId: string, reason: string) {
  const challenge = await edge<{ challengeId: string; payload: string }>({
    action: "create-payment-challenge", deviceId, authorizationId,
  });
  const prepared = { authorizationId, deviceId, challengeId: challenge.challengeId, payload: challenge.payload, reason };
  await completeNativePaymentAuthorization(prepared);
}

export async function authorizeNativePayment(authorizationId: string, reason = "Approve this BIDEX payment") {
  const deviceId = await getNativePayment().getDeviceId();
  try {
    await createAndVerifyNativePayment(authorizationId, deviceId, reason);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/Biometric payment signature verification failed/i.test(message)) {
      throw error;
    }

    // The server rejected the signature for the registered public key. The
    // local Android Keystore key may have been refreshed since registration.
    // Re-register the current public key using a separate one-time challenge
    // and a fresh biometric signature before retrying payment authorization.
    // This never skips server verification or falls back to PIN automatically.
    await registerNativePaymentDevice();
    await createAndVerifyNativePayment(authorizationId, deviceId, reason);
  }
}

export async function revokeNativePaymentDevice() {
  const deviceId = await getNativePayment().getDeviceId();
  return edge<{ success: boolean; revoked: boolean }>({
    action: "revoke-device",
    deviceId,
  });
}

export async function deleteNativePaymentKey() {
  return getNativePayment().deleteKey();
}

export async function createNativePaymentAuthorization(
  purpose: "bank_transfer" | "internal_transfer" | "investment" | "deposit_request" | "betting_purchase" | "marketplace_purchase",
  details: Record<string, unknown>,
) {
  const prepared = await prepareNativePaymentAuthorization(purpose, details);
  await completeNativePaymentAuthorization(prepared);
  return prepared.authorizationId;
}

export async function isNativePaymentEnabled(): Promise<boolean> {
  // Resolve the signed-in user's own profile explicitly. Purchase screens can
  // mount while the auth session is still restoring; an unscoped .single()
  // query can then fail under RLS and silently force the PIN-only option.
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const userId = authData.user?.id;
  if (!userId) return false;

  const { data, error } = await supabase
    .from("profiles")
    .select("biometrics_enabled")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.biometrics_enabled === true;
}
