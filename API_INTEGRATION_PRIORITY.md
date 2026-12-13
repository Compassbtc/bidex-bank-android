# Native API Integration Priority Audit

**Audit date:** 2026-11-27  
**Target:** Native Kotlin/Jetpack Compose Android app, this repository's `main` branch only.  
**Website reference:** `Compassbtc/bidex-bank` (read-only; no web-repository edits).  
**Audit approach:** Static source comparison. No signed-in Android session was available for live API tests in this run; items below are not runtime-certified.

## Unified API contract and server evidence

- Documented endpoint: `POST https://app.bidexbank.com/api/native`, Bearer Supabase access token, JSON `{ action, data }`.
- Android caller: `SupabaseRepository.callNativeApi()` in `SupabaseRepository.kt` (lines 341–384).
- Website contract: `docs/native-api.md`; route implementation: `src/routes/api/native.ts`.
- The route verifies the token with Supabase `auth.getUser(token)`, derives user identity server-side, dispatches supported actions, and returns `{success:true,data}` or `{success:false,error}`. Unified-route responses set `Cache-Control: no-store`.
- Provider credentials stay server-side. The route delegates to authenticated server functions/RPCs and enforces feature gates/ownership where those implementations require them.
- Website tree checked during this run: `864fc96af7cbc594154024cd085ff98bba9cfe3f`.

### Unified action coverage matrix

| Area | Actions in server contract | Android evidence / current status |
|---|---|---|
| Exchange quote | `exchange.bidex-rate` | Integrated through `refreshExchangeBidexRate()`; balance reads and settlement remain direct Supabase REST/RPC paths. |
| Payout rates / banks / resolution | `payout.rate`, `payout.banks`, `payout.resolve-ngn-account` | Integrated and called from the native transfer/payout screen. |
| Payout dispatch | `payout.submit` | Contract action exists; no direct native caller found. Native payout flow instead invokes `transfer.bank` / `transfer.bank-biometric`, which debit and dispatch in the unified route. Confirm whether the separate action is redundant or needed before migration. |
| Bank transfer | `transfer.bank`, `transfer.bank-biometric` | Integrated; PIN and server authorization-ID paths exist. |
| Beneficiaries | `beneficiaries.list`, `beneficiaries.save`, `beneficiaries.delete` | All three actions now have native callers. `loadDashboard()` concurrently requests the user-scoped unified list and prefers it over the legacy aggregate; if the unified read fails, it retains the legacy dashboard list. The Transfer screen exposes confirmed deletion through `beneficiaries.delete`. Static only; authenticated read/delete tests pending. |
| BIDEX saved recipients | `recipients.list`, `recipients.delete` | Integrated and called. |
| Investments | `investment.list`, `investment.create`, `investment.create-biometric` | All three actions now have native callers. `loadDashboard()` concurrently requests the user-scoped unified list and prefers it over the legacy aggregate, with legacy fallback on read failure. Creation PIN/biometric actions remain integrated; matured withdrawal is still legacy RPC `withdraw_investment` and native biometric withdrawal parity is missing. |
| SMS marketplace | `marketplace.sms.services`, `marketplace.sms.price`, `marketplace.sms.create`, `marketplace.sms.poll`, `marketplace.sms.cancel` | All five actions are called from the native marketplace screen. SMS order list still uses direct authenticated REST table read. |
| Social marketplace | `marketplace.social.catalogue`, `marketplace.social.quote`, `marketplace.social.order`, `marketplace.social.refresh` | Catalogue and account-log order are called. The current website Marketplace route uses account logs and does not call the boost quote or status-refresh helpers. `marketplace.social.quote` has no current website-screen use. **Do not wire `marketplace.social.refresh` yet:** its server helper reads/updates by order ID without an explicit authenticated-user ownership predicate; see security findings below. |
| Utility | `utility.countries`, `utility.product-types`, `utility.operators`, `utility.variations`, `utility.purchase` | All five are called from native utility screen; PIN and server-authorization-ID purchase paths are present. |
| Betting | `betting.billers`, `betting.items`, `betting.quote`, `betting.purchase`, `betting.orders`, `betting.refresh` | All six actions now have native callers. Orders are displayed in `NativeBettingScreen`; `betting.refresh` reloads the server-stored status for an owned order (the website action does not contact the betting provider). Static-only; runtime tests pending. |
| eSIM | `esim.regions`, `esim.packages`, `esim.orders`, `esim.refresh`, `esim.buy`, `esim.topup-packages`, `esim.topup` | **Native caller implemented** in `NativeEsimScreen.kt`, reached from a Home E-SIM tile and `SecondaryScreen`. Region catalogue, package catalogue, owned orders, manual status refresh, owned-ICCID top-up package lookup, PIN-confirmed buy/top-up and dashboard refresh are wired. Static-only; build/device/sandbox tests remain pending. eSIM purchase contract is PIN-based and does not expose biometric authorization. |

