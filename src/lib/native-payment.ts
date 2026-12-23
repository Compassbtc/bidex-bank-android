import NativePayment from "../../modules/native-payment/src";
import { supabase } from "./supabase";

type EdgeResult<T> = T & { error?: string };

async function edge<T>(body: Record<string, unknown>): Promise<EdgeResult<T>> {
  const { data, error } = await supabase.functions.invoke("native-biometric-payments", { body });
  if (error) throw new Error(error.message || "Biometric payment service is unavailable.");
  if (!data || data.error) throw new Error(data?.error || "Biometric authorization failed.");
  return data as EdgeResult<T>;
}

export async function nativeBiometricStatus() {
  return NativePayment.isAvailable();
}

export async function registerNativePaymentDevice() {
  const deviceId = await NativePayment.getDeviceId();
  const publicKeyJwk = await NativePayment.getPublicKey();
  const challenge = await edge<{ challengeId: string; payload: string }>({
    action: "begin-registration",
    deviceId,
  });
  const signature = await NativePayment.signPayload(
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

export async function authorizeNativePayment(authorizationId: string, reason = "Approve this BIDEX payment") {
  const deviceId = await NativePayment.getDeviceId();
  const challenge = await edge<{ challengeId: string; payload: string }>({
    action: "create-payment-challenge",
    deviceId,
    authorizationId,
  });
  let signature: string;
  try {
    signature = await NativePayment.signPayload(
      challenge.payload,
      reason,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/E_USE_PIN|Use PIN instead/i.test(message)) {
      throw new Error("USE_PIN_INSTEAD");
    }
    throw error;
  }
  const result = await edge<{ success: boolean; authorizationId: string }>({
    action: "verify-payment",
    deviceId,
    challengeId: challenge.challengeId,
    signature,
  });
  if (!result.success || result.authorizationId !== authorizationId) {
    throw new Error("The server did not verify this payment signature.");
  }
}

export async function revokeNativePaymentDevice() {
  const deviceId = await NativePayment.getDeviceId();
  return edge<{ success: boolean; revoked: boolean }>({
    action: "revoke-device",
    deviceId,
  });
}

export async function deleteNativePaymentKey() {
  return NativePayment.deleteKey();
}

export async function createNativePaymentAuthorization(
  purpose: "bank_transfer" | "internal_transfer" | "investment" | "deposit_request" | "betting_purchase" | "marketplace_purchase",
  details: Record<string, unknown>,
) {
  const { data, error } = await supabase.rpc("create_payment_authorization", {
    _purpose: purpose,
    _details: details,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Could not create payment authorization.");
  const amount = Number(details.amount ?? details.expected_usd ?? 0);
  const amountText = Number.isFinite(amount) && amount > 0 ? ` · ${amount.toFixed(2)}` : "";
  const recipient = typeof details.email === "string" ? ` to ${details.email}` : typeof details.meta === "object" && details.meta && "account_name" in details.meta ? ` to ${String((details.meta as Record<string, unknown>).account_name)}` : "";
  const reason = `${purpose.replace(/_/g, " ")}${amountText}${recipient}`;
  await authorizeNativePayment(data, reason);
  return data;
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
