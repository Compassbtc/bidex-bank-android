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

For the current implementation pass, work only on Deposit, Transfer, Investment, Marketplace, Utility and Football. The web route file `src/routes/_authenticated/flight.tsx` is actually the Swap/Exchange page, not flight booking; do not create a flight-booking screen from that misleading filename. Exchange, login/signup, profile, socials, admin and other routes are outside this six-feature pass unless explicitly requested.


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
