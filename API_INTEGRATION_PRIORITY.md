# Native API Integration Priority Audit

**Audit date:** 2026-11-26  
**Target:** Native Kotlin/Jetpack Compose Android app, this repository's `main` branch only.  
**Website reference:** `Compassbtc/bidex-bank` (read-only; no web-repository edits).  
**Audit approach:** Static source comparison. No signed-in Android session was available for live API tests in this run; items below are not runtime-certified.

## Unified API contract and server evidence

- Documented endpoint: `POST https://app.bidexbank.com/api/native`, Bearer Supabase access token, JSON `{ action, data }`.
- Android caller: `SupabaseRepository.callNativeApi()` in `SupabaseRepository.kt` (lines 341–384).
- Website contract: `docs/native-api.md`; route implementation: `src/routes/api/native.ts`.
- The route verifies the token with Supabase `auth.getUser(token)`, derives user identity server-side, dispatches supported actions, and returns `{success:true,data}` or `{success:false,error}`. Unified-route responses set `Cache-Control: no-store`.
- Provider credentials stay server-side. The route delegates to authenticated server functions/RPCs and enforces feature gates/ownership where those implementations require them.
- Website tree checked during this run: `4c07bf4998788e5a7ef710f35354a80d5aeae6f3`.

### Unified action coverage matrix

| Area | Actions in server contract | Android evidence / current status |
|---|---|---|
| Exchange quote | `exchange.bidex-rate` | Integrated through `refreshExchangeBidexRate()`; balance reads and settlement remain direct Supabase REST/RPC paths. |
| Payout rates / banks / resolution | `payout.rate`, `payout.banks`, `payout.resolve-ngn-account` | Integrated and called from the native transfer/payout screen. |
| Payout dispatch | `payout.submit` | Contract action exists; no direct native caller found. Native payout flow instead invokes `transfer.bank` / `transfer.bank-biometric`, which debit and dispatch in the unified route. Confirm whether the separate action is redundant or needed before migration. |
| Bank transfer | `transfer.bank`, `transfer.bank-biometric` | Integrated; PIN and server authorization-ID paths exist. |
| Beneficiaries | `beneficiaries.list`, `beneficiaries.save`, `beneficiaries.delete` | Save is called; list is currently obtained through legacy dashboard data (a helper for action-list exists but has no screen caller); no native delete caller found. |
| BIDEX saved recipients | `recipients.list`, `recipients.delete` | Integrated and called. |
| Investments | `investment.list`, `investment.create`, `investment.create-biometric` | Create and biometric create integrated. List is supplied by legacy dashboard; list-action helper has no caller. Matured withdrawal remains legacy RPC `withdraw_investment`. |
| SMS marketplace | `marketplace.sms.services`, `marketplace.sms.price`, `marketplace.sms.create`, `marketplace.sms.poll`, `marketplace.sms.cancel` | All five actions are called from the native marketplace screen. SMS order list still uses direct authenticated REST table read. |
| Social marketplace | `marketplace.social.catalogue`, `marketplace.social.quote`, `marketplace.social.order`, `marketplace.social.refresh` | Catalogue and order are called. Quote and refresh action are not called. Social-order history is supplied by legacy dashboard data. |
| Utility | `utility.countries`, `utility.product-types`, `utility.operators`, `utility.variations`, `utility.purchase` | All five are called from native utility screen; PIN and server-authorization-ID purchase paths are present. |
| Betting | `betting.billers`, `betting.items`, `betting.quote`, `betting.purchase`, `betting.orders`, `betting.refresh` | All six actions now have native callers. Orders are displayed in `NativeBettingScreen`; `betting.refresh` reloads the server-stored status for an owned order (the website action does not contact the betting provider). Static-only; runtime tests pending. |
| eSIM | `esim.regions`, `esim.packages`, `esim.orders`, `esim.refresh`, `esim.buy`, `esim.topup-packages`, `esim.topup` | **Native caller implemented** in `NativeEsimScreen.kt`, reached from a Home E-SIM tile and `SecondaryScreen`. Region catalogue, package catalogue, owned orders, manual status refresh, owned-ICCID top-up package lookup, PIN-confirmed buy/top-up and dashboard refresh are wired. Static-only; build/device/sandbox tests remain pending. eSIM purchase contract is PIN-based and does not expose biometric authorization. |

**Static coverage finding (2026-11-26):** Native callers were found for 38 of the 44 documented unified actions after adding the seven eSIM actions and two betting-history/status callers. Six action-level gaps remain: `payout.submit` (separate caller status needs clarification), `beneficiaries.list`, `beneficiaries.delete`, `investment.list`, `marketplace.social.quote`, and `marketplace.social.refresh`. Several read operations are presently supplied by legacy dashboard/REST paths instead of their unified action. This count is static source coverage only, not runtime verification.

