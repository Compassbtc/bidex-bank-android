# Bidex Bank — Android app (Expo)

Native Android app for BIDEX. It connects to the same Supabase project as the web app (`oazghlxerfvghbtpdine`) for authentication and database-backed account data. It uses the BIDEX server API at `https://web.bidexmobileapp.com` for banking operations. No server secret is included in this app.

## Screens
- Sign in and sign up with an emailed 6-digit code and a 4-digit transaction PIN
- Home: USD balance (hide/show), fixed-deposit total, recent activity
- Deposit: pick currency, see fee and amount to pay, Flutterwave checkout (card) or NGN bank-transfer details. Confirmed server-side with `check_payment`
- Send money: to another BIDEX user by email, with PIN and saved recipients
- Invest: 90 / 180 / 365-day fixed deposits with PIN
- Withdraw to bank: USD/EUR/GBP/NGN and other enabled currencies, bank list, NGN account-name check, live rate, saved bank accounts
- Airtime, data and bills (VTpass), betting and marketplace
- Security: fingerprint/face app lock, change PIN, change password, manage saved recipients and bank accounts
- Admin console (admins only)
- History and Account

Financial actions use the BIDEX server API and the same Supabase account as the web app. PIN-protected actions also request device biometric confirmation in the Android client. The server must remain responsible for validating the authenticated user, transaction PIN, ownership, limits and settlement.

## Setup
1. Install Node.js 20+ and run `npm install`.
2. The shared Supabase URL and publishable key are already configured as safe client defaults in `src/lib/supabase.ts`. They can also be overridden with the `.env` values in `.env.example`.
3. The API base is `https://web.bidexmobileapp.com` and can be overridden with `EXPO_PUBLIC_API_BASE_URL`.
4. Run `npx expo start` and scan the QR code with Expo Go, or use `npm run android` with an Android build environment.

## Build for Google Play
- Test APK: `npm run build:apk`
- Play Store bundle: `npm run build:aab`

## Before release
- Confirm that the production native API routes from the web repository are deployed and reachable at `web.bidexmobileapp.com`.
- Configure the production API domain and TLS correctly.
- Never place the Supabase service-role key, payment-provider secret keys, or other server secrets in this repository or Android app.
- Test sign-in, sign-up, dashboard, deposits, transfers, withdrawals, investments, and admin authorization on a test account before handling real funds.