**Static coverage finding (2026-11-27):** Native source contains callers for 41 of the 44 documented unified actions. The remaining three action-level gaps are `payout.submit` (separate pending-payout dispatch/recovery path; do not retry automatically until provider idempotency/reconciliation is verified), `marketplace.social.quote` (boost quote action not used by the current website Marketplace route), and `marketplace.social.refresh` (not safe to call from Android until the server-side ownership gap is fixed). This is static source coverage only, not runtime verification.

## Legacy endpoints and direct Supabase paths (keep separate from unified parity)

| Path / function | Native usage | Status / review need |
|---|---|---|
| `GET /api/native/v1/dashboard` | Dashboard/profile/balance, transactions, wallet and social orders; legacy investments/beneficiaries retained as fallback | Server source scopes data by authenticated user and limits transactions/investments/beneficiaries/social orders. Android now prefers unified `investment.list` and `beneficiaries.list` when those calls succeed. The dashboard response itself still lacks an explicit `Cache-Control: no-store` header; Android sends request-side `Cache-Control: no-store`. History is capped at 50 rows with no cursor pagination. |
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
- Android now sends request-side `Cache-Control: no-store` on authenticated legacy REST/RPC, dashboard, admin and deposit requests (and OTP signup). This is defense-in-depth only: the legacy dashboard/admin/deposit/signup server handlers still do not emit explicit `Cache-Control: no-store` response headers. The unified route does.
- Safe read checks and incomplete-payment preflight functions are present in `SupabaseRepository.kt` and are exposed on the native Security screen. **They were not executed in this run.** The current preflight marks any HTTP 400/422 as a rejection; that alone does not prove a request failed at the intended validator before downstream/provider processing. Improve validator-specific evidence before treating those results as certified.
- Payment authorization must remain server-verified PIN or server-issued biometric authorization. A local biometric prompt alone is not sufficient. No live financial charges were attempted.
- Server ownership evidence: unified `beneficiaries.list` and `beneficiaries.delete` filter by the verified `auth.user.id`; `investment.list` does the same. eSIM refresh/top-up ownership checks and betting order/refresh queries include the verified user ID. Payout provider helpers verify that the pending `transfer_bank` transaction belongs to `context.userId` before dispatch.
- **High-priority website-side security blocker (web repository intentionally unchanged):** `syncSocialOrderStatus` in `src/lib/activestore.functions.ts` loads `social_orders` using only `.eq("id", data.orderId)` and later updates through `supabaseAdmin` using only `.eq("id", ord.id)`. It does not explicitly check `ord.user_id === context.userId` or scope the update by owner. Because the unified route exposes `marketplace.social.refresh`, do not add a native caller until the web handler is fixed and ownership tests pass.
- SMS `pollSmsOrder` and `cancelSmsOrder` similarly query by order ID without an explicit `user_id` predicate; they use the authenticated Supabase client and RPCs, so isolation depends on RLS and the security of `store_set_code` / `store_refund`. Those policies/functions have not been inspected or runtime-tested in this run.
- `payout.submit` is not a native caller today. Both Flutterwave and Bridge dispatch helpers check transaction ownership, type and pending status and return an existing provider reference when already stored. Bridge currently generates a fresh random Idempotency-Key for each provider POST; a retry after provider acceptance but before metadata persistence may not be deduplicated. Do not auto-retry payout dispatch without provider reconciliation or a stable idempotency key.
- The current website Marketplace route uses social account-log catalogue/order flows; it does not call `quoteSocialBoost` or `syncSocialOrderStatus`. Keep the quote action classified as contract-exposed but not current website-used.

## Website-feature redirect / external hand-off audit