## Legacy endpoints and direct Supabase paths (keep separate from unified parity)

| Path / function | Native usage | Status / review need |
|---|---|---|
| `GET /api/native/v1/dashboard` | Dashboard/profile/balance, transactions, investments, beneficiary data, wallet, social orders | Legacy aggregate read; server source scopes data by authenticated user. Audit no-store, response schema and pagination before migrating. |
| `GET/POST /api/native/v1/admin` | Admin dashboard and admin actions | Legacy admin service; website handler verifies session and `has_role`. Review every action and server-side audit/authorization; native caller response/error handling still needs runtime review. |
| `GET/POST /api/native/v1/deposit` | Deposit config, rates, request creation, checkout/transfer setup, payment checks, virtual account, Bridge, crypto wallet and sync | Legacy deposit API; ownership checks visible for pending transaction references. Inspect status/recovery, no-store, idempotency, and provider reconciliation before migration. Do not test charges live. |
| `POST /api/native/v1/signup` | OTP send/verify | Legacy signup API; website source has cooldown, attempt/expiry checks and server-side account creation. Native integration is present. |
| Supabase REST `/rest/v1/rpc/set_signup_pin` | Signup PIN setup | Legacy RPC; authenticated. |
| Supabase REST `/rest/v1/rpc/referral_count` | Referral count | Legacy RPC; authenticated. |
| Supabase REST `/rest/v1/rpc/create_payment_authorization` | Server-issued payment authorization ID for native biometrics | Legacy RPC; verify purpose/detail binding, expiry, replay prevention and single-use semantics server-side. |
| Supabase Edge Function `native-biometric-payments` | Device registration, challenge creation and signature verification | Direct authenticated Edge Function. Server challenge/signature verification is present in native flow; runtime/device tests remain pending. |
| Supabase REST `/rest/v1/rpc/withdraw_investment` | Matured investment payout | Legacy RPC; ownership, maturity, PIN, replay and result reconciliation must be reviewed server-side. |
| Supabase REST `/rest/v1/rpc/exchange_currencies` and `exchange_currencies_passkey` | Exchange settlement | Legacy RPCs; cached-rate validation and authorization-ID path must remain server-enforced. |
| Supabase REST `stablecoin_balances`, `bidex_balances` | Exchange balance read | User-scoped REST reads; confirm RLS and stale/empty/error behavior. |
| Supabase REST `fx_rates` | Account and payout currency rates | Legacy read path; verify RLS and no-store. |
| Supabase REST `sms_orders` | SMS order list | Legacy read path; verify RLS, no-store and pagination. |
| Supabase REST `profiles` PATCH | Biometrics setting and email profile update | Direct authenticated write; verify RLS and consistent Auth/profile email change. |
| Supabase Auth `/auth/v1/user` PUT | Password/email update | Direct authenticated Auth API. |
| Supabase RPC `verify_pin`, `email_taken` | PIN verification and email change | Legacy RPCs; review rate limiting, error handling and RLS/security-definer behavior. |

## Auth, transport, recovery, and payment-security review

- Unified API transport in `callNativeApi()` uses a 20-second connect timeout, 60-second read timeout, Bearer token, request `Cache-Control: no-store`, and `disconnect()` in `finally`. It normalizes array results into a `result` key and propagates server errors.
- The Supabase SDK is used for sign-in/session access. Automatic token refresh behavior and refresh recovery across the manually constructed HTTP calls have **not** been device-tested in this run.
- Request cancellation is not explicitly wired to disconnect blocking HTTP calls; retry policy and duplicate-submit behavior need a focused audit. Do not automatically retry charge/purchase actions without server idempotency/reconciliation.
- The request header is not proof that every legacy endpoint's response is non-cacheable. Unified route response is documented as no-store; dashboard/admin/deposit/signup response headers and cache behavior remain to be checked.
- Safe read checks and incomplete-payment preflight functions are present in `SupabaseRepository.kt` and are exposed on the native Security screen. **They were not executed in this run.** The current preflight marks any HTTP 400/422 as a rejection; that alone does not prove a request failed at the intended validator before downstream/provider processing. Improve validator-specific evidence before treating those results as certified.
- Payment authorization must remain server-verified PIN or server-issued biometric authorization. A local biometric prompt alone is not sufficient. No live financial charges were attempted.

## Website-feature redirect / external hand-off audit

