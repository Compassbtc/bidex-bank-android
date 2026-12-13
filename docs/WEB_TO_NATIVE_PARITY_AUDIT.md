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


## Follow-up audit — 2026-12-13

The latest source comparison found these concrete migration gaps:

- **Password recovery:** the native login screen still launches the web recovery route. The URL was updated to the current `https://web.bidexmobileapp.com/forgot-password` domain, but this is not a native Compose recovery flow. The web flow supports sending a recovery email, validating the recovery session, and updating either/both the password and 4-digit PIN. The Android implementation still needs equivalent native screens and verified Supabase recovery handling.
- **Flight booking:** the current web route tree includes `/flight`, but the current native `MainActivity.kt` has no `NativeFlightScreen` or corresponding Flight destination in the screen dispatcher. This route is not yet migrated.
- **Visual/functional verification:** source inspection cannot establish pixel-perfect parity. Each screen still needs side-by-side screenshots and interaction checks on a real/emulated Android device.
- **Build verification:** a Codemagic workflow exists, but no successful build/test result was available during this audit. Emulator smoke testing is configured as best-effort and can be skipped, so a successful APK build alone is not proof that the app launched correctly.

### Completion gate

Do not mark migration complete until the web routes and native destinations have been mapped, all web-supported states and actions have native equivalents (or an explicitly agreed native limitation), recovery and flight gaps above are resolved, Supabase/payment flows are tested without weakening server-side authorization, and installed-APK screenshot plus functional regression checks pass.

## Route correction — 2026-12-13

The web route file named `src/routes/_authenticated/flight.tsx` is **not a flight-booking page**. Its page title, description, data loaders, controls and payment authorization implement the **USD / USDT / BIDEX exchange (Swap)** feature. The route's filename and URL are misleading. The native app already has a `NativeExchangeScreen` and an `Exchange` destination. Therefore, do not create a flight-booking screen based on this route. Compare the native Exchange screen against the actual web Swap page instead. A genuine flight-booking feature has not been established by the current web route tree.

## Native recovery implementation — 2026-12-13

The Android app now has Compose recovery-request and credential-reset screens, a Supabase Auth recovery-email request targeting the `bidex://reset-password` callback, Android manifest deep-link registration, and session handling through the Supabase Kotlin Android deep-link handler. The reset screen allows password, 4-digit PIN, or both to be changed; it uses the existing authenticated `reset_pin` RPC for PIN changes and signs out after successful completion.

**Required project configuration / verification:** add `bidex://reset-password` to the Supabase Auth redirect URL allowlist; ensure the project's Auth email delivery/SMTP is configured; build and test a real recovery email on an installed Android device. The app source commits alone do not prove the end-to-end email/deep-link flow.
