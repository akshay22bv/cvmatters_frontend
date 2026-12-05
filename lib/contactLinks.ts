/**
 * Where each contact line on the CV points, so the downloaded PDF (and the
 * public page) has working links: email → mailto, phone → tel, profiles → https.
 * People often type just a username ("akshay22bv"); those become full profile URLs.
 */
export type ContactLinkKind = "pin" | "phone" | "mail" | "linkedin" | "github" | "web" | "portfolio";

function withScheme(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

/** A bare handle has no dot or slash, e.g. "akshay22bv" or "@akshay22bv". */
function bareHandle(value: string) {
  const clean = value.replace(/^@/, "");
  return /^[a-z0-9][a-z0-9._-]*$/i.test(clean) && !clean.includes(".") ? clean : "";
}

export function contactHref(kind: ContactLinkKind, raw: string): string | undefined {
  const value = String(raw || "").trim();
  if (!value) return undefined;
  if (kind === "pin") return undefined;
  if (kind === "mail") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? `mailto:${value}` : undefined;
  if (kind === "phone") {
    const digits = value.replace(/[^\d+]/g, "");
    return digits.replace(/\D/g, "").length >= 6 ? `tel:${digits}` : undefined;
  }
  if (/\s/.test(value)) return undefined;
  const handle = bareHandle(value);
  if (handle && kind === "linkedin") return `https://www.linkedin.com/in/${handle}`;
  if (handle && kind === "github") return `https://github.com/${handle}`;
  if (handle) return undefined;
  return withScheme(value);
}
