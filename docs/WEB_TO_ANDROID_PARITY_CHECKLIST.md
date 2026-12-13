# BIDEX Web-to-Android Visual Parity Checklist

**Target:** Reproduce the current BIDEX web app's appearance and screen layouts in native Kotlin/Jetpack Compose. This is a screen-by-screen parity plan, not permission to redesign the product.

**Source repositories**
- Web reference: `Compassbtc/bidex-bank`
- Android implementation: `Compassbtc/bidex-bank-android.`

**Rules**
- Preserve existing Android implementation and Supabase/backend contracts unless a verified defect requires a change.
- Match web typography, colors, spacing, card shapes, icons, labels, tab order, form fields, dialogs, empty/loading/error states and navigation.
- Use native Compose controls; do not embed BIDEX feature pages in a WebView.
- Keep payment-provider, identity/KYC, support and social links as carefully validated external hand-offs only where the web product intentionally uses them.
- Never put service-role keys, provider secrets or privileged credentials in the APK.
- Do not claim a feature is complete until build, device and relevant sandbox tests pass.

## A. Screen inventory and visual parity

- [ ] Public landing / initial route (`src/routes/index.tsx`)
- [ ] Sign in and sign up tabs (`src/routes/auth.tsx`)
- [ ] Signup OTP entry, resend/cooldown and verification states
- [ ] Forgot password (`src/routes/forgot-password.tsx`) — native flow required
- [ ] Reset password (`src/routes/reset-password.tsx`) — native deep-link/recovery flow required
- [ ] Admin login (`src/routes/admin-login.tsx`)
- [ ] Authenticated app shell: header, logo, bottom navigation, menu, support entry and back behavior (`src/components/AppShell.tsx`)
- [ ] Home/dashboard (`home.tsx`): balance visibility, quick actions, investment summary and recent transactions
- [ ] Deposit (`deposit.tsx`): bank/fiat tabs, currency selection, Flutterwave, virtual account, Bridge and crypto states
- [ ] Transfer (`transfer.tsx`): bank transfer and BIDEX-user transfer tabs, beneficiary flows, account resolution and confirmation
- [ ] Investment (`investment.tsx`): 90/180/365-day plans, pricing, active investments, maturity and withdrawal states
- [ ] History (`history.tsx`): transaction rows, status labels, detail views and pagination/refresh behavior
- [ ] Account/profile (`account.tsx`): profile details, account information and available actions
- [ ] Security (`security.tsx`): biometric controls, password change, email change and PIN confirmation
- [ ] Socials (`socials.tsx`): social links/services and order-related states
- [ ] Marketplace (`marketplace.tsx`): SMS and social service catalogues, quotes, orders and history
- [ ] Utility bills (`utility.tsx`): airtime/data/vouchers and betting-funding flows
- [ ] Sports (`sports.tsx`): sports data screens and provider attribution/link behavior
- [ ] Flights (`flight.tsx`): flight search/booking hand-off and result states
- [ ] Admin console (`admin.tsx`): users, transactions, rates/settings, investments and service refresh tools
- [ ] Shared dialogs, PIN prompts, confirmations, snackbars/toasts, loading, offline, empty and error states

## B. Existing Android implementation to preserve and compare

- [ ] `MainActivity.kt`: map every native screen/composable and navigation destination to the web inventory above.
- [ ] `SupabaseRepository.kt`: verify auth, session refresh, dashboard, transactions, investments, beneficiaries and native API operations.
- [ ] `BiometricCredentialVault.kt`: verify opt-in credential storage, key invalidation, disable/logout behavior and recovery.
- [ ] `NativeBiometricSigner.kt`: verify device enrollment, public-key registration, challenge/signature verification and transaction authorization.
- [ ] `BidexPushNotifications.kt` and `BidexApplication.kt`: verify permission, token registration, account binding, sign-out cleanup and deep links.
- [ ] `NativeEsimScreen.kt`: compare eSIM catalogue, package, purchase, top-up and order-history UI/flows.
- [ ] `AndroidManifest.xml`: verify app links/deep links, exported components and minimum required permissions.
- [ ] `app/build.gradle.kts` and CI config: reproducible Gradle wrapper, pinned dependencies, secure build configuration and release signing.

## C. Functional parity and security gates

- [ ] Auth: sign-up, OTP expiry/resend/attempt limits, sign-in, session refresh, sign-out and password recovery.
- [ ] Dashboard: profile/balance correctness, recent activity, investment summary, refresh and offline/error handling.
- [ ] Deposits: provider initialization, reference uniqueness, pending/success/failure reconciliation, duplicate callback protection and crypto deposit sync.
- [ ] Transfers/payouts: beneficiary ownership, account resolution, PIN/biometric authorization, idempotency, status recovery and reconciliation.
- [ ] Investments: plan/rate source, create, maturity and withdrawal lifecycle; biometric withdrawal parity where supported.
- [ ] Marketplace/utilities/eSIM: server-side price verification, ownership checks, order status, cancellation/refund rules and retry safety.
- [ ] Admin: server-enforced role checks, audit trail and validation for every administrative mutation.
- [ ] External URLs: HTTPS-only and explicit host allowlists for provider/KYC/support destinations; no generic website fallback for BIDEX feature screens.
- [ ] Supabase RLS/RPC and native API authorization reviewed for every user-owned record and mutation.
- [ ] No secrets or privileged keys embedded in source, BuildConfig, logs or APK.
- [ ] Authenticated API tests, provider sandbox tests and failure/retry tests completed without live financial charges.

## D. Visual acceptance method

For each screen:
1. Capture the current web screen at a recorded viewport size and state.
2. Capture the corresponding Android screen on a named emulator/device and density.
3. Compare side-by-side: layout hierarchy, spacing, colors, typography, dimensions, icons, labels and scroll behavior.
4. Test narrow and larger Android screens, keyboard open, system bars, font scaling and dark/light behavior where the web supports it.
5. Record differences and fix them before marking the screen complete.

**Acceptance:** no BIDEX feature screen opens the website as a substitute; all required screen states have native Compose implementations; visual comparison is approved; functional and security gates pass.

## E. Priority order

1. Establish build reproducibility and map every existing Compose destination.
2. Match app shell, authentication and dashboard.
3. Match deposit, transfer, investment, history, account and security.
4. Match marketplace, socials, utilities, sports, flights and eSIM.
5. Match admin screens and shared states/dialogs.
6. Close API parity/security gaps, then run automated, emulator, physical-device and provider-sandbox tests.
7. Produce signed release APK/AAB only after release checks pass.

## F. Current evidence limitations

The repository contains native Kotlin/Compose source and an API integration audit. The audit itself records that a Gradle build, emulator/device tests, authenticated API tests and provider sandbox tests had not yet been completed at the time of that audit. Static source presence is not runtime verification. This checklist does not mark any untested feature as passed.
