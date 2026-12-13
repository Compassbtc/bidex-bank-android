# BIDEX Web → Native Android parity audit

Audit basis: current default branches inspected on 2026-12-13.

- Web repository: `Compassbtc/bidex-bank`
- Native repository: `Compassbtc/bidex-bank-android.`
- Target: native Kotlin + Jetpack Compose. Do not replace the native UI with a WebView.
- Backend: preserve the existing Supabase client, API calls, OTP registration, transaction PIN validation, biometric vault, and native integrations.

## Current web routes

The generated web route tree currently lists these authenticated routes:

- `/home`
- `/history`
- `/socials`
- `/security`
- `/account`
- `/deposit`
- `/transfer`
- `/investment`
- `/marketplace`
- `/utility`
- `/flight`
- `/admin`

Additional feature destinations are exposed by the web dashboard and route navigation, including sports and exchange/swap. Confirm these against the current route tree before considering coverage complete.

## Native implementation found

The Android app already has a native Compose shell and substantial feature screens in `MainActivity.kt`, plus a Supabase repository in `SupabaseRepository.kt`.

Observed native screens/components include:

- Login and create-account with email OTP
- Home dashboard and recent transactions
- History with grouped transactions and transaction detail receipt
- Deposit, transfer, investment and exchange
- Security, account and account rates
- Socials, marketplace, utility, sports and admin
- Native biometric credential vault and push-notification integration

This means the task is a parity migration and correction, not a greenfield rewrite.

## Confirmed parity work in this audit

- Web home uses a dark-green USD balance panel, visibility toggle, Add Money CTA, six quick actions, and recent activity. Native home already implements these core elements.
- Web shell uses five bottom destinations with 11px semibold labels. Native bottom labels were 10px; updated to 11px to match the current web source.
- Web history groups transactions by date and shows a description, time/status and amount. Native history has date grouping, time/status, amount and a transaction detail dialog/receipt.
- Signup/auth must preserve email OTP, password checks, matching four-digit transaction PIN and Supabase completion flow.

## Remaining verification required before calling this an exact replica

1. Capture current web and installed Android screenshots at the same viewport/device density for every route.
2. Compare typography, exact spacing, card dimensions, colors, icons, scrolling, keyboard behavior, and bottom navigation.
3. Exercise every action and state (loading, empty, error, success) against the same test account.
4. Compare every backend request and data field, including payment-provider return paths and Supabase RPC calls.
5. Build the latest Android main branch with Codemagic, install the APK on a physical Android device, and run the route-by-route acceptance checklist.

## Acceptance checklist

- [ ] Login and create account
- [ ] OTP resend, verification, invalid code, and successful registration
- [ ] Home balance visibility, Add Money, six action tiles, recent activity
- [ ] History grouping, empty state, transaction detail/receipt
- [ ] Socials
- [ ] Security (change email/password, transaction PIN, biometrics)
- [ ] Account profile, referral, support, rates, sign out
- [ ] Deposit fiat and crypto, provider/account details, copy actions, return handling
- [ ] Transfer and beneficiary flows
- [ ] Investment create/maturity flows
- [ ] Marketplace
- [ ] Utility
- [ ] Flight
- [ ] Sports
- [ ] Exchange/swap
- [ ] Admin (authorized account only)
- [ ] Android system back, keyboard resizing, offline/retry, push notifications

## Important

A source-code comparison alone cannot establish pixel-perfect parity. Do not report the migration as complete until the latest APK has been installed and screenshot/functional checks pass. Keep changes incremental and preserve the working native Supabase and Android-specific functionality.
