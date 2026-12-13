# BIDEX native Android parity — six requested features

Audit basis: current web and native default branches inspected on 2026-12-13.

- Web source: `Compassbtc/bidex-bank`
- Native source: `Compassbtc/bidex-bank-android.`
- Native implementation: Kotlin + Jetpack Compose (not WebView).
- Scope requested: **Deposit, Transfer, Investment, Marketplace, Utility, Football**.
- Do not spend this migration pass implementing unrelated tabs or admin features.

## Source mapping and implementation found

| Requested feature | Web source | Native implementation | Current source-level coverage |
|---|---|---|---|
| Deposit | `src/routes/_authenticated/deposit.tsx` | `NativeDepositScreen` | Fiat/NGN bank-account flow, crypto wallet flow, deposit config/rates and refresh handling are present. |
| Transfer | `src/routes/_authenticated/transfer.tsx` | `NativeTransferScreen` | BIDEX internal transfer, international/local bank payout, currency/rate/bank lookup, beneficiary save/remove and PIN/biometric authorization are present. |
| Investment | `src/routes/_authenticated/investment.tsx` | Investment branch in `SecondaryScreen` | 90/180/365-day fixed deposits, configured annual ROI, minimum amount, PIN/biometric subscription and maturity/withdrawal flow are present. |
| Marketplace | `src/routes/_authenticated/marketplace.tsx` | `NativeMarketplaceScreen` | Social-account catalogue/purchase/history and temporary SMS number rental, polling, cancellation and PIN authorization are present. |
| Utility | `src/routes/_authenticated/utility.tsx` | `NativeUtilityScreen` | Country/network/service catalogue, airtime/data product selection and PIN-authorized purchase are present. |
| Football | `src/routes/_authenticated/sports.tsx` | `NativeSportsScreen` + `NativeBettingScreen` | Betting and live-score tabs, match details and refresh/polling are present. The Home quick action labelled Football routes internally to the Sports destination. |
| Authentication | `src/routes/auth.tsx` | `LoginScreen` + `SupabaseRepository` | Email/password login, remember-email, Android biometric sign-in, signup OTP, transaction PIN setup, password recovery, and optional referral code are present. Native biometric credentials replace browser WebAuthn in the Android app. |

These findings establish that the six native screens/features exist in source. They do **not** establish exact visual parity, provider success, or installed-app correctness.

## Backend integration to preserve

The native `SupabaseRepository.kt` already exposes the corresponding operations, including:

- `loadDepositConfig`, `depositAction`, `depositHttp`
- `loadPayoutCurrencies`, `loadNativePayoutBanks`, `loadNativePayoutRate`, `submitBankPayout`, `internalTransfer`
- `listNativeInvestments`, `loadInvestmentRoi`, `subscribeInvestment`, `subscribeInvestmentBiometric`, `withdrawInvestment`
- `listNativeSmsServices`, `listNativeSocialCatalogue`, `loadSmsOrders`
- `listNativeUtilityCountries`, `callNativeApi`
- Football live-score retrieval is currently performed by the native screen against the SportScore public widget/API endpoints; match detail is fetched when a match is selected.

Keep payment authorization server-side. Do not add a Supabase service-role key to the Android app. Preserve transaction PIN and biometric/passkey authorization paths.

## Parity work still required for these six features

1. Compare each current web screen and native screen side-by-side at the same viewport and device density.
2. Match every field, selector, tab, label, helper text, button, fee/rate preview, spacing, typography, colors, loading/empty/error/success state.
3. Verify every provider action and return path using a safe test account; do not make live financial purchases merely to test UI.
4. Verify balances, transactions, investments, saved beneficiaries, orders and utility purchases refresh correctly after success or pending results.
5. Verify PIN and enabled biometric authorization paths, including incorrect PIN and cancellation.
6. Run Android compile/lint checks, install the resulting APK, and exercise all six features on a device.

## Build and completion status

