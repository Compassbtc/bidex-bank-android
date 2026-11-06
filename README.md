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
