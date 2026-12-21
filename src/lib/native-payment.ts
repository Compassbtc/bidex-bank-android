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

export async function authorizeNativePayment(authorizationId: string) {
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
      "Approve this BIDEX payment",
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
  purpose: "bank_transfer" | "internal_transfer" | "investment" | "deposit_request" | "betting_purchase",
  details: Record<string, unknown>,
) {
  const { data, error } = await supabase.rpc("create_payment_authorization", {
    _purpose: purpose,
    _details: details,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Could not create payment authorization.");
  await authorizeNativePayment(data);
  return data;
}

export async function isNativePaymentEnabled(): Promise<boolean> {
  const { data, error } = await supabase.from("profiles").select("biometrics_enabled").single();
  if (error) throw error;
  return data?.biometrics_enabled === true;
}