| Native code reference | Classification | Action |
|---|---|---|
| `MainActivity.kt:224` and `:1082` (`/forgot-password`) | BIDEX feature-page redirect | Outstanding. Replace with native recovery flow and safe recovery-link/session handling; do not redirect to website. |
| `MainActivity.kt` generic fallback to `https://app.bidexbank.com + pagePath` | BIDEX feature-page redirect | Still outstanding for unmatched feature titles. The newly added E-SIM route is handled natively before this fallback. Remove the fallback entirely as remaining features are implemented. |
| `MainActivity.kt:4970` Flutterwave checkout link | Intentional external payment-provider hand-off | Keep; validate/allowlist the provider URL returned by server, then reconcile status natively. |
| `MainActivity.kt:4904–4905` Bridge terms/KYC links | Intentional external identity/terms hand-off | Keep only as provider-supplied, verified URLs; refresh status natively after return. |
| `MainActivity.kt:2140`, `:2194–2204` WhatsApp, BIDEX website, Telegram, X, email, Instagram, TikTok | External support/social links | Intentional external links, not core-feature substitutes. |
| `MainActivity.kt:3065` Sportscore link | External sports-data provider link | Intentional attribution/provider link. |
| `MainActivity.kt:2777`, `:2813`, `:2865` Sportscore API requests | External sports-data API | Direct native data reads; verify rate limits, timeout, error and attribution. |
| `MainActivity.kt:732` offline reachability probe | Connectivity check | Not a feature redirect; review its timeout and cancellation. |
| `MainActivity.kt:935` login-logo remote image | Remote branding asset | Not a feature redirect. |

**No WebView was found in the inspected native source.** The redirect audit is source-level and should be repeated as new routes are added.

## Endpoint-by-endpoint test checklist (evidence required before marking complete)

- [ ] Auth/session refresh, expired-session response, sign-out, password recovery, OTP cooldown/attempt/expiry, signup PIN recovery
- [ ] Dashboard/profile, USD balance, history pagination, empty/error/offline, no-store
- [ ] Exchange balance read, fresh rate, settlement, PIN/biometric authorization, precision, reconciliation
- [ ] Deposit: create reference, NGN transfer, provider checkout, crypto wallet/sync, virtual account, pending status/recovery, duplicate callback handling (sandbox only)
- [ ] Bank payout: rate/banks/account resolution, PIN debit, biometric authorization, provider dispatch/status/recovery, beneficiary save/list/delete
- [ ] BIDEX transfer: PIN/biometric, saved recipients, ownership, outcome reconciliation
- [ ] Investments: list/create, PIN/biometric, maturity/withdrawal lifecycle, duplicate protection
- [ ] SMS: catalogue/pricing, reservation, polling, cancel/refund, ownership, idempotency
- [ ] Social: catalogue/quote/order/status refresh, refund/reconciliation, ownership
- [ ] Utility: catalogue/variations, price verification, PIN/biometric authorization, provider reconciliation/refund
- [ ] Betting: biller/items/quote, PIN/biometric, reserve/dispatch/refund/status, orders/refresh
- [ ] eSIM: regions/packages/orders/refresh/buy/top-up packages/top-up, ownership, price verification, refunds
- [ ] Admin: role-gated reads, each action, validation, server audit trail
- [ ] Push: permission state, token registration, account binding, sign-out cleanup, notification deep-link handling
- [ ] All `openUrl` / `ACTION_VIEW` destinations re-audited and classified
- [ ] Static/build tests and genuine emulator/device tests; sandbox-only payment/provider tests

## Run result and next gap

- **Completed this run:** compared Android repository API callers and legacy paths with the website contract and unified handler; classified redirects; updated this matrix with static evidence and unverified status.
- **Not completed:** authenticated read checks/preflights, provider sandbox/device/build tests, full ownership/schema audit of every delegated server function, or endpoint parity.
- **Completed this run (static source integration):** added `NativeEsimScreen.kt`, a Home E-SIM tile, and a native `SecondaryScreen` route. The screen calls all seven documented eSIM actions: region/package catalogue, owned orders, order status refresh, owned-ICCID top-up packages, buy and top-up. PIN-confirmed purchase sends the server-displayed `expectedUsd`; the backend re-reads the price and checks ownership/transaction PIN. After successful order responses, it reloads the order list and dashboard. The implementation has not been built or exercised on a device and is not marked runtime-complete.
- **Completed this run (static source integration):** the native betting screen now calls `betting.orders` to display up to 20 recent user-scoped orders and `betting.refresh` to reload the saved status of an owned order. The website's refresh action only returns the persisted status; it does not reconcile with the provider. No runtime verification has been performed.
- **Next priority:** add the social-boost quote and status-refresh callers, with an actual native boost flow if supported by the catalogue. Reconcile beneficiary list/delete and investment-list action gaps, and clarify `payout.submit` redundancy. Continue the legacy dashboard/deposit/admin migrations and remaining redirect removal. Do not mark any row verified until test evidence is captured.