| Native code reference | Classification | Action |
|---|---|---|
| `MainActivity.kt:226` and `:1086` (`/forgot-password`) | BIDEX feature-page redirect | Outstanding. Replace with native Supabase password-recovery flow and safe recovery-link/session handling; do not redirect to website. |
| `MainActivity.kt:913` (`openWeb`) and `:2230` (generic `pagePath` fallback) | BIDEX feature-page redirects | Outstanding. The generic fallback still opens `https://app.bidexbank.com` for unmatched feature titles. Remove it as native routes are completed; the eSIM route is handled natively before this fallback. |
| `MainActivity.kt:5080` Flutterwave checkout link | Intentional external payment-provider hand-off | Keep; validate/allowlist the HTTPS provider URL returned by the server, then reconcile payment status natively. |
| `MainActivity.kt:5014–5015` Bridge terms/KYC links | Intentional external identity/terms hand-off | Keep only as provider-supplied HTTPS URLs with an explicit host allowlist; refresh verification status natively after return. |
| `MainActivity.kt:4795–4796` `openUrl(url)` helper | External hand-off wrapper | Used for Bridge terms/KYC and Flutterwave checkout. It currently accepts arbitrary URI strings; enforce HTTPS and an explicit provider-host allowlist before launching `ACTION_VIEW`. |
| `MainActivity.kt:2146`, `:2200–2206` WhatsApp, BIDEX website, Telegram, X, email, Instagram, TikTok | External support/social links | Intentional external links, not core-feature substitutes. Validate schemes/hosts before opening dynamic `url` values. |
| `MainActivity.kt:3124` Sportscore link | External sports-data provider link | Intentional provider/attribution link. |
| `MainActivity.kt:2836`, `:2872`, `:2924` Sportscore API requests | External sports-data API | Direct native data reads; timeout, rate-limit/backoff, cancellation and attribution remain to be verified. |
| `MainActivity.kt:736` offline reachability probe | Connectivity check | Not a feature redirect; timeout/cancellation remain to be reviewed. |
| `MainActivity.kt:939` login-logo remote image | Remote branding asset | Not a feature redirect. |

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

