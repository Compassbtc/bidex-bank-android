# BIDEX BANK — Native Android

A native Android application for BIDEX BANK, built with Kotlin and Jetpack Compose.

- Package: `com.bidexbank.app`
- UI: Jetpack Compose + Material 3
- Minimum Android version: Android 8.0 (API 26)
- Target SDK: 35
- JVM target: 17

## Current status

Initial native Android scaffold committed. It includes a minimalist black-and-white Compose dashboard with balance, quick actions, and feature sections.

## Planned implementation

1. Supabase authentication and session handling
2. Account balance and transaction history
3. Deposits, withdrawals and transfers through secure server endpoints
4. Investments and Solana wallet features
5. Marketplace and utility services
6. Android biometric authentication and push notifications

## Security

Never embed Supabase service-role keys, payment-provider secrets, TextVerified credentials, or other privileged secrets in the Android app. Financial operations must be validated by authenticated server-side endpoints.

The existing BIDEX BANK web repository remains separate and unchanged.

## Wrapper integrations migrated to native Kotlin

The native app now includes the wrapper's configured OneSignal app ID
(`b654b57d-0348-44e1-8757-42ba6cd8ac16`) using the native OneSignal Android SDK.
The application initializes OneSignal at process startup, associates the signed-in
Supabase user ID with OneSignal on password login, biometric login, account creation,
and session restoration, and calls logout when the user signs out. Android 13+
notification permission is requested through the SDK when needed.

The original `assets/bidex-splash.webp` artwork was copied from the wrapper into
`app/src/main/res/drawable-nodpi/bidex_splash.webp` and is shown in the native
Compose launch experience. The offline screen has also been recreated in Compose
with BIDEX branding and automatic network-recovery detection; no WebView is used.

The wrapper's native biometric payment bridge functionality is represented by the
native Android Keystore signer and the authenticated Supabase biometric-payment
repository flow. The native login credential vault separately encrypts opt-in
credentials with Android Keystore and requires a strong biometric to unlock.

**Push delivery still requires a live device test.** The wrapper's Capacitor app ID is
`com.bidexbank.wrapper`, while this native project's Android application ID remains
`com.bidexbank.app`. Confirm that the OneSignal Android/Firebase platform configuration
supports the native package before treating push delivery as production-ready.