## Evidence commits (2026-11-26)

- [Native eSIM screen and lifecycle actions](https://github.com/Compassbtc/bidex-bank-android./commit/1b87ebf9ea4b9bd7dfd450edf6fc8823ccb69208) — `NativeEsimScreen.kt`.
- [Home tile and native route wiring](https://github.com/Compassbtc/bidex-bank-android./commit/90303470f1a8cab462bbb0109a4520e97af37e59) — `MainActivity.kt`.
- [Native betting order history/status callers](https://github.com/Compassbtc/bidex-bank-android./commit/ba4a89b6e17d61aa81115ec28f8a650c48007597) — `NativeBettingScreen` actions.
- [Clarify saved-status reload label](https://github.com/Compassbtc/bidex-bank-android./commit/9f731a690bb408a42c3303070d7568b999da3de6) — no claim of provider reconciliation.
- [eSIM evidence and test limitations recorded](https://github.com/Compassbtc/bidex-bank-android./commit/1566dbe327d56ceff118a39f6e7cbc981cd202fa) — prior matrix revision.
- [Latest action coverage and betting parity update](https://github.com/Compassbtc/bidex-bank-android./commit/011378ecee6d5fd85e95b4ba169f224b62600c41) — current 38/44 static coverage.

The commit objects were fetched and their diffs inspected. These commits establish source changes only. No Gradle build, emulator/device test, authenticated API session, or provider sandbox test was available; do not treat the eSIM implementation or endpoint parity as verified at runtime.

## Website feature usage comparison (source-level)

| Website feature route | Website usage found | Native comparison / remaining parity work |
|---|---|---|
| `src/routes/_authenticated/home.tsx`, `history.tsx` | Profile, transactions and investments query hooks; Home reads recent transaction/investment data. | Android dashboard uses the legacy aggregate `/api/native/v1/dashboard`; verify history pagination and reconcile list-action vs dashboard data. |
| `deposit.tsx` | Reads rates/settings and calls Flutterwave verify/check/rate/initiate, virtual account, Bridge account and Solana-wallet functions; crypto sync hook. | Native legacy `/api/native/v1/deposit` provides related actions. Confirm the native route covers the full website lifecycle, provider callback reconciliation and cache policy before migrating. |
| `transfer.tsx` | Reads FX/beneficiary data, resolves accounts, calls payout-provider functions and PIN/passkey authorization RPCs. | Native `transfer.bank` / `transfer.bank-biometric` route wraps debit and provider dispatch. Audit provider outcome reconciliation, beneficiary CRUD parity and whether the separate `payout.submit` action is redundant. |
| `investment.tsx` | `subscribe_investment` and passkey variant; `withdraw_investment` and passkey variant. | Native creation (PIN/biometric) is present; matured withdrawal is PIN-only via legacy RPC. Native biometric withdrawal and lifecycle parity remain unverified. |
| `marketplace.tsx` | Authenticated server functions for SMS catalogue/pricing/create/poll/cancel and social catalogue/order; order-history reads. | Native SMS actions are integrated; SMS history is a direct REST read. Social quote/refresh actions and status history need parity work. |
| `utility.tsx` | VTpass catalogue/variation/purchase server functions, PIN and passkey authorization flows, price validation. | Native unified actions for countries/product types/operators/variations/purchase are called; confirm server price reconciliation and outcome/refund recovery. |
| `sports.tsx` | Live-score view plus betting feature flows. Betting server functions support biller/items/quote/purchase/orders/refresh. | Native live-score fetch is direct Sportscore API; betting calls billers/items/quote/purchase, but native order history and refresh action callers are missing. |
| `flight.tsx` | Exchange balances, fresh quote and exchange RPC; withdrawal UI explicitly reports that withdrawal is not connected to a live payout service. | Native exchange reads/settlement are present; do not treat the exchange-withdrawal UI as a completed live feature. |
| `security.tsx` | Supabase Auth update flows, PIN RPC, email checks, native biometric/passkey handling and profile updates. | Native security code uses equivalent direct Auth/RPC/Edge Function paths; review session refresh, email/profile consistency and biometric device lifecycle. |
| `admin.tsx` | Role-gated admin data and actions through Supabase/admin server functions/RPCs. | Android uses the legacy `/api/native/v1/admin`; its authorization and each action need full verification, not just static route presence. |
| eSIM server functions | `src/lib/esim.functions.ts` exposes regions, packages, owned orders, refresh, buy and top-up actions. No dedicated eSIM route file was found in the current website route tree. | Unified server API exposes all seven eSIM actions, but Android has no native eSIM screen or caller. |

This is a static comparison of route/function source, not a functional parity or security certification. Delegated server-function validation, database/RPC policies and provider sandbox behavior still require separate verification.
