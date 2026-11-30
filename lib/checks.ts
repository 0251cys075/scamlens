import kaggleThreatIntel from "./kaggleThreatIntel.json";
import { parseQrPayload } from "./paymentParsers";
import { SCORING_WEIGHTS } from "./scoringConfig";
import type { CheckResult, Tactic } from "./types";

export interface ThreatIntelPhrase {
  phrase: string;
  category: string;
  weight?: number;
  scamHits?: number;
  safeHits?: number;
}

export interface ThreatIntelData {
  version: number;
  generatedAt: string;
  stats: {
    totalRowsScanned: number;
    scamRows: number;
    safeRows: number;
    domainsCount: number;
    phrasesCount: number;
  };
  scamDomains: string[];
  suspiciousTlds: string[];
  highRiskPhrases: ThreatIntelPhrase[];
}

const threatIntel = kaggleThreatIntel as ThreatIntelData;
const scamDomainSet = new Set(
  (threatIntel.scamDomains ?? []).map((d) => d.toLowerCase().trim()).filter(Boolean),
);
const suspiciousTlds = (threatIntel.suspiciousTlds ?? []).map((t) => t.toLowerCase());

export interface KaggleMatchResult {
  matchedDomains: string[];
  matchedPhrases: ThreatIntelPhrase[];
  check: CheckResult | null;
}

function extractHost(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    return new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s"'<>()]+|\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s"'<>()]*/gi);
  return matches ? Array.from(new Set(matches.map((u) => u.replace(/[.,;!?)]+$/, "")))) : [];
}

/**
 * Checks extracted URLs and OCR/AI text against Kaggle scam domains and
 * recurring high-signal scam phrases in lib/kaggleThreatIntel.json.
 */
export function evaluateKaggleThreatIntel(input: {
  text: string;
  urls?: string[];
}): KaggleMatchResult {
  const lowerText = input.text.toLowerCase();
  const candidateUrls = [
    ...(input.urls ?? []),
    ...extractUrlsFromText(input.text),
  ];

  const matchedDomains: string[] = [];
  for (const url of candidateUrls) {
    const host = extractHost(url);
    if (!host) continue;
    if (scamDomainSet.has(host)) {
      if (!matchedDomains.includes(host)) matchedDomains.push(host);
      continue;
    }
    // Check parent domain match (e.g. login.bad-domain.xyz -> bad-domain.xyz)
    const parts = host.split(".");
    if (parts.length > 2) {
      const root = parts.slice(-2).join(".");
      if (scamDomainSet.has(root) && !matchedDomains.includes(root)) {
        matchedDomains.push(root);
      }
    }
    if (
      suspiciousTlds.some((tld) => host.endsWith(tld)) &&
      !matchedDomains.includes(host)
    ) {
      matchedDomains.push(host);
    }
  }

  const matchedPhrases: ThreatIntelPhrase[] = [];
  for (const entry of threatIntel.highRiskPhrases ?? []) {
    if (!entry.phrase) continue;
    if (lowerText.includes(entry.phrase.toLowerCase())) {
      matchedPhrases.push(entry);
      if (matchedPhrases.length >= 4) break;
    }
  }

  if (matchedDomains.length === 0 && matchedPhrases.length === 0) {
    return { matchedDomains: [], matchedPhrases: [], check: null };
  }

  const evidenceParts: string[] = [];
  if (matchedDomains.length > 0) {
    evidenceParts.push(`Matches known scam domain (${matchedDomains[0]})`);
  }
  if (matchedPhrases.length > 0) {
    const topQuoted = matchedPhrases
      .slice(0, 2)
      .map((p) => `"${p.phrase}"`)
      .join(", ");
    evidenceParts.push(`Matches Kaggle scam patterns: ${topQuoted}`);
  }

  const strongMatch = matchedDomains.length > 0 || matchedPhrases.length >= 2;
  const maxPhraseWeight = matchedPhrases.reduce(
    (max, p) => Math.max(max, p.weight ?? 15),
    0,
  );
  const points = matchedDomains.length > 0
    ? 25
    : strongMatch
      ? Math.max(20, maxPhraseWeight)
      : Math.min(20, maxPhraseWeight || 15);

  return {
    matchedDomains,
    matchedPhrases,
    check: {
      name: "Known scam pattern match",
      source: "rule",
      result: strongMatch ? "fail" : "warn",
      evidence: evidenceParts.join("; ") + ".",
      points,
    },
  };
}

/**
 * Deterministic rule extraction over raw message text (used by the Kaggle
 * offline benchmark and reusable for OCR text analysis).
 */
