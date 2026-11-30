/**
 * lib/paymentParsers.ts
 * Pure, deterministic parsers for QR code payloads.
 * Never fetches URLs or makes network calls.
 */

export type ParsedQrKind =
  | "upi"
  | "upi_mandate"
  | "emv_merchant"
  | "url"
  | "crypto"
  | "other";

export interface ParsedQr {
  raw: string;
  kind: ParsedQrKind;
  fields: Record<string, string>;
  warnings: string[];
  isPaymentRequest: boolean;
}

const MAX_PAYLOAD_LEN = 2048;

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

// ─── CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) ───────────────────────────

export function computeEmvCrc16(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= (data.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// ─── UPI Parser ───────────────────────────────────────────────────────────────

function parseUpi(raw: string): ParsedQr | null {
  if (!/^upi:\/\//i.test(raw)) return null;

  const isMandate = /^upi:\/\/mandate\b/i.test(raw);
  const qIdx = raw.indexOf("?");
  const queryString = qIdx >= 0 ? raw.slice(qIdx + 1) : "";
  const params = new URLSearchParams(queryString);

  const fields: Record<string, string> = {};
  const pa = params.get("pa") ?? "";
  const pn = params.get("pn") ?? "";
  const am = params.get("am") ?? params.get("amount") ?? "";
  const cu = params.get("cu") ?? "";
  const tn = params.get("tn") ?? "";

  if (pa) fields["pa"] = pa;
  if (pn) fields["pn"] = pn;
  if (am) fields["am"] = am;
  if (cu) fields["cu"] = cu;
  if (tn) fields["tn"] = tn;

  const warnings: string[] = [];
  if (isMandate) {
    warnings.push("This sets up a recurring debit.");
  }

  if (am) {
    const num = parseFloat(am);
    if (!Number.isNaN(num) && num <= 0) {
      warnings.push("Amount is zero or negative.");
    }
  }

  return {
    raw,
    kind: isMandate ? "upi_mandate" : "upi",
    fields,
    warnings,
    isPaymentRequest: true,
  };
}

// ─── EMVCo Merchant QR Parser ─────────────────────────────────────────────────

function parseEmvMerchant(raw: string): ParsedQr | null {
  if (!raw.startsWith("000201")) return null;

  const fields: Record<string, string> = {};
  const warnings: string[] = [];

  let pos = 0;
  while (pos + 4 <= raw.length) {
    const tag = raw.slice(pos, pos + 2);
    const lenStr = raw.slice(pos + 2, pos + 4);
    if (!/^\d{2}$/.test(lenStr)) break;
    const len = parseInt(lenStr, 10);
    if (pos + 4 + len > raw.length) break;
    const value = raw.slice(pos + 4, pos + 4 + len);

    if (tag === "59") fields["merchant_name"] = value;
    else if (tag === "60") fields["city"] = value;
    else if (tag === "58") fields["country"] = value;
    else if (tag === "53") fields["currency"] = value;
    else if (tag === "54") fields["amount"] = value;
    else if (tag === "52") fields["category"] = value;
    else if (tag === "62") fields["additional_data"] = value;
    else if (tag === "63") fields["crc"] = value;

    pos += 4 + len;
  }

  // Verify CRC-16/CCITT-FALSE over the string ending with "6304"
  const crcIndex = raw.lastIndexOf("6304");
  if (crcIndex === -1 || crcIndex + 8 !== raw.length) {
    warnings.push("EMVCo QR checksum (tag 63) is missing or malformed.");
  } else {
    const dataWithTagAndLen = raw.slice(0, crcIndex + 4);
    const providedCrc = raw.slice(crcIndex + 4).toUpperCase();
    const expectedCrc = computeEmvCrc16(dataWithTagAndLen);
    if (providedCrc !== expectedCrc) {
      warnings.push(
        `EMVCo QR checksum mismatch (expected ${expectedCrc}, got ${providedCrc}).`,
      );
    }
  }

  return {
    raw,
    kind: "emv_merchant",
    fields,
    warnings,
    isPaymentRequest: true,
  };
}

// ─── URL Parser ───────────────────────────────────────────────────────────────

export function analyzeUrlRisk(rawUrl: string): {
  host: string;
  warnings: string[];
  isRisky: boolean;
} {
  const warnings: string[] = [];
  let host = "";
  try {
    const normalized = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const parsed = new URL(normalized);
    host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (URL_SHORTENERS.has(host)) {
      warnings.push(
        `Shortened URL (${host}) hides the final destination.`,
      );
    }
    if (/^http:\/\//i.test(rawUrl)) {
      warnings.push("Non-HTTPS link — connection is not encrypted.");
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      warnings.push("Raw IP address link instead of a domain name.");
    }
    if (/^xn--/i.test(host) || host.includes(".xn--")) {
      warnings.push(
        `Punycode domain (${host}) may impersonate a known brand.`,
      );
    }
    if (SUSPICIOUS_HOST_RE.test(host)) {
      warnings.push(`Suspicious or lookalike domain (${host}).`);
    }
  } catch {
    warnings.push("Malformed URL in QR code.");
  }

  return {
    host,
    warnings,
    isRisky: warnings.length > 0,
  };
}

function parseUrl(raw: string): ParsedQr | null {
  if (!/^https?:\/\//i.test(raw)) return null;

  const { host, warnings } = analyzeUrlRisk(raw);
  const fields: Record<string, string> = { url: raw };
  if (host) fields["host"] = host;

  return {
    raw,
    kind: "url",
    fields,
    warnings,
    isPaymentRequest: false,
  };
}

// ─── Crypto Parser ────────────────────────────────────────────────────────────

function parseCrypto(raw: string): ParsedQr | null {
  const match = raw.match(
    /^(bitcoin|ethereum|litecoin|monero|ripple|solana|tron|tether):([^?\s]+)(?:\?(.*))?$/i,
  );
  if (!match) return null;

  const coin = match[1].toLowerCase();
  const address = match[2];
  const query = match[3] ?? "";
  const params = new URLSearchParams(query);

  const fields: Record<string, string> = { coin, address };
  const amount = params.get("amount") ?? params.get("value");
  if (amount) fields["amount"] = amount;

  return {
    raw,
    kind: "crypto",
    fields,
    warnings: ["Crypto payments cannot be reversed."],
    isPaymentRequest: true,
  };
}

// ─── Other Parser (sms:, smsto:, tel:, WIFI:, plain text) ─────────────────────

function parseOther(raw: string): ParsedQr {
  const warnings: string[] = [];
  const fields: Record<string, string> = { text: raw };

  if (/^(sms|smsto):/i.test(raw)) {
    warnings.push(
      "Pre-filled SMS link — scanning may open a text message ready to send.",
    );
  } else if (/^tel:/i.test(raw)) {
    warnings.push(
      "Pre-filled phone call link — verify the number before calling.",
    );
  }

  return {
    raw,
    kind: "other",
    fields,
    warnings,
    isPaymentRequest: false,
  };
}

// ─── Main Export ──────────────────────────────────────────────────────────────

/**
 * Parse a QR payload string into a typed, deterministic result.
 * Pure function; never opens or fetches URLs.
 */
export function parseQrPayload(text: string): ParsedQr {
  const sanitized = String(text ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, MAX_PAYLOAD_LEN);

  return (
    parseUpi(sanitized) ??
    parseEmvMerchant(sanitized) ??
    parseCrypto(sanitized) ??
    parseUrl(sanitized) ??
    parseOther(sanitized)
  );
}

/**
 * Returns a human-friendly payee label from a ParsedQr if available.
 */
export function getQrPayeeLabel(parsed: ParsedQr): string {
  return (
    parsed.fields["pa"] ||
    parsed.fields["pn"] ||
    parsed.fields["merchant_name"] ||
    parsed.fields["address"] ||
    parsed.fields["host"] ||
    "an external account"
  );
}

/**
 * Builds a default headline and summary for QR-only images (no surrounding message text).
 */
export function buildStandaloneQrSummary(parsedQrs: ParsedQr[]): {
  headline: string;
  summary: string;
} {
  const primary = parsedQrs[0];
  if (!primary) {
    return {
      headline: "QR code detected",
      summary:
        "No surrounding message text was found. Verify the source of this QR code before scanning.",
    };
  }

  if (primary.kind === "upi_mandate") {
    return {
      headline: "This is a UPI mandate QR code",
      summary:
        "Scanning this code sets up a recurring debit from your account. Never approve a mandate to receive money.",
    };
  }

  if (primary.kind === "upi" || primary.kind === "emv_merchant" || primary.isPaymentRequest) {
    return {
      headline: "This is a payment QR code",
      summary:
        "Only scan a payment QR to PAY someone. Never to receive money.",
    };
  }

  if (primary.kind === "url") {
    return {
      headline: "This QR code opens a web link",
      summary:
        primary.warnings.length > 0
          ? `This QR points to ${primary.fields["host"] || "a web link"} and triggered link warnings.`
          : `This QR opens ${primary.fields["url"] || "a web link"}. Verify the destination before signing in or paying.`,
    };
  }

  return {
    headline: "QR code detected",
    summary:
      "This image contains a QR code with no surrounding message text. Verify its source before acting.",
  };
}
