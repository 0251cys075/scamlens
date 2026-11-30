/**
 * lib/paymentParsers.ts
 * Pure, deterministic parsers for QR code payloads.
 * Server-safe: never fetches URLs or makes network calls.
 */

export type ParsedQrKind =
  | "upi_pay"
  | "upi_mandate"
  | "emvco"
  | "url"
  | "crypto"
  | "unknown";

export interface ParsedQr {
  kind: ParsedQrKind;
  fields: Record<string, string>;
  warnings: string[];
}

// ─── UPI Parser ───────────────────────────────────────────────────────────────

function parseUpi(raw: string): ParsedQr | null {
  if (!/^upi:\/\//i.test(raw)) return null;

  const isMandate = /^upi:\/\/mandate\?/i.test(raw);
  let queryString = raw.replace(/^upi:\/\/(?:pay|mandate)\?/i, "");
  // Some QR encoders omit the scheme; re-attach if needed.
  const params = new URLSearchParams(queryString);

  const fields: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    fields[key.toLowerCase()] = value;
  }

  const warnings: string[] = [];

  if (isMandate) {
    warnings.push(
      "UPI mandate QR — approving this gives recurring debit permission from your account."
    );
  }

  // No amount is odd but not illegal; amount of 0 or negative is suspicious
  const amountStr = fields["am"] ?? fields["amount"] ?? "";
  if (amountStr) {
    const amount = parseFloat(amountStr);
    if (!isNaN(amount) && amount <= 0) {
      warnings.push(
        "Amount is zero or negative — this QR may be used to validate your UPI PIN without an obvious charge."
      );
    }
  }

  // Generic UPI IDs used by known fraudsters — broad pattern, warning only
  const pa = fields["pa"] ?? "";
  if (pa && /^(test|refund|prize|reward|lucky|claim|cashback)/i.test(pa)) {
    warnings.push(`Suspicious payee UPI ID: "${pa}"`);
  }

  return { kind: isMandate ? "upi_mandate" : "upi_pay", fields, warnings };
}

// ─── EMVCo TLV Parser ─────────────────────────────────────────────────────────

/** CRC-16/CCITT-FALSE: poly 0x1021, init 0xFFFF */
function crc16Ccitt(data: string): number {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    const byte = data.charCodeAt(i);
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function parseEmvco(raw: string): ParsedQr | null {
  // EMVCo QR always starts with tag "00" (payload format indicator)
  if (!/^000201/i.test(raw)) return null;

  const fields: Record<string, string> = {};
  const warnings: string[] = [];

  let pos = 0;
  while (pos + 4 <= raw.length) {
    const tag = raw.slice(pos, pos + 2);
    const lenStr = raw.slice(pos + 2, pos + 4);
    const len = parseInt(lenStr, 10);
    if (isNaN(len) || pos + 4 + len > raw.length) break;
    const value = raw.slice(pos + 4, pos + 4 + len);
    fields[tag] = value;
    pos += 4 + len;
  }

  // Tag 63 = CRC (last 4 chars); check everything before it
  const crcField = fields["63"] ?? "";
  if (crcField) {
    const payloadToCheck = raw.slice(0, raw.length - 4); // everything before CRC value
    const expectedCrc = crc16Ccitt(payloadToCheck)
      .toString(16)
      .toUpperCase()
      .padStart(4, "0");
    if (crcField.toUpperCase() !== expectedCrc) {
      warnings.push(
        `EMVCo QR integrity check failed — the QR code may have been tampered with (expected CRC ${expectedCrc}, got ${crcField.toUpperCase()}).`
      );
    }
  }

  // Tag 59 = merchant name, 60 = merchant city, 54 = amount
  if (fields["54"]) fields["amount"] = fields["54"];
  if (fields["59"]) fields["merchant_name"] = fields["59"];
  if (fields["60"]) fields["merchant_city"] = fields["60"];

  return { kind: "emvco", fields, warnings };
}

// ─── Crypto Parser ────────────────────────────────────────────────────────────

function parseCrypto(raw: string): ParsedQr | null {
  if (!/^(bitcoin|ethereum|litecoin|monero|ripple):/i.test(raw)) return null;

  const colonIdx = raw.indexOf(":");
  const coin = raw.slice(0, colonIdx).toLowerCase();
  const rest = raw.slice(colonIdx + 1);
  const qIdx = rest.indexOf("?");
  const address = qIdx === -1 ? rest : rest.slice(0, qIdx);
  const params = new URLSearchParams(qIdx === -1 ? "" : rest.slice(qIdx + 1));

  const fields: Record<string, string> = { coin, address };
  for (const [k, v] of params.entries()) {
    fields[k] = v;
  }

  return {
    kind: "crypto",
    fields,
    warnings: [
      "Crypto transfers are irreversible — once sent, the funds cannot be recovered.",
    ],
  };
}

// ─── URL/Link Parser ──────────────────────────────────────────────────────────

const URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "rb.gy",
  "is.gd",
  "cutt.ly",
  "shorturl.at",
  "tiny.cc",
  "clck.ru",
  "u.to",
  "bc.vc",
]);