- **Completed this run (2026-11-27):** re-inventoried the Android source at `main` head `b26f9914b5121f4d9ddd4372fc35cef6f23c5665`, compared all 44 documented action strings against native callers, re-read the current website API contract/handler and feature implementations, and inventoried all native `ACTION_VIEW` / `openUrl` / website-fallback references.
- **Completed this run (static source integration):** `loadDashboard()` now concurrently requests `investment.list` and `beneficiaries.list` and prefers those verified-user-scoped results over the legacy aggregate values. If either unified read fails or returns an unreadable payload, that list falls back to the legacy dashboard response rather than failing the whole dashboard.
- **Completed this run (static source integration):** added `beneficiaries.delete` through `SupabaseRepository.deleteNativeBeneficiary()` with UUID validation, a confirmation dialog, busy-state protection and dashboard refresh after success. The server route scopes deletion by verified user ID.
- **Completed this run (transport hardening):** Android now sends request-side `Cache-Control: no-store` for authenticated legacy API/REST/RPC requests and OTP signup. Legacy server responses still lack explicit no-store headers; this client header is not a substitute for a server fix.
- **Static source check:** 41 of 44 documented unified actions have native call sites. Remaining: `payout.submit` (recovery/dispatch semantics need an explicit safe flow), `marketplace.social.quote` (not used by current website Marketplace route), and `marketplace.social.refresh` (blocked by the website helper's missing explicit ownership check). No WebView was found. Website feature redirects remain for password recovery and unmatched feature titles.
- **Security finding:** website `syncSocialOrderStatus` reads and updates social orders by ID without explicitly verifying ownership. This web-repository finding is documented only; the website repository was not changed. SMS poll/cancel also rely on RLS/RPC isolation rather than an explicit user-ID predicate in the helper and need policy verification.
- **Not completed:** authenticated read-only API tests, safe payment preflights, provider sandbox tests, Gradle build, emulator/device tests, full delegated RPC/RLS review, and endpoint parity. No live financial charges were performed.
- **Build limitation:** the Android repository tree has no Gradle wrapper; the environment has no system Gradle, and a direct Git clone attempt failed because GitHub DNS/network access was unavailable. Therefore no compile or device-test result is claimed.
- **Next priority:** resolve the social-refresh ownership blocker in the website backend through the separately authorized web-repository workflow before adding a native refresh caller. Continue native password-recovery implementation and remove the generic BIDEX feature-route fallback; then address legacy dashboard/deposit/admin endpoint parity and investment biometric withdrawal. Do not mark any item runtime-verified until tests pass.

## Evidence commits (2026-11-27)

- [Native eSIM screen and lifecycle actions](https://github.com/Compassbtc/bidex-bank-android./commit/1b87ebf9ea4b9bd7dfd450edf6fc8823ccb69208) — `NativeEsimScreen.kt`.
- [Home tile and native route wiring](https://github.com/Compassbtc/bidex-bank-android./commit/90303470f1a8cab462bbb0109a4520e97af37e59) — `MainActivity.kt`.
- [Native betting order history/status callers](https://github.com/Compassbtc/bidex-bank-android./commit/ba4a89b6e17d61aa81115ec28f8a650c48007597) — `NativeBettingScreen` actions.
- [Clarify saved-status reload label](https://github.com/Compassbtc/bidex-bank-android./commit/9f731a690bb408a42c3303070d7568b999da3de6) — no claim of provider reconciliation.
- [eSIM evidence and test limitations recorded](https://github.com/Compassbtc/bidex-bank-android./commit/1566dbe327d56ceff118a39f6e7cbc981cd202fa) — prior matrix revision.
- [Latest action coverage and betting parity update](https://github.com/Compassbtc/bidex-bank-android./commit/011378ecee6d5fd85e95b4ba169f224b62600c41) — prior 38/44 static coverage before beneficiary/investment list and beneficiary-delete wiring.
- [API matrix and server ownership/redirect audit](https://github.com/Compassbtc/bidex-bank-android./commit/149e5c6077d04ebbbe0ebde9ecfd7c0824818f5a) — 41/44 static coverage, no-store request hardening and social-refresh ownership blocker.
- [Native unified investment/beneficiary lists and beneficiary deletion](https://github.com/Compassbtc/bidex-bank-android./commit/b26f9914b5121f4d9ddd4372fc35cef6f23c5665) — static source integration; not build/device verified.

The commit objects were fetched and their diffs inspected. These commits establish source changes only. No Gradle build, emulator/device test, authenticated API session, or provider sandbox test was available; do not treat the eSIM implementation or endpoint parity as verified at runtime.

## Website feature usage comparison (source-level)

| Website feature route | Website usage found | Native comparison / remaining parity work |
|---|---|---|
| `src/routes/_authenticated/home.tsx`, `history.tsx` | Profile, transactions and investments query hooks; Home reads recent transaction/investment data. | Android still uses legacy dashboard for profile, transactions, wallet and social orders; it now prefers unified `investment.list` and `beneficiaries.list`. Dashboard history remains capped at 50 rows without cursor pagination. |
| `deposit.tsx` | Reads rates/settings and calls Flutterwave verify/check/rate/initiate, virtual account, Bridge account and Solana-wallet functions; crypto sync hook. | Native legacy `/api/native/v1/deposit` provides related actions. Confirm the native route covers the full website lifecycle, provider callback reconciliation and cache policy before migrating. |
| `transfer.tsx` | Reads FX/beneficiary data, resolves accounts, calls payout-provider functions and PIN/passkey authorization RPCs. | Native bank transfer uses `transfer.bank` / `transfer.bank-biometric`; beneficiary list/save/delete are now wired. `payout.submit` remains without a native recovery caller. Provider dispatch idempotency/reconciliation still needs verification. |
| `investment.tsx` | `subscribe_investment` and passkey variant; `withdraw_investment` and passkey variant. | Native list/create/create-biometric actions are integrated. Matured withdrawal remains PIN-only through legacy `withdraw_investment`; website biometric withdrawal parity is missing. |
| `marketplace.tsx` | SMS catalogue/pricing/create/poll/cancel; social account-log catalogue/order and order-history reads. Current route does not use social boost quote or social refresh helpers. | Native SMS actions are integrated; SMS history remains direct REST. Social account-log catalogue/order is integrated. Do not call social refresh until server ownership is fixed; quote remains contract-exposed but not website-route-used. |
| `utility.tsx` | VTpass catalogue/variation/purchase server functions, PIN and passkey authorization flows, price validation. | Native unified actions for countries/product types/operators/variations/purchase are called; confirm server price reconciliation and outcome/refund recovery. |
| `sports.tsx` | Live-score view plus betting biller/items/quote/purchase/orders/refresh server functions. | Native live-score fetch is direct Sportscore API; all six documented betting actions now have native callers. Refresh currently returns the persisted server status; provider reconciliation semantics remain limited. |
| `flight.tsx` | Exchange balances, fresh quote and exchange RPC; withdrawal UI explicitly reports that withdrawal is not connected to a live payout service. | Native exchange reads/settlement are present; do not treat the exchange-withdrawal UI as a completed live feature. |
| `security.tsx` | Supabase Auth update flows, PIN RPC, email checks, native biometric/passkey handling and profile updates. | Native security code uses equivalent direct Auth/RPC/Edge Function paths; review session refresh, email/profile consistency and biometric device lifecycle. |
| `admin.tsx` | Role-gated admin data and actions through Supabase/admin server functions/RPCs. | Android uses the legacy `/api/native/v1/admin`; its authorization and each action need full verification, not just static route presence. |
| eSIM server functions | `src/lib/esim.functions.ts` exposes regions, packages, owned orders, refresh, buy and top-up actions. | All seven actions are wired to `NativeEsimScreen.kt`, Home navigation and `SecondaryScreen`. PIN purchase/top-up, owned-order refresh and top-up ICCID ownership checks are present in the server functions. Static-only; build/device/sandbox verification remains pending. |

This is a static comparison of route/function source, not a functional parity or security certification. Delegated server-function validation, database/RPC policies and provider sandbox behavior still require separate verification.


## 2026-11-28 API-contract and redirect audit delta

**Sources read (read-only):** Android `main` at `1cec7ad611a2d4cda1451f8946a75d2700bbba33`; website `main` tree at `864fc96af7cbc594154024cd085ff98bba9cfe3f`; `docs/native-api.md`; unified `src/routes/api/native.ts`; legacy `dashboard.ts`, `admin.ts`, `deposit.ts`, and `signup.ts`; native repository and screen call sites. No web-repository write was made.

### Unified-action coverage re-count

- The server contract exposes 44 actions. The Android source has **41 feature call paths**. The three missing feature integrations remain `payout.submit` (its name appears only in the safe-incomplete-payload preflight, not a payout-dispatch/recovery caller), `marketplace.social.quote`, and `marketplace.social.refresh`.
- The dispatcher verifies the bearer token via `supabase.auth.getUser(token)`, derives the user, and its `reply()` function sets `Cache-Control: no-store`. Unsupported actions return 404. Its catch-all maps thrown errors to HTTP 400, so client retry logic must not interpret 400 as proof of validation failure or automatically repeat provider/debit operations.
- Server-function context propagation when the dispatcher invokes wrapped functions through `call(fn, data)` has not been demonstrated by a native authenticated session test. Treat context-dependent actions as static-only until read-only endpoint tests establish that the verified bearer request context reaches each wrapped function.

### Legacy route response-cache and auth findings

- The legacy dashboard, admin, deposit, and signup handlers inspected on website main do **not** set explicit `Cache-Control: no-store` on their JSON responses. Android sets request-side no-store, which is not equivalent. This remains a web-server gap; no web change was made.
- Dashboard server handler derives the user from verified token claims and scopes profile, transactions, investments, beneficiaries, wallet, and social-order reads to that user. History is limited to 50 transactions, without pagination/cursor. Server response no-store is outstanding.
- Admin GET/POST re-checks `has_role(..., 'admin')`; action payloads have local validation. Admin reads are capped (500 profiles / 300 transaction and investment rows) but response no-store and RPC-level audit/authorization evidence remain unverified.
- Deposit handler derives user ID from verified claims and checks pending transaction ownership for checkout, NGN-transfer, and verify/check-payment references. It does not emit response no-store. Provider reconciliation, RPC idempotency, and sandbox tests remain unverified.
- Signup `send`/ `verify` uses server-side OTP hash, 10-minute expiry, attempt limit (5), and 60-second cooldown lookup. The cooldown is a non-atomic read/upsert sequence; concurrency/rate-limit behavior is not verified. Response no-store and race-safe throttling remain server-side gaps.

### Deposit API parity blocker (priority)

- Android's native deposit screen still calls legacy `start_checkout` for the Flutterwave card/foreign-currency path and attempts to open the returned `link`.
- The current website legacy deposit API handler explicitly retires `start_checkout` with HTTP 410 and message “Use the BIDEX v4 card checkout to continue this deposit.” The current website deposit screen itself uses `payWithFlutterwave` (Flutterwave Inline V3) and a client-side payment callback/reconciliation flow. This is a contract/implementation mismatch; **native Flutterwave card/Apple Pay deposit is not verified or integrated**. The Android path is expected to fail at this action unless a compatible server contract/provider flow is added. Do not attempt a live charge to test it.
- No safe native server API for card/Apple Pay initiation was found in the documented 44-action unified contract. Do not add raw card collection, expose provider secrets, or use a BIDEX website/WebView redirect as a workaround. Requires an explicitly approved server-side/native-provider integration and reconciliation design.

### Redirect audit correction and current inventory

- The current `MainActivity.kt` has two BIDEX feature-page redirects to `https://app.bidexbank.com/forgot-password`: voice navigation (around line 300) and the LoginScreen link (around line 1166). The `LoginScreen.openWeb()` helper is used for that password-recovery link. Native Supabase recovery and deep-link completion are not implemented.
- **Correction to the prior matrix entry:** the generic `pagePath` / unmatched-feature website fallback previously described is not present in the current MainActivity source. The current secondary-screen switch contains native feature screens; no generic pagePath fallback was found in this audit.
- Other `ACTION_VIEW` usages: hard-coded WhatsApp/support/social/website links; Sportscore attribution/provider link; dynamic Bridge terms/KYC URLs; and the Flutterwave checkout-link code path (currently blocked by the legacy 410 response). These are external hand-offs, not BIDEX feature routes. The shared `openUrl(url)` helper currently parses and launches arbitrary URL strings without HTTPS/host validation; allowlist Bridge/checkout destinations before retaining dynamic links.
- Connectivity probe and remote login-logo asset are not feature redirects. No WebView was found.

### Test status and next work

- **Static inspection only:** the action inventory, dispatcher contract, legacy route cache/auth behavior, native deposit checkout mismatch, and current redirect inventory above were inspected. No authenticated read-only API call, safe preflight, provider sandbox, Gradle build, emulator/device test, or financial charge was run in this audit. No item is certified runtime-complete.
- **Next API gap:** native deposit/card checkout contract mismatch (`start_checkout` is 410). Follow this with a native password-recovery flow (remove the two forgot-password website redirects), dynamic provider URL allowlisting, and authenticated tests for wrapped unified actions/context propagation. Server response-cache and race-safe OTP throttling require web-server changes, which remain outside this repository and were not performed.


## 2026-11-29 API-service audit and preflight correction

**Sources checked read-only this run:** Android `main` at `5a507ca31bbede49233f1b530c9cacb994b2dd1c`; website `main` at `864fc96af7cbc594154024cd085ff98bba9cfe3f`; `docs/native-api.md`; the unified dispatcher `src/routes/api/native.ts`; legacy deposit handler; website Bridge and Flutterwave helpers; native repository, MainActivity, and eSIM screen. The website repository was not modified.

### Endpoint/action inventory recount

- The documented unified contract and server dispatcher currently expose **44 actions**.
- Static literal caller inventory across `SupabaseRepository.kt`, `MainActivity.kt`, and `NativeEsimScreen.kt` shows **41 action call paths**; this is source presence, not tested integration.
- The three action strings without feature callers remain: `payout.submit` (appears in incomplete-request preflight only; native transfer dispatch is through `transfer.bank` and `transfer.bank-biometric`), `marketplace.social.quote` (not used by the current website marketplace route), and `marketplace.social.refresh` (not wired in Android due to the previously documented order-ownership concern).
- Reads and payment-operation callers continue to use the unified authenticated JSON API where documented. Direct Supabase RPC/REST, legacy `/api/native/v1/{dashboard,admin,deposit,signup}`, and the biometric Edge Function remain separate legacy paths. They are not counted as unified actions.

### Preflight reporting correction committed to Android source

- `testSafePaymentValidation()` previously treated any HTTP 400/422 as a passed preflight and claimed the server rejected the request before payment processing.
- The website dispatcher catch-all can return HTTP 400 for validation **or downstream/provider errors**. The status alone is not proof that a charge or provider dispatch was prevented.
- The Android helper now reports such results as **not passed / uncertified**, explicitly warns that HTTP 400/422 is ambiguous, and does not claim processing was prevented. It does not auto-retry and no preflight was executed this run.
- The helper is not currently called from MainActivity or NativeEsimScreen; no live/sandbox transaction test was performed.

### Redirect / external hand-off recount

- **BIDEX feature redirects:** the voice-navigation forgot-password command and LoginScreen forgot-password link still open the website recovery route. Native recovery/deep-link session handling is not implemented.
- **Intentional external hand-offs:** WhatsApp support; external social/website links (Telegram, X, Instagram, TikTok); Sportscore attribution; Bridge KYC/terms links; and the legacy Flutterwave checkout-link path. The latter remains blocked by the website deposit handler's HTTP 410 `start_checkout` retirement, so it is not a verified functional hand-off.
- The shared dynamic `openUrl(url)` helper currently accepts unvalidated URLs. HTTPS/host allowlisting is still a native security gap for provider-returned Bridge/checkout links. No WebView was found and no generic BIDEX feature-page fallback was found.
- A native Flutterwave card/Apple Pay initiation and payment-status/recovery API is still not documented or implemented in the native app; this remains the primary deposit API gap. No live financial charge was attempted.

### Test evidence and next gap

- **Static source check:** action set and redirect inventory re-counted; preflight semantics inspected and corrected.
- **Commit verification:** pending for this update.
- **Gradle/build/device tests:** not run. Repository clone/build access was unavailable because the runtime could not resolve GitHub; no emulator/device was attached.
- **Authenticated read-only endpoint checks, incomplete-payload checks, and provider sandbox checks:** not run.
- **Next API gap:** a server-approved native Flutterwave card/Apple Pay checkout and payment-reconciliation contract, followed by native password-recovery/deep-link completion and provider URL validation. Server-side cache headers, OTP race-safe throttling, social-order ownership, and RPC authorization/replay checks remain web/server-side gaps; no web-repository edits were made.
## 2026-12-13 native migration recheck

This section supersedes older status statements above where the current source has since changed.

### Current source findings

- **Authentication recovery is present in native Compose:** `NativeForgotPasswordScreen` calls `SupabaseRepository.sendPasswordRecovery()`, which requests a Supabase recovery email with the `bidex://reset-password` redirect. The deep-link handler and `NativeResetCredentialsScreen` are wired to complete password/PIN changes. The voice-navigation reset command previously opened the website recovery page; it now opens the native recovery screen when signed out and the native Security screen when signed in. The unused website-navigation helper was removed.
- **Investment biometric withdrawal is present in current native source:** matured investments expose PIN withdrawal and, when biometrics are enabled, an `OutlinedButton` that calls `withdrawInvestmentBiometric()`. That method requests a server-issued authorization and calls the passkey withdrawal RPC. This is source presence only; runtime authorization and maturity tests remain outstanding.
- **The Web route named `/flight` currently renders the USD/USDT/BIDEX exchange (Swap) experience, not an airline flight-booking form.** Android has a corresponding native `NativeExchangeScreen` under the “Exchange” action. Do not invent an airline-booking screen from the route filename; re-check the current Web route before adding one.
- **Deposit remains a material parity blocker:** the current Web deposit route uses Flutterwave Inline V3 and payment verification, while the legacy native `start_checkout` path is retired by the Web API with HTTP 410. Do not collect card details in the Android app or attempt a live charge through the retired endpoint. A supported native server-side checkout and reconciliation contract is required before card/Apple Pay can be considered migrated.
- The earlier **41/44 unified action count** is a static inventory from the previous audit, not a current runtime result. The remaining action names need to be re-counted against the current dispatcher and route usage before making any completeness claim. In particular, do not add social-order refresh until ownership is explicitly enforced server-side, and do not add payout dispatch retries without idempotency/reconciliation safeguards.

### APK and verification status

- The uploaded `app-debug (2).apk` is a packaged native Android artifact (23,732,454 bytes; six DEX files and an Android manifest). APK packaging alone does not prove route parity, successful backend operations, or a successful current-source build.
- The two source commits for native password-recovery navigation are:
  - `b9a98a4ec583c6bb72c8945ee3ff5f6ddb7c7c3f` — route voice reset-password command to native recovery/Security screens.
  - `2f954678622615f0fc9f3f87b43e88a2b361a1df` — remove the now-unused website-navigation helper.
- **Not verified:** no Codemagic build of these commits, no successful Gradle compile/test result, no install of the rebuilt APK, and no same-device seven-area acceptance run has been performed in this check. Keep the migration status open until the new build and end-to-end tests pass.
## 2026-12-13 full Web-to-native parity recheck

This addendum supersedes older findings above where the source has since changed. The current Web source checked was `Compassbtc/bidex-bank` main at `408ca3ac399a3f9d8d75d493c69447be56a6d3a3`; the Android source has subsequent commits on `main`.

### Changes now committed

- Native password recovery and reset screens are present. The voice reset command now routes to native recovery/Security instead of the Web URL; the unused Web navigation helper was removed.
- Native Socials now renders the Web app's official link list. The duplicate Socials branch that displayed Marketplace social-order history was removed; social-order history remains under Marketplace. The TikTok link now matches the Web app's `@bidexmobileapp` address.
- Removed an extra hardcoded native Marketplace catalogue filter. The native client now displays the server-filtered catalogue, matching the Web app's server-side service-removal rules.
- Removed the standalone native eSIM customer screen because the current Web route tree has no customer-facing eSIM page. eSIM administrative settings remain because the Web Admin page exposes the eSIM feature switch and markup setting.
- Native Socials now includes the conditional Admin dashboard entry, and the extra in-page Back link was removed from secondary screens to match Web navigation.
- Native Admin settings now include the Web app's eSIM switch, eSIM markup and investment annual ROI fields. The native-only Withdrawals feature switch was removed from that switch list.
- Native Deposit now exposes card/bank choices on supported Flutterwave currencies. NGN bank transfer retains its dedicated transfer flow; EUR/GBP bank uses the existing UK/EU bank authorization flow; card and other bank checkout use a server-created Flutterwave Standard hosted link.

### Required Web-backend deployment

- The Web repository's `src/routes/api/native/v1/deposit.ts` now implements `start_checkout` by creating a Flutterwave Standard hosted payment link server-side. It validates the authenticated owner, pending transaction, saved currency and amount, and keeps the Flutterwave secret on the server.
- The same Web API route now exposes `start_uk_eu_bank`, delegating to the existing `initiateUkEuBankCharge` function for EUR/GBP bank authorization.
- The Web repository's `docs/native-api.md` now documents the separate deposit route and the hosted-checkout actions.
- **These Web-backend commits must be deployed to the production API/Cloudflare Worker before the native app can use the new hosted-checkout actions.** The code change in GitHub alone does not deploy it.

### Known remaining Web-to-native gaps

- The Web Admin provider refresh and Removed Services workflows have now been added to the native Admin Settings screen and the authenticated `/api/native/v1/admin` endpoint. Their server/provider operations still require runtime verification.
- The native Admin layout now mirrors the Web top-level Users/Txs/Rates/Settings tabs, with Transactions and Fixed deposits nested under Txs. Remaining admin parity work includes a control-by-control check of user-detail actions and the Web performance/cache controls, which have no direct browser-cache equivalent on Android.
- Native visual parity still needs a screen-by-screen comparison against current Web layouts for Login/Signup, Home, History, Socials, Security, Account, Deposit, Transfer, Marketplace, Utility, Football/Live Score, Swap, Investment and Admin.
- The old 41/44 static unified-action count is historical and must not be treated as a current coverage result. Re-count current caller-to-dispatcher coverage before making a completeness claim.

### Build and acceptance status

- The APK previously inspected is an older packaged build and does not include these latest commits.
- No Codemagic build of the latest Android commit has been confirmed in this audit. No successful Gradle compile/test result, install of the rebuilt APK, or same-device end-to-end acceptance run is recorded here.
- No live deposits, transfers, marketplace purchases, utility purchases, bets or investment transactions were initiated during source changes.
- Do not mark the migration complete until the Web backend deployment is confirmed, the latest Android build compiles, and the seven-area same-device acceptance tests pass against the current Web app.
## 2026-12-13 Admin parity follow-up

- Web `/api/native/v1/admin` now returns the removed-services list and supports `refresh_services`, `remove_service`, and `restore_service`. These actions reuse the Web app's provider refresh and service-removal server modules after the route verifies the bearer token and admin role.
- Native Admin Settings now includes provider refresh results, permanent service removal and restoration. The Web Admin service-refresh availability note is also shown.
- Native Admin tabs now match the Web layout: Users, Txs, Rates and Settings. Transactions and Fixed deposits are nested tabs within Txs. The Admin screen has a Back to app action matching the Web Admin header.
- Fixed native Admin response handling to accept the legacy admin route's `{ ok: true }` success envelope. The previous native parser expected `{ success: true }` and could incorrectly report successful admin operations as failures.
- `performAdminAction()` now allows a longer read timeout for the multi-provider refresh operation.
- These Admin changes are source-level only. Provider refresh, service removal/restoration, balance changes, and all other admin operations have not been exercised against a signed-in admin account in this audit.
## 2026-12-13 authentication and Admin UI parity follow-up

- Native signup now follows the Web field order: Full name, Email address, 4-digit PIN, Password, Referral code. The native-only confirmation password/PIN fields, extra signup heading/security copy, and duplicate text biometric-login button were removed. The OTP step now uses the Web app's “Check your email” content and “Verify and continue” action.
- Native Admin now includes name/email user search and email/type/status transaction search. User NGN-account reset and account deletion now require confirmation; transaction deletion and currency deletion also require confirmation.
- Native Admin payment-service settings now expose the Web app's Flutterwave provider selection for each deposit/withdrawal route, the betting provider selector, and a native refresh-data equivalent for the Web browser-cache performance action.
- The current Codemagic workflow is `bidex-android-apk`. Its configured build command is `./gradlew --no-daemon --stacktrace clean testDebugUnitTest assembleDebug`, followed by a time-limited Android emulator startup smoke test. This configuration was inspected; it has **not** been run or verified for the latest commit in this audit.
- Current Android `main` HEAD after the latest source parity edits is `a1b28314a7f373b5f9f12b1e3403bec4c36b7f03`. Current Web `main` HEAD is `79ad968bbf2b893259b7541ad68d956e9d381daa`.
- The Android workflow's `API_BASE_URL` is `https://bidex-bank.offurum12.workers.dev`. The new deposit hosted-checkout and UK/EU bank actions are implemented in the Web repository and must be deployed to the Worker serving this URL before native deposit checkout can be considered operational.
- No APK from the current Android `main` HEAD has been built, installed, or accepted on a physical Android device in this audit.
- The NGN virtual-account details card is now shown only when the customer selects the Bank option; choosing Card no longer leaves bank-transfer-only instructions visible.
