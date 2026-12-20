# Bidex Bank — Android app (Expo)

Native Android app for BIDEX. It uses the live BIDEX backend (`/api/native`,
`/api/native/v1/dashboard`, `/api/native/v1/deposit`, `/api/native/v1/signup`,
`/api/native/v1/admin`)
and the same Supabase sign-in as the web app. No server secret is in this app.

## Screens
- Sign in, and sign up with an emailed 6-digit code and a 4-digit transaction PIN
- Home: USD balance (hide/show), fixed-deposit total, recent activity
- Deposit: pick currency, see fee and amount to pay, Flutterwave checkout
  (card) or NGN bank-transfer details. Confirmed server-side with `check_payment`
- Send money: to another BIDEX user by email, with PIN and saved recipients
- Invest: 90 / 180 / 365-day fixed deposits with PIN
- Withdraw to bank: USD/EUR/GBP/NGN and other enabled currencies, bank list,
  NGN account-name check, live rate, saved bank accounts (`transfer.bank`)
- Airtime, data & bills (VTpass `utility.*`), any supported country
- Betting: verify account, quote, pay, order history (`betting.*`)
- Marketplace: SMS verification numbers with live code polling and refund on
  cancel, social media accounts, order history (`marketplace.*`)
- Security: fingerprint/face app lock, change PIN, change password, manage
  saved recipients and bank accounts
- Socials & support links
- Admin console (admins only): users (adjust balance, freeze, reset PIN,
  reset NGN account, delete), transactions (set status, delete), fixed
  deposits, currencies and rates, app settings, provider refresh and
  hidden services
- History and Account (profile, Solana wallet, sign out)

All payments are confirmed with the 4-digit transaction PIN. Fingerprint
unlock protects opening the app; it does not authorise payments, because the
server's biometric payment flow needs a device-key module that is not in the
web repo.

## Setup
1. Install Node.js 20+ and run `npm install`
2. Copy `.env.example` to `.env` and fill in the **publishable** Supabase URL
   and key (the `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` values from
   the web app) and the API base URL.
3. Run on a phone: `npx expo start`, then scan the QR code with Expo Go,
   or `npm run android` with Android Studio / a connected device.

## Build for Google Play
1. `npm i -g eas-cli` then `eas login`
2. APK to test: `npm run build:apk`
3. Play Store bundle (.aab): `npm run build:aab`, then upload it in Play Console.

Add an app icon by putting a 1024×1024 PNG at `assets/icon.png` and adding
`"icon": "./assets/icon.png"` to `app.json`.

## Before release
- The `/api/native` routes must be deployed to the production server
  (see `docs/native-api.md` in the web repo).
- The deposit checkout returns to `web.bidexmobileapp.com`. Close the browser
  after paying and the app checks the payment with the server.