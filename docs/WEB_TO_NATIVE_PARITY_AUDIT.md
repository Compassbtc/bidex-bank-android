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