const SUSPICIOUS_HOST_RE =
  /\.(xyz|top|click|link|tk|ml|ga|cf|gq|cfd|shop|vip|cc|icu|work|cam|info)$|(verify|claim|wallet|secure|login|update|confirm|billing|prize|recover|refund|kyc|otp)-|-(verify|confirm|claim|prize|recover|wallet|login|refund|kyc)/i;

function parseUrl(raw: string): ParsedQr | null {
  if (!/^https?:\/\//i.test(raw) && !/^www\./i.test(raw)) return null;

  const url = raw.startsWith("http") ? raw : `https://${raw}`;
  const fields: Record<string, string> = { url };
  const warnings: string[] = [];

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    fields["host"] = host;

    if (URL_SHORTENERS.has(host)) {
      warnings.push(
        `Shortened URL (${host}) — the real destination is hidden; never follow QR links from unexpected sources.`
      );
    }

    if (/^https?:\/\//i.test(raw) && parsed.protocol === "http:") {
      warnings.push("Non-HTTPS link — data sent to this address is not encrypted.");
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      warnings.push(
        "Raw IP address in QR link — legitimate services use domain names, not IP addresses."
      );
    }

    if (/^xn--/i.test(host) || host.includes(".xn--")) {
      warnings.push(
        "Punycode / internationalized domain — the address may visually impersonate a known brand."
      );
    }

    if (SUSPICIOUS_HOST_RE.test(host)) {
      warnings.push(
        `Suspicious domain pattern detected: "${host}" — commonly associated with scam or phishing sites.`
      );
    }
  } catch {
    warnings.push("Could not parse the URL in this QR code — treat it with caution.");
  }

  return { kind: "url", fields, warnings };
}

// ─── Main exported parser ─────────────────────────────────────────────────────

/**
 * Parse a raw QR payload string into a typed, structured result.
 * Never fetches or resolves any URL.
 */
export function parseQrPayload(raw: string): ParsedQr {
  const trimmed = raw.trim();

  const upiResult = parseUpi(trimmed);
  if (upiResult) return upiResult;

  const emvcoResult = parseEmvco(trimmed);
  if (emvcoResult) return emvcoResult;

  const cryptoResult = parseCrypto(trimmed);
  if (cryptoResult) return cryptoResult;

  const urlResult = parseUrl(trimmed);
  if (urlResult) return urlResult;

  return { kind: "unknown", fields: { raw: trimmed }, warnings: [] };
}

/**
 * Returns a human-friendly payee label from a ParsedQr if available.
 */
export function getQrPayeeLabel(parsed: ParsedQr): string {
  return (
    parsed.fields["pn"] ||
    parsed.fields["pa"] ||
    parsed.fields["merchant_name"] ||
    parsed.fields["address"] ||
    parsed.fields["host"] ||
    "an external account"
  );
}

/**
 * Builds a default headline and summary for standalone QR images (no surrounding chat text).
 */
export function buildStandaloneQrSummary(parsedQrs: ParsedQr[]): {
  headline: string;
  summary: string;
} {
  const primary = parsedQrs[0];
  if (!primary) {
    return {
      headline: "QR code detected — verify before acting.",
      summary:
        "No surrounding message text was found. Verify the source of this QR code before scanning or paying.",
    };
  }

  const payee = getQrPayeeLabel(primary);

  if (primary.kind === "upi_mandate") {
    return {
      headline: "UPI Mandate QR — authorizes recurring debits",
      summary: `This QR sets up a recurring UPI auto-debit mandate to ${payee}. Never scan it if someone promised you a refund, prize, or payment.`,
    };
  }

  if (primary.kind === "upi_pay" || primary.kind === "emvco") {
    return {
      headline: "Payment QR code — sends money when scanned",
      summary: `This QR initiates an outgoing payment to ${payee}. Never scan it if someone promised you a refund, prize, or payment.`,
    };
  }

  if (primary.kind === "crypto") {
    return {
      headline: "Crypto payment QR — transfers are irreversible",
      summary: `This QR points to a ${primary.fields["coin"]?.toUpperCase() || "crypto"} wallet (${payee}). Once sent, crypto funds cannot be recovered.`,
    };
  }

  if (primary.kind === "url") {
    return {
      headline:
        primary.warnings.length > 0
          ? "Suspicious QR link — do not open"
          : "QR code link detected — verify before opening",
      summary:
        primary.warnings.length > 0
          ? `This QR points to ${payee} and triggered security warnings (${primary.warnings[0]}).`
          : `This QR opens ${primary.fields["url"] || payee}. Make sure you trust the source before visiting.`,
    };
  }

  return {
    headline: "QR code detected — verify before acting.",
    summary:
      "This standalone QR code contains raw text data with no surrounding message context. Verify its source before taking action.",
  };
}
