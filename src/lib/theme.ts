export const colors = {
  primary: "#14532D",
  primaryText: "#FFFFFF",
  accent: "#EAF3EC",
  background: "#FFFFFF",
  surface: "#F6F8F7",
  card: "#F6F8F7",
  text: "#0F172A",
  muted: "#64748B",
  border: "#E2E8F0",
  danger: "#B91C1C",
  success: "#15803D",
};

export const usd = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n ?? 0));