- Source-level implementations for all six requested features are present in the current native `main` branch.
- Native password recovery is also present in source, but its email/deep-link flow still requires the Supabase redirect allowlist entry `bidex://reset-password`, configured Auth email delivery/SMTP, and installed-device testing.
- No successful latest Codemagic build or installed-APK test result is available in this audit. A source commit is not a build result.
- Do not mark the six-feature migration complete until the above parity checks and device tests pass.

## Scope boundary

For the current implementation pass, work only on Deposit, Transfer, Investment, Marketplace, Utility, Football and Authentication. The web route file `src/routes/_authenticated/flight.tsx` is actually the Swap/Exchange page, not flight booking; do not create a flight-booking screen from that misleading filename. Exchange, login/signup, profile, socials, admin and other routes are outside this six-feature pass unless explicitly requested.


## Six-feature implementation pass — 2026-12-13

The following source changes were committed to the native Android repository:

- Football fixture retrieval now follows the web app's SportScore query strategy: three status/date feeds (today's live matches, today's finished matches, and yesterday's finished matches) using the Africa/Lagos calendar date. This replaces the prior 91-date sweep.
- Football fixture refresh now runs every 30 seconds, matching the web app's refresh cadence.
- Football match detail refresh now repeats every 30 seconds while a match is open.
- Football screen now exposes Live and Results views, a team/competition search field, and competition grouping.
- Investment maturity withdrawal now offers native biometric authorization when biometrics are enabled, in addition to the existing transaction-PIN withdrawal. The biometric path creates and signs a payment authorization, then invokes the existing `withdraw_investment_passkey` Supabase RPC with the signed authorization ID.
- Transfer refresh failure copy corrected to a transfer/account-specific message.

Relevant native commits:

- Football fixtures/feed parity: `accf21d6f622e7dd707fddacc3e347e19910233f`
- Investment biometric withdrawal repository flow: `d47d33e1523400d5a721275fdb7d5432b551e36e`
- Investment biometric withdrawal UI: `941aa80f41fa6851fd502457ff52751f478d3acf`
- Football match detail polling: `bc90a4dd0f9650199880179d6131f5e0815e7482`
- Football results/search/competition grouping: `7f995c000af98511fe824384f4cda53a182a43cf`
- Transfer refresh message correction: `d38fea3ddbd1207e12883ce9bd756ea29523fe51`

### Remaining verification

These are source commits only. No GitHub Actions run was associated with the latest commit, and no Codemagic build or installed APK test has been performed in this pass. The six screens still require a compile check, installed-device testing, and detailed comparison of the remaining UI states and provider flows. Do not call the migration complete until those checks pass.

- Football feed Kotlin compile-safety correction (avoid shadowing the `error` state variable): `18b93777dbe8a49a2c6ff493aeab20285e1623f4`.


## Authentication parity pass — 2026-12-13

Compared the native `LoginScreen` and `SupabaseRepository.completeSignup` flow with the current web `src/routes/auth.tsx` implementation.

Committed native updates:

- Keep the BIDEX authentication logo visible on both LOGIN and CREATE ACCOUNT tabs, matching the web page's shared logo placement.
- Load the same `/login-logo-green.svg` asset from `https://web.bidexmobileapp.com`; added Coil SVG decoding support so the native image loader can render the SVG asset.
- Updated the native authentication web-link helper and offline reachability probe to use the current production web-app domain, `https://web.bidexmobileapp.com`, rather than the older `app.bidexbank.com` host.
- Added the optional referral-code field to native registration and pass it through signup completion. After PIN setup, the native repository calls the existing authenticated `apply_referral` RPC using the same `_code` argument used by the web registration flow. Referral failure remains non-blocking, matching the web flow's behavior.

Relevant commits:

- Native auth logo/domain/referral UI: `142a3bf9a8da524c64b4aa1da1f2ffe1015bb95f`
- Native signup referral RPC: `a936a63bc8ba811a05aecc9a20ec751fa5d94dd6`
- Coil SVG image rendering: `72bfce04d30382a7f0e0b8db4d9517c7a383391f`
- Coil SVG dependency: `2e408eb908559e0d4270e2c2ee234634b7f90331`

