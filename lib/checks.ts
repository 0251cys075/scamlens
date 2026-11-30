import kaggleThreatIntel from "./kaggleThreatIntel.json";
import type { DomainForensicsEntry } from "./domainForensics";
import { parseQrPayload, type ParsedQr } from "./paymentParsers";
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

export function evaluateQrChecks(input: {
  qrItems: ParsedQr[];
  intent?: "pay" | "receive" | "unsure";
  userExpectsToReceiveMoney?: boolean;
  claimedBrand?: string;
  senderHandle?: string;
}): CheckResult[] {
  const items = input.qrItems ?? [];
  if (items.length === 0) return [];

  const results: CheckResult[] = [];

  // 1. "QR code checks": parser warnings (bad checksum +15, mandate +30, other warnings +15)
  let parserPoints = 0;
  let parserResult: "pass" | "warn" | "fail" = "pass";
  const parserEvidenceParts: string[] = [];

  let parserEvidenceKey: string | undefined = "check.ev.qr_checks_pass";

  for (const item of items) {
    if (item.kind === "upi_mandate") {
      parserPoints = Math.max(parserPoints, 30);
      parserResult = "fail";
      parserEvidenceKey = "check.ev.qr_checks_mandate";
      parserEvidenceParts.push("UPI mandate QR sets up a recurring debit.");
    } else if (
      item.kind === "emv_merchant" &&
      item.warnings.some((w) => /checksum|CRC/i.test(w))
    ) {
      parserPoints = Math.max(parserPoints, 15);
      if (parserResult === "pass") parserResult = "warn";
      parserEvidenceKey = undefined;
      parserEvidenceParts.push(
        item.warnings.find((w) => /checksum|CRC/i.test(w)) ??
          "EMVCo QR checksum mismatch.",
      );
    } else if (item.kind === "crypto") {
      parserPoints = Math.max(parserPoints, 15);
      if (parserResult === "pass") parserResult = "warn";
      parserEvidenceKey = "check.ev.qr_checks_crypto";
      parserEvidenceParts.push("Crypto payments cannot be reversed.");
    } else if (item.kind === "other" && item.warnings.length > 0) {
      parserPoints = Math.max(parserPoints, 15);
      if (parserResult === "pass") parserResult = "warn";
      parserEvidenceKey = undefined;
      parserEvidenceParts.push(item.warnings[0]);
    } else if (item.warnings.length > 0 && item.kind !== "url") {
      parserPoints = Math.max(parserPoints, 15);
      if (parserResult === "pass") parserResult = "warn";
      parserEvidenceKey = undefined;
      parserEvidenceParts.push(item.warnings[0]);
    }
  }

  results.push({
    name: "QR code checks",
    source: "rule",
    result: parserResult,
    evidence:
      parserEvidenceParts.length > 0
        ? parserEvidenceParts.join(" ")
        : "QR structure and checksum checks passed.",
    ...(parserEvidenceKey ? { evidenceKey: parserEvidenceKey } : {}),
    points: parserPoints,
  });

  // 2. "QR destination": lookalike, shortener, raw IP, or punycode URL (+25)
  const riskyUrlItem = items.find(
    (item) =>
      item.kind === "url" &&
      item.warnings.some((w) =>
        /Shortened URL|Raw IP|Punycode|Suspicious or lookalike|Non-HTTPS/i.test(w),
      ),
  );
  if (riskyUrlItem) {
    const destWarning =
      riskyUrlItem.warnings.find((w) =>
        /Shortened URL|Raw IP|Punycode|Suspicious or lookalike/i.test(w),
      ) ?? riskyUrlItem.warnings[0];
    results.push({
      name: "QR destination",
      source: "rule",
      result: "fail",
      evidence: destWarning,
      points: 25,
    });
  } else {
    results.push({
      name: "QR destination",
      source: "rule",
      result: "pass",
      evidence: "No suspicious QR link destination detected.",
      evidenceKey: "check.ev.qr_dest_pass",
      points: 0,
    });
  }

  // 3. "QR merchant mismatch": payee or merchant name does not match claimed brand or sender (+20)
  const referenceName = (input.claimedBrand || input.senderHandle || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  let mismatchEvidence: string | null = null;
  let mismatchParams: Record<string, string> | undefined;

  if (referenceName.length >= 3) {
    for (const item of items) {
      const payeeRaw =
        item.fields["pn"] ||
        item.fields["merchant_name"] ||
        item.fields["pa"] ||
        "";
      const payeeToken = payeeRaw.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (
        payeeToken.length >= 2 &&
        !payeeToken.includes(referenceName) &&
        !referenceName.includes(payeeToken)
      ) {
        const brandLabel = input.claimedBrand || input.senderHandle || "";
        mismatchEvidence = `QR payee "${payeeRaw}" does not match "${brandLabel}".`;
        mismatchParams = { payee: payeeRaw, brand: brandLabel };
        break;
      }
    }
  }

  results.push({
    name: "QR merchant mismatch",
    source: "rule",
    result: mismatchEvidence ? "warn" : "pass",
    evidence:
      mismatchEvidence ??
      "No mismatch between QR payee and claimed brand/sender.",
    evidenceKey: mismatchEvidence
      ? "check.ev.qr_mismatch_fail"
      : "check.ev.qr_mismatch_pass",
    ...(mismatchParams ? { evidenceParams: mismatchParams } : {}),
    points: mismatchEvidence ? 20 : 0,
  });

  // 4. "QR payment direction": payment-request QR AND (intent === "receive" OR AI says sender promises money/refund/prize) (+35)
  const hasPaymentQr = items.some((item) => item.isPaymentRequest);
  const expectsReceive =
    input.intent === "receive" ||
    (input.intent !== "pay" && Boolean(input.userExpectsToReceiveMoney));

  if (hasPaymentQr && expectsReceive) {
    results.push({
      name: "QR payment direction",
      source: "rule",
      result: "fail",
      evidence:
        "This is a payment-request QR that sends money out, even though you expect to receive money, a refund, or a prize.",
      evidenceKey: "check.ev.qr_direction_fail",
      points: 35,
    });
  } else {
    results.push({
      name: "QR payment direction",
      source: "rule",
      result: "pass",
      evidence: hasPaymentQr
        ? "Payment QR direction matches paying out (never scan to receive money)."
        : "QR code does not initiate a payment request.",
      evidenceKey: hasPaymentQr
        ? "check.ev.qr_direction_pay_pass"
        : "check.ev.qr_direction_nopay_pass",
      points: 0,
    });
  }

  return results;
}

export function evaluateQrPayloads(input: {
  qrPayloads: string[];
  userExpectsToReceiveMoney: boolean;
  claimedBrand?: string;
  intent?: "pay" | "receive" | "unsure";
}): CheckResult[] {
  const qrItems = (input.qrPayloads ?? []).slice(0, 5).map(parseQrPayload);
  return evaluateQrChecks({
    qrItems,
    intent: input.intent,
    userExpectsToReceiveMoney: input.userExpectsToReceiveMoney,
    claimedBrand: input.claimedBrand,
  });
}

/**
 * Evaluates RDAP domain age and punycode/homograph forensics into CheckResult rows.
 * Avoids double-counting points if generic suspicious-link/QR checks already fired on the same domain.
 */
export function evaluateDomainForensics(
  entries: DomainForensicsEntry[],
  alreadyFlaggedHosts: Set<string> = new Set(),
): CheckResult[] {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const results: CheckResult[] = [];

  // 1. Domain age (pick highest-risk entry: <30d = +30, 30..180d = +15, unavailable = 0)
  let bestAgeCheck: CheckResult | null = null;
  for (const entry of entries) {
    if (entry.status === "ok" && typeof entry.ageDays === "number") {
      if (entry.ageDays < 30) {
        const candidate: CheckResult = {
          name: "Domain age",
          source: "rule",
          result: "fail",
          evidence: `Domain registered ${entry.ageDays} days ago (${entry.rootDomain})`,
          evidenceKey: "check.ev.domain_age_days",
          evidenceParams: { days: entry.ageDays, domain: entry.rootDomain },
          points: 30,
        };
        if (!bestAgeCheck || candidate.points > bestAgeCheck.points) {
          bestAgeCheck = candidate;
        }
      } else if (entry.ageDays <= 180) {
        const candidate: CheckResult = {
          name: "Domain age",
          source: "rule",
          result: "warn",
          evidence: `Domain registered ${entry.ageDays} days ago (${entry.rootDomain})`,
          evidenceKey: "check.ev.domain_age_days",
          evidenceParams: { days: entry.ageDays, domain: entry.rootDomain },
          points: 15,
        };
        if (!bestAgeCheck || candidate.points > bestAgeCheck.points) {
          bestAgeCheck = candidate;
        }
      }
    }
  }

  if (bestAgeCheck) {
    results.push(bestAgeCheck);
  } else {
    const unavailable = entries.find((e) => e.status === "unavailable");
    if (unavailable) {
      results.push({
        name: "Domain age",
        source: "rule",
        result: "pass",
        evidence: `Registry age couldn't be checked (${unavailable.rootDomain})`,
        evidenceKey: "check.ev.domain_age_unavailable",
        evidenceParams: { domain: unavailable.rootDomain },
        points: 0,
      });
    } else {
      const oldest = entries[0];
      if (oldest && typeof oldest.ageDays === "number") {
        results.push({
          name: "Domain age",
          source: "rule",
          result: "pass",
          evidence: `Domain registered ${oldest.ageDays} days ago (${oldest.rootDomain})`,
          evidenceKey: "check.ev.domain_age_days",
          evidenceParams: { days: oldest.ageDays, domain: oldest.rootDomain },
          points: 0,
        });
      }
    }
  }

  // 2. Disguised domain (punycode / IDN homograph)
  const punycodeEntry = entries.find((e) => e.isPunycode);
  if (punycodeEntry) {
    const alreadyCounted =
      alreadyFlaggedHosts.has(punycodeEntry.domain) ||
      alreadyFlaggedHosts.has(punycodeEntry.rootDomain);
    results.push({
      name: "Disguised domain",
      source: "rule",
      result: "fail",
      evidence: `Uses punycode / lookalike characters (${punycodeEntry.domain})`,
      evidenceKey: "check.ev.disguised_domain",
      evidenceParams: { domain: punycodeEntry.domain },
      points: alreadyCounted ? 0 : 25,
    });
  }

  return results;
}

export { SCORING_WEIGHTS };
