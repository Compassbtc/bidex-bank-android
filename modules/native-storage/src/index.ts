import { requireNativeModule } from "expo-modules-core";

type NativeStorageModule = {
  saveToDownloads(sourceUri: string, fileName: string, mimeType: string): Promise<{
    fileName: string;
    location: string;
    uri: string;
  }>;
};

export default requireNativeModule<NativeStorageModule>("BidexNativeStorage");
