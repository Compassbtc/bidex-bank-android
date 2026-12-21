import { requireNativeModule } from "expo-modules-core";

type NativePaymentModule = {
  getDeviceId(): Promise<string>;
  getPublicKey(): Promise<{ kty: string; crv: string; x: string; y: string; ext: boolean; key_ops: string[] }>;
  signPayload(payload: string, reason: string): Promise<string>;
  isAvailable(): Promise<{ available: boolean; status: number }>;
  deleteKey(): Promise<{ deleted: boolean }>;
};

export default requireNativeModule<NativePaymentModule>("BidexNativePayment");