### Authentication verification still required

- Verify the production SVG asset loads in the native app on a real Android device.
- Verify email/password login, remember-email on/off, biometric login, signup OTP resend/change-details, referral application, and password-recovery deep link with a test account.
- The native and web authentication implementations are intentionally not identical internally: Android uses the native biometric credential vault and Android biometric prompt, while the web app uses WebAuthn/passkeys. The user-visible flow should remain equivalent.

These are source changes and static comparisons only. No Gradle build, APK installation, or device test has been performed for these latest commits.


## Utility catalogue parity correction — 2026-12-13

Compared the native `NativeUtilityScreen` catalogue-selection logic with the web `utility.tsx` query defaults.

- Native service-type selection now prefers Mobile Data on the DATA tab and airtime/top-up/recharge on the AIRTIME tab, without silently falling back to an unrelated first service.
- Native network selection now defaults to MTN when available and otherwise leaves the selection empty, matching the web behavior.
- Native data-plan default now uses the web app's 11GB weekly data / NGN 3,500 11GB weekly matching rule. Airtime continues to prefer the flexible-amount variation. If the preferred variation is unavailable, the user selects a plan instead of the app silently choosing a different one.
- Added a catalogue retry action and retry-state propagation across country, service, network and plan lookups.

Commit: `058c5e6a7892ff261ba55196fc499fc483b58131`.

This is a source-level parity correction. Provider catalogue responses and purchase flows still require test-account verification, and no Gradle build or installed-device test has been completed.


## Marketplace catalogue parity correction — 2026-12-13

Compared native marketplace catalogue initialization with the web marketplace route.

- Native marketplace now applies the web app's removed-social-package name filter before presenting the social catalogue.
- Native marketplace no longer silently preselects WhatsApp or the first SMS service; it keeps the service empty until the user chooses one, matching the web form's initial state.
- Native marketplace no longer silently preselects Instagram or the first social package; it preserves a still-valid explicit selection and clears a selection that is no longer present.

Commit: `5ea8206be1c993889df490c848e7d4fc68a2190b`.

The catalogue data, order refresh/polling, cancellation, purchase, and biometric authorization paths still need provider-backed verification with a safe test account.


## Marketplace retry handling — 2026-12-13

Added a native retry action for failed marketplace catalogue/order-history loads. This gives the user a recovery path when the SMS catalogue, social catalogue or SMS order list cannot be retrieved on the first attempt.

Commit: `e911303cea64f0059407f44f6d11c853058012d9`.

Provider-backed catalogue and purchase behavior remains unverified without a safe test account and device run.


## Authentication form controls — 2026-12-13

Added show/hide controls for the native registration password, confirmation password, transaction PIN and confirmation PIN fields, matching the visibility controls offered by the web registration form.

Commit: `eb2a016117b0ed5f54b9ad2ed37aabc231e53730`.


## Deposit and transfer recovery states — 2026-12-13

- Deposit configuration loading now has a retry action when the configured currency list cannot be loaded.
- Global bank payout currency loading now has a retry action when the configured withdrawal currencies cannot be loaded.

Commits:

- Deposit configuration retry: `83ce5f93846a4109cc3f436bf31286357c990bb1`
- Bank payout currency retry: `cfcf933554523b0e569d1a14dd83250090403512`

These controls cover transient catalogue/configuration failures. They do not replace end-to-end testing of bank providers, FX quotes, or deposit confirmations.


## Transfer currency ordering — 2026-12-13

The native bank-payout currency selector now prioritizes USD, EUR, GBP and NGN in the same order as the web transfer screen, followed by the other admin-enabled withdrawal currencies.

Commit: `b4ba760c85cfca570944acd997a5f933b823ef2a`.


## Marketplace order refresh cadence — 2026-12-13

The native marketplace now refreshes SMS order history every five seconds and polls an active SMS verification order every three seconds, matching the web app's respective order-history and active-order refresh intervals.

Commit: `ef8c45ba7fa20c8b8c88d0150a9ebba7c4ad9930`.
