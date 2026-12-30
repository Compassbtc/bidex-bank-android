import * as SplashScreenModule from "expo-splash-screen";

// Register splash protection before the root layout loads its heavier imports.
// Keep the existing native splash artwork and colours unchanged.
SplashScreenModule.setOptions({ duration: 0, fade: false });
void SplashScreenModule.preventAutoHideAsync().catch(() => {});

export const SplashScreen = SplashScreenModule;
