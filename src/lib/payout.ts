// Copied from the web app (src/lib/flutterwave.ts) so payouts match exactly.
export const FLW_PAYOUT_COUNTRY: Record<string, string> = {
  USD: "US",
  NGN: "NG",
  GHS: "GH",
  KES: "KE",
  UGX: "UG",
  TZS: "TZ",
  RWF: "RW",
  ZAR: "ZA",
  ZMW: "ZM",
  MWK: "MW",
  XAF: "CM",
  XOF: "SN",
  EGP: "EG",
  MAD: "MA",
  SLL: "SL",
  ETB: "ET",
  CDF: "CD",
  GNF: "GN",
  MZN: "MZ",
};

/** Countries Flutterwave can pay out to, per payout currency. */
export const FLW_PAYOUT_COUNTRIES: Record<string, { code: string; name: string }[]> = {
  NGN: [{ code: "NG", name: "Nigeria" }],
  GHS: [{ code: "GH", name: "Ghana" }],
  KES: [{ code: "KE", name: "Kenya" }],
  UGX: [{ code: "UG", name: "Uganda" }],
  TZS: [{ code: "TZ", name: "Tanzania" }],
  RWF: [{ code: "RW", name: "Rwanda" }],
  ZAR: [{ code: "ZA", name: "South Africa" }],
  ZMW: [{ code: "ZM", name: "Zambia" }],
  MWK: [{ code: "MW", name: "Malawi" }],
  XAF: [
    { code: "CM", name: "Cameroon" },
    { code: "CF", name: "Central African Republic" },
    { code: "TD", name: "Chad" },
    { code: "CG", name: "Congo" },
    { code: "GQ", name: "Equatorial Guinea" },
    { code: "GA", name: "Gabon" },
  ],
  XOF: [
    { code: "BJ", name: "Benin" },
    { code: "BF", name: "Burkina Faso" },
    { code: "CI", name: "Ivory Coast" },
    { code: "GW", name: "Guinea-Bissau" },
    { code: "ML", name: "Mali" },
    { code: "NE", name: "Niger" },
    { code: "SN", name: "Senegal" },
    { code: "TG", name: "Togo" },
  ],
  EGP: [{ code: "EG", name: "Egypt" }],
  MAD: [{ code: "MA", name: "Morocco" }],
  SLL: [{ code: "SL", name: "Sierra Leone" }],
  ETB: [{ code: "ET", name: "Ethiopia" }],
  CDF: [{ code: "CD", name: "Democratic Republic of the Congo" }],
  GNF: [{ code: "GN", name: "Guinea" }],
  MZN: [{ code: "MZ", name: "Mozambique" }],
  USD: [{ code: "US", name: "United States" }],
  CAD: [{ code: "CA", name: "Canada" }],
  GBP: [{ code: "GB", name: "United Kingdom" }],
  EUR: [
    { code: "AT", name: "Austria" },
    { code: "BE", name: "Belgium" },
    { code: "FI", name: "Finland" },
    { code: "FR", name: "France" },
    { code: "DE", name: "Germany" },
    { code: "IE", name: "Ireland" },
    { code: "IT", name: "Italy" },
    { code: "LU", name: "Luxembourg" },
    { code: "NL", name: "Netherlands" },
    { code: "PT", name: "Portugal" },
    { code: "ES", name: "Spain" },
  ],
  BRL: [{ code: "BR", name: "Brazil" }],
  MXN: [{ code: "MX", name: "Mexico" }],
  COP: [{ code: "CO", name: "Colombia" }],
};

const CURRENCY_REGION: Record<string, string> = {
  CAD: "CA", AUD: "AU", NZD: "NZ", JPY: "JP", CNY: "CN", INR: "IN", PKR: "PK", BDT: "BD",
  CHF: "CH", SEK: "SE", NOK: "NO", DKK: "DK", PLN: "PL", TRY: "TR", AED: "AE", SAR: "SA",
  QAR: "QA", SGD: "SG", MYR: "MY", IDR: "ID", PHP: "PH", VND: "VN", THB: "TH", KRW: "KR",
  HKD: "HK", ARS: "AR", CLP: "CL", PEN: "PE", CZK: "CZ", HUF: "HU", RON: "RO", ILS: "IL",
  LRD: "LR", GMD: "GM", BWP: "BW", NAD: "NA", AOA: "AO", SZL: "SZ", LSL: "LS", MUR: "MU",
  SCR: "SC", DZD: "DZ", TND: "TN", LYD: "LY", SDG: "SD", SOS: "SO", BIF: "BI", DJF: "DJ",
  JMD: "JM", TTD: "TT", DOP: "DO", GTQ: "GT", CRC: "CR", UYU: "UY", PYG: "PY", BOB: "BO",
  KWD: "KW", BHD: "BH", OMR: "OM", JOD: "JO", LKR: "LK", NPR: "NP", UAH: "UA", RUB: "RU",
};

const REGION_NAMES: Record<string, string> = { US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", AE: "United Arab Emirates", IN: "India", CN: "China", JP: "Japan" };

/** Countries a currency pays out to; works for admin-added currencies too. */
export function countriesForCurrency(code: string): { code: string; name: string }[] {
  const known = FLW_PAYOUT_COUNTRIES[code];
  if (known?.length) return known;
  if (code === "USD") return [{ code: "US", name: "United States" }];
  if (code === "GBP") return [{ code: "GB", name: "United Kingdom" }];
  if (code === "EUR") return [{ code: "DE", name: "Germany" }];
  const region = CURRENCY_REGION[code] ?? code.slice(0, 2);
  return [{ code: region, name: REGION_NAMES[region] ?? region }];
}