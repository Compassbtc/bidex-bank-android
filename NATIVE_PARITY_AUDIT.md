# BIDEX BANK Native Kotlin Parity Audit

**Target:** `Compassbtc/bidex-bank` website  
**Native repository:** `Compassbtc/bidex-bank-android.`  
**Native implementation:** Kotlin + Jetpack Compose; no WebView

## Website route inventory

| Website route | Native destination / status |
|---|---|
| `/_authenticated/home` | Native dashboard in `HomeScreen` |
| `/_authenticated/history` | Native History section in `SecondaryScreen` |
| `/_authenticated/account` | Native Account section, including account/rates tabs |
| `/_authenticated/socials` | Native Socials section/order history |
| `/_authenticated/security` | `NativeSecurityScreen` |
| `/_authenticated/deposit` | `NativeDepositScreen` |
| `/_authenticated/transfer` | `NativeTransferScreen` |
| `/_authenticated/investment` | Native fixed-deposit flow and investments in `SecondaryScreen` |
| `/_authenticated/marketplace` | `NativeMarketplaceScreen` |
| `/_authenticated/utility` | `NativeUtilityScreen` |
| `/_authenticated/flight` | `NativeExchangeScreen` (website route is the exchange page) |
| `/_authenticated/sports` | `NativeSportsScreen` |
| `/_authenticated/admin` | `AdminDashboardScreen` / admin actions |
| `/_authenticated/route` | Website authenticated layout/guard, not an additional feature page |

## Existing native components observed

- Native login and create-account flow with email OTP, password confirmation and transaction PIN setup.
- Native dashboard, account, history, social order history, security, deposits, transfer, investments, exchange, marketplace, utility, sports and admin screens.
- Supabase auth/session, repository and native API methods.
- Native biometric payment signer and encrypted opt-in login credential vault.
- Native OneSignal initialization and signed-in user identity lifecycle.
- Offline recovery screen and native voice-navigation helpers.

## Parity verification still required

This inventory is a source-code audit, not a successful build or device-test certification. Review each website page and native screen side-by-side, and verify the full feature list, controls, loading/empty/error states, navigation, keyboard behavior, transaction authorization, server responses and design details.

- [ ] Login and OTP signup visual/behavioral parity; password-reset workflow (currently links to website)
- [ ] Dashboard and home quick-action ordering, balance hiding, fixed-deposit display, recent transactions
- [ ] History filters, pagination/limits and transaction details
- [ ] Account tabs, referrals, support/contact, sign-out and rate catalog
- [ ] Security controls, biometric enrolment/revocation and password/email change
- [ ] Deposit modes, providers, payment status/recovery, crypto and wallet states
- [ ] Transfer destinations, saved recipients, rates, validation, PIN and biometric flows
- [ ] Investment creation, term/rate display, balances, maturity and withdrawal
- [ ] Marketplace categories, catalogues, order states, SMS/virtual-number and gift-card flows
- [ ] Utility provider/catalogue coverage, biller validation and purchase states
- [ ] Exchange conversion, withdrawal and authorization parity
- [ ] Sports, betting, live scores, details and refresh behavior
- [ ] Admin role gating, every admin action and its validation/error state
- [ ] Navigation, back behavior, voice commands, offline recovery, notifications and keyboard/input handling
- [ ] Android build, static analysis, emulator tests and real-device financial/biometric/push testing

## Rules

- Keep website changes out of the native repository conversion work.
- Use native Kotlin/Compose, never WebView as a replacement.
- Do not commit privileged secrets or signing credentials.
- Do not use GitHub Actions/workflows to apply code changes.
- Only mark an item complete after evidence-backed inspection/testing.