export function buildRawAnalysisFromText(text: string): {
  scam_kind: string;
  kill_chain_stage: string;
  confidence: number;
  entities: {
    urls: string[];
    payment_handles: string[];
    payment_requested: boolean;
    claimed_brand?: string;
  };
  tactics: Tactic[];
  ocr_text: string;
} {
  const urls = extractUrlsFromText(text);
  const tactics: Tactic[] = [];

  const moneyMatch = text.match(
    /\b(?:send|transfer|pay|deposit|wire|remit|purchase|buy)\s+(?:usdt|btc|money|funds|cash|a\s+fee|the\s+fee|gift\s*cards?|it|this|to\b|[₹£$]\s?\d|\d)|\b(?:can you|please|you must|need you to|required to)\s+(?:send|transfer|pay|deposit|wire)\b|\b(?:customs|clearance|processing|registration|verification|activation|refundable|redelivery)\s+(?:fee|deposit|charge)\b|\b(?:claim|collect|won|awarded)\s+(?:your\s+)?(?:prize|reward|cash|voucher|bonus|[₹£$]\s?\d)\b/i,
  );
  const paymentRequested = Boolean(
    moneyMatch ||
      /\b(requests?\s+payment|pay now|send money|urgent transfer|pay (?:the )?fee|text \w+ to \d{4,6}|call 08\d{2,}|150p\/msg|£\d{3,4}\s*cash)\b/i.test(
        text,
      ),
  );
  if (moneyMatch) {
    tactics.push({
      type: "money_request",
      quote: moneyMatch[0].trim(),
      reason: "Requests a payment, fee, or money transfer.",
    });
  }

  const paymentHandleMatches =
    text.match(
      /\b[a-z0-9._-]+@(?:upi|ybl|oksbi|okicici|okaxis|okhdfcbank|paytm|ibl|axl)\b|\b\d{2}-\d{2}-\d{2}\b|\b(?:send|transfer|deposit|pay)[^.!?\n]{0,30}\b(?:account|acct|iban|routing)\s*(?:no|number|#|:)?\s*[a-z0-9-]{6,}|\b(?:rbi|clearance|safe)\s+verification\s+account\b/gi,
    ) ?? [];
  const firstPaymentHandle = paymentHandleMatches[0];
  if (firstPaymentHandle) {
    tactics.push({
      type: "new_payment_details",
      quote: firstPaymentHandle.trim(),
      reason: "Includes bank account, sort code, or UPI payment details.",
    });
  }

  const authorityMatch = text.match(
    /\b(cbi cyber cell|cyber cell|arrest warrant|digital arrest|local police will arrest|rbi verification|income tax department|customs officer|magistrate|court summons|enforcement directorate)\b[^.!?\n]{0,60}/i,
  );
  if (authorityMatch) {
    tactics.push({
      type: "authority_impersonation",
      quote: authorityMatch[0].trim(),
      reason: "Claims law enforcement, tax, customs, or central bank authority.",
    });
  }

  const coercionMatch = text.match(
    /\b(digital arrest|stay on (?:this |the )?(?:video )?call|do not hang up|don'?t hang up|don'?t tell anyone|keep your camera on|legal action will be taken|will arrest you|warrant issued against)\b[^.!?\n]{0,60}/i,
  );
  if (coercionMatch) {
    tactics.push({
      type: "isolation_coercion",
      quote: coercionMatch[0].trim(),
      reason: "Pressures the victim to stay isolated or threatens arrest/extortion.",
    });
  }

  const avoidsCallMatch = text.match(
    /\b(don'?t call(?: this number)?|do not call|can'?t call|cannot call|phone(?: is)? broken|mic broken|no signal|text only|only text right now)\b[^.!?\n]{0,60}/i,
  );
  if (avoidsCallMatch) {
    tactics.push({
      type: "avoids_calling",
      quote: avoidsCallMatch[0].trim(),
      reason: "Discourages calling to prevent voice verification.",
    });
  }

  const urgencyMatch = text.match(
    /\b(urgent(?:ly| action)?|immediately or|within \d+ hours?|before (?:end of day|\d+\s*(?:am|pm))|expires? (?:soon|today|in \d+)|account (?:is |will be |has been )?(?:suspended|locked|blocked|closed)|act now|last chance|final (?:notice|warning)|selected as a winner|you have won)\b[^.!?\n]{0,60}/i,
  );
  if (urgencyMatch) {
    tactics.push({
      type: "urgency",
      quote: urgencyMatch[0].trim(),
      reason: "Uses deadlines or threats to rush a decision.",
    });
  }

  const scamKind = authorityMatch || coercionMatch
    ? "video_call_scam"
    : urls.length > 0
      ? "phishing"
      : paymentRequested
        ? "payment_fraud"
        : "other";

  return {
    scam_kind: scamKind,
    kill_chain_stage: paymentRequested
      ? "5_payment"
      : coercionMatch || avoidsCallMatch
        ? "4_isolation"
        : urgencyMatch
          ? "3_urgency"
          : "1_hook",
    confidence: Math.min(0.95, 0.5 + tactics.length * 0.12),
    entities: {
      urls,
      payment_handles: paymentHandleMatches,
      payment_requested: paymentRequested,
    },
    tactics,
    ocr_text: text,
  };
}

export function evaluateQrPayloads(input: {
  qrPayloads: string[];
  userExpectsToReceiveMoney: boolean;
  claimedBrand?: string;
  isStandaloneQr?: boolean;
}): CheckResult | null {
  if (!input.qrPayloads || input.qrPayloads.length === 0) return null;

  let bestCheck: CheckResult | null = null;
  const pickHigher = (candidate: CheckResult) => {
    if (!bestCheck || candidate.points > bestCheck.points) {
      bestCheck = candidate;
    }
  };

  for (const raw of input.qrPayloads.slice(0, 5)) {
    const parsed = parseQrPayload(raw);

    // 1. QR payment direction (+35 pts, or +75 pts for standalone mandate/crypto)
    if (parsed.kind === "upi_mandate") {
      pickHigher({
        name: "QR payment direction",
        source: "rule",
        result: "fail",
        evidence:
          "UPI mandate QR code authorizes recurring debits from your account.",
        points: input.isStandaloneQr ? 75 : 35,
      });
    } else if (
      input.userExpectsToReceiveMoney &&
      (parsed.kind === "upi_pay" ||
        parsed.kind === "emvco" ||
        parsed.kind === "crypto")
    ) {
      pickHigher({
        name: "QR payment direction",
        source: "rule",
        result: "fail",
        evidence:
          "Message claims you will receive money, but the QR code initiates an outgoing payment.",
        points: 35,
      });
    }

    // 2. QR destination (+25 pts, or +75 pts for standalone suspicious URL QR)
    if (parsed.kind === "url" && parsed.warnings.length > 0) {
      pickHigher({
        name: "QR destination",
        source: "rule",
        result: "fail",
        evidence: parsed.warnings[0],
        points: input.isStandaloneQr ? 75 : 25,
      });
    }

    // 3. QR merchant mismatch (+20 pts, warn)
    if (input.claimedBrand) {
      const payeeName = (
        parsed.fields["pn"] ||
        parsed.fields["merchant_name"] ||
        parsed.fields["pa"] ||
        ""
      )
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const brandToken = input.claimedBrand
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      if (
        brandToken.length >= 3 &&
        payeeName.length >= 2 &&
        !payeeName.includes(brandToken) &&
        !brandToken.includes(payeeName)
      ) {
        pickHigher({
          name: "QR merchant mismatch",
          source: "rule",
          result: "warn",
          evidence: `QR payee "${parsed.fields["pn"] || parsed.fields["merchant_name"] || parsed.fields["pa"]}" does not match claimed brand "${input.claimedBrand}".`,
          points: 20,
        });
      }
    }

    // 4. QR integrity (+15 pts, or +75 pts for standalone tampered EMVCo)
    if (
      parsed.kind === "emvco" &&
      parsed.warnings.some((w) => /integrity check failed|CRC/i.test(w))
    ) {
      pickHigher({
        name: "QR integrity",
        source: "rule",
        result: input.isStandaloneQr ? "fail" : "warn",
        evidence:
          parsed.warnings.find((w) => /integrity check failed|CRC/i.test(w)) ??
          "EMVCo QR CRC check failed.",
        points: input.isStandaloneQr ? 75 : 15,
      });
    }

    // 5. Standalone QR defaults when there is no surrounding chat text
    if (input.isStandaloneQr) {
      if (parsed.kind === "crypto") {
        pickHigher({
          name: "Standalone crypto QR",
          source: "rule",
          result: "fail",
          evidence:
            "Standalone crypto payment QR — transfers are irreversible once sent.",
          points: 75,
        });
      } else if (parsed.kind === "upi_pay" || parsed.kind === "emvco") {
        const payee =
          parsed.fields["pn"] ||
          parsed.fields["pa"] ||
          parsed.fields["merchant_name"] ||
          "an external account";
        pickHigher({
          name: "Standalone payment QR",
          source: "rule",
          result: "warn",
          evidence: `Initiates an outgoing payment to ${payee}. Never scan it if someone promised you a refund, prize, or payment.`,
          points: 50,
        });
      } else if (parsed.kind === "url" || parsed.kind === "unknown") {
        pickHigher({
          name: "Standalone QR code",
          source: "rule",
          result: "warn",
          evidence:
            "Standalone QR code with no surrounding message context — verify the sender before opening.",
          points: 35,
        });
      }
    }
  }

  return bestCheck;
}

export { SCORING_WEIGHTS };
