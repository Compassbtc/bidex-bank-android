# Native API Integration Priority Audit

**Priority:** API-service parity before UI polish.  
**Native target:** Kotlin/Jetpack Compose in this repository.  
**Website:** `Compassbtc/bidex-bank` remains unchanged.

## API contract currently available

- Authenticated unified API: `POST https://app.bidexbank.com/api/native`
- Header: `Authorization: Bearer <Supabase access token>`
- JSON: `{ "action": "<operation>", "data": {} }`
- Server credentials/provider keys remain server-side; do not embed privileged keys in Android.
- Expected envelope: `success/data` or `success/error`.

The web repository documents operations for exchange quote; payout rates/banks/account resolution/submission; bank transfers; BIDEX internal transfers; beneficiary and saved-recipient CRUD; investments; SMS and social marketplace; utility; betting; and eSIM.

## Required endpoint-by-endpoint verification

For every operation, record the action, native screen/caller, request fields, server validation and ownership checks, expected response schema, loading/empty/error state, authorization/PIN/biometric requirement, and evidence of success/failure. Use read-only tests first. For payment/purchase actions use incomplete-payload validation preflight, then approved sandbox testing; never make live charges during an audit.

- [ ] Exchange: live quote and exchange settlement
- [ ] Payouts: rate, banks, account resolution, submit
- [ ] Bank transfer: PIN and server-issued biometric authorization
- [ ] Internal transfer: PIN and server-issued biometric authorization
- [ ] Beneficiaries: list/save/delete
- [ ] Saved recipients: list/delete
- [ ] Investment: list/create/create-biometric and maturity/withdrawal paths
- [ ] SMS marketplace: services/price/create/poll/cancel
- [ ] Social marketplace: catalogue/quote/order/refresh
- [ ] Utility: countries/product types/operators/variations/purchase
- [ ] Betting: billers/items/quote/purchase/orders/refresh
- [ ] eSIM: regions/packages/orders/refresh/buy/top-up packages/top-up
- [ ] Deposit: current legacy endpoint, provider initiation, status/recovery, crypto wallet/address
- [ ] Dashboard/profile, transaction history, rates and account settings
- [ ] Admin endpoints: role gating, each action, and server-side audit trail

## Known native integration observations (not end-to-end certified)

- `SupabaseRepository.callNativeApi()` uses the unified authenticated API contract.
- Existing native read smoke-check and incomplete-request validation methods are present.
- Transfer and investment create actions were previously wired to unified API.
- Some features still use legacy `/api/native/v1/*` endpoints or direct Supabase REST/RPC calls; these must be mapped and reviewed rather than assumed migrated.
- Deposit currently uses `/api/native/v1/deposit`; migration must preserve provider/server security and payment-status recovery.
- Admin and dashboard are legacy endpoint paths at present.
- MainActivity contains website-open fallbacks for selected services and forgot-password. Audit all such fallbacks and replace service functionality with native APIs/screens where the backend contract supports it. External provider checkout/KYC/terms URLs may remain intentional hand-offs and must be clearly classified—not treated as feature-page redirects.

## Website redirect elimination checklist

- [ ] Inventory every `openUrl`, `Intent.ACTION_VIEW`, website route and generic fallback in native code.
- [ ] Classify as native feature, external checkout/identity provider, support/contact, or intentional external link.
- [ ] Remove website route redirects for BIDEX feature pages; implement native UI plus authenticated API calls.
- [ ] Confirm native screens never depend on loading the website or a WebView.
- [ ] Verify session refresh, request timeout, cancellation, retry/idempotency, error parsing, offline state and no-store handling.
- [ ] Verify user-scoped access and server-side authorization for every endpoint.
- [ ] Keep privileged provider keys and REST service-role keys off-device.
- [ ] Test build, emulator, real device, and financial flows in provider sandbox; report tests honestly.

## Working rules

Inspect both source repos to compare contracts, but commit conversion changes only to this Android repository. Do not alter the website repo as part of this task, and do not use GitHub Actions/workflows to apply code changes. Do not mark endpoint checks complete without evidence.
