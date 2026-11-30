import type {
  AnalysisResult,
  CheckResult,
  KillChainStage,
  RiskLabel,
  ScamKind,
  Tactic,
} from "./types";
import { SCORING_WEIGHTS } from "./scoringConfig";
import {
  evaluateDomainForensics,
  evaluateKaggleThreatIntel,
  evaluateQrChecks,
} from "./checks";
import {
  extractHostname,
  getRegistrableRootDomain,
  type DomainForensicsEntry,
} from "./domainForensics";
import { buildStandaloneQrSummary, parseQrPayload } from "./paymentParsers";
import type { ParsedQr } from "./paymentParsers";

export interface RawAnalysisResponse {
  image_type?: string;
  confidence?: number;
  visible_text_found?: boolean;
  scam_kind?: ScamKind | string;
  kill_chain_stage?: KillChainStage | string | null;
  ocr_text?: string;
  user_expects_to_receive_money?: boolean;
  qrPayloads?: string[];
  qr?: {
    items?: ParsedQr[];
    intent?: "pay" | "receive" | "unsure";
  };
  isStandaloneQr?: boolean;
  isAudio?: boolean;
  domainForensics?: DomainForensicsEntry[];
  headline?: string;
  summary?: string;
  entities?: {
    urls?: string[];
    phone_numbers?: string[];
    payment_handles?: string[];
    social_handles?: string[];
    claimed_brand?: string;
    payment_requested?: boolean;
    amount?: number;
    currency?: string;
    sender_email?: string;
  };
  tactics?: Tactic[];
  next_step_prediction?: string;
  next_message_preview?: string;
  verification_question?: string | null;
}

const VALID_SCAM_KINDS: ReadonlySet<ScamKind> = new Set([
  "phishing",
  "fake_job",
  "payment_fraud",
  "impersonation",
  "video_call_scam",
  "delivery_scam",
  "investment",
  "other",
]);

const VALID_KILL_CHAIN_STAGES: ReadonlySet<KillChainStage> = new Set([
  "1_hook",
  "2_trust",
  "3_urgency",
  "4_isolation",
  "5_payment",
]);

const URL_SHORTENER_PATTERN =
  /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|rb\.gy|is\.gd|cutt\.ly|shorturl\.at)\b/i;

function normalizeScamKind(kind: unknown): ScamKind {
  if (typeof kind === "string" && VALID_SCAM_KINDS.has(kind as ScamKind)) {
    return kind as ScamKind;
  }
  return "other";
}

function normalizeKillChainStage(stage: unknown): KillChainStage {
  if (
    typeof stage === "string" &&
    VALID_KILL_CHAIN_STAGES.has(stage as KillChainStage)
  ) {
    return stage as KillChainStage;
  }
  return "1_hook";
}

function normalizeCheckKey(label: string): string {
  return label.toLowerCase().trim().replace(/[_-]+/g, " ");
}

function deduplicateTactics(rawTactics: unknown): Tactic[] {
  if (!Array.isArray(rawTactics)) return [];
  const seen = new Set<string>();
  const deduped: Tactic[] = [];

  for (const item of rawTactics) {
    if (
      !item ||
      typeof item !== "object" ||
      typeof (item as Tactic).type !== "string" ||
      typeof (item as Tactic).quote !== "string"
    ) {
      continue;
    }
    const tactic = item as Tactic;
    const key = tactic.type.toLowerCase().trim();
    const canonicalKey = normalizeCheckKey(tactic.type);
    if (!key || seen.has(key) || seen.has(canonicalKey)) {
      continue;
    }
    seen.add(key);
    seen.add(canonicalKey);
    deduped.push({
      type: tactic.type.trim(),
      quote: tactic.quote.trim(),
      reason: typeof tactic.reason === "string" ? tactic.reason.trim() : "",
    });
  }

  return deduped;
}

function findMatchingTactic(tactics: Tactic[], keywords: RegExp): Tactic | undefined {
  return tactics.find(
    (t) =>
      keywords.test(t.type) ||
      keywords.test(t.reason) ||
      keywords.test(t.quote),
  );
}

function createScanId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const SUSPICIOUS_HOST_PATTERNS =
  /\.(xyz|top|click|link|tk|ml|ga|cf|gq|cfd|shop|vip|cc|icu|example|test|invalid)$|(verify|claim|wallet|secure|login|update|confirm|billing|prize|recover)-|-(verify|confirm|claim|prize|recover|wallet|login)/i;

function isSuspiciousUrl(url: string, claimedBrand?: string): boolean {
  const lower = url.toLowerCase();
  if (URL_SHORTENER_PATTERN.test(lower)) return true;
  if (/^http:\/\//i.test(lower)) return true;
  if (/https?:\/\/\d{1,3}(\.\d{1,3}){3}/.test(lower)) return true;
  try {
    const host = new URL(
      lower.startsWith("http") ? lower : `https://${lower}`,
    ).hostname.replace(/^www\./, "");
    if (SUSPICIOUS_HOST_PATTERNS.test(host)) return true;
    if (claimedBrand) {
      const brandToken = claimedBrand.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (brandToken.length >= 3 && !host.includes(brandToken)) return true;
    }
  } catch {
    return true;
  }
  return false;
}

export function scoreAnalysis(
  raw: RawAnalysisResponse,
  previewUrl = "",
): AnalysisResult {
  const entities = raw.entities ?? {};
  const tactics = deduplicateTactics(raw.tactics);

  const scamKind = normalizeScamKind(raw.scam_kind);
  const killChainStage = normalizeKillChainStage(raw.kill_chain_stage);
  const confidence =
    typeof raw.confidence === "number" && Number.isFinite(raw.confidence)
      ? Math.max(0, Math.min(1, raw.confidence))
      : 0.5;

  const checks: CheckResult[] = [];
  const usedTactics = new Set<Tactic>();
  const seenCheckKeys = new Set<string>();

  const registerCheck = (check: CheckResult) => {
    const key = check.name.toLowerCase().trim();
    const canonicalKey = normalizeCheckKey(check.name);
    if (seenCheckKeys.has(key) || seenCheckKeys.has(canonicalKey)) {
      return;
    }
    seenCheckKeys.add(key);
    seenCheckKeys.add(canonicalKey);
    checks.push(check);
  };

  // 1. Rule: Money / payment request (+30)
  const paymentTactic = findMatchingTactic(
    tactics,
    /money[_ ]request|money|payment|pay|fee|deposit|transfer|refund|pin|crypto|usdt/i,
  );
  if (
    entities.payment_requested ||
    (paymentTactic &&
      (/money[_ ]request/i.test(paymentTactic.type) ||
        /\b(send|transfer|pay|deposit|fee|wire|gift card)\b/i.test(
          `${paymentTactic.quote} ${paymentTactic.reason}`,
        )))
  ) {
    const amountText =
      entities.amount !== undefined && entities.amount !== null && entities.currency
        ? ` (${entities.currency} ${entities.amount})`
        : "";
    if (paymentTactic) usedTactics.add(paymentTactic);
    registerCheck({
      name: "Money request",
      source: "rule",
      result: "fail",
      evidence:
        amountText || entities.payment_requested
          ? `Asks you to send or approve a payment${amountText}.`
          : paymentTactic?.reason || paymentTactic?.quote || "Asks you to send or approve a payment.",
      ...(amountText || entities.payment_requested
        ? {
            evidenceKey: "check.ev.money_request_fail",
            evidenceParams: { amount: amountText },
          }
        : {}),
      points: 30,
    });
  } else if (paymentTactic) {
    usedTactics.add(paymentTactic);
    registerCheck({
      name: "Money request",
      source: "rule",
      result: "warn",
      evidence: paymentTactic.reason || paymentTactic.quote,
      points: 20,
    });
  } else {
    registerCheck({
      name: "Money request",
      source: "rule",
      result: "pass",
      evidence: "No payment request detected.",
      evidenceKey: "check.ev.money_request_pass",
      points: 0,
    });
  }

  // 2. Rule: Suspicious links (+25 fail / +10 warn)
  const urls = Array.isArray(entities.urls) ? entities.urls.filter(Boolean) : [];
  if (urls.length > 0) {
    const suspicious = urls.some((u) => isSuspiciousUrl(u, entities.claimed_brand));
    registerCheck({
      name: "Suspicious links",
      source: "rule",
      result: suspicious ? "fail" : "warn",
      evidence: `Contains link: ${urls[0]}`,
      evidenceKey: "check.ev.suspicious_links_found",
      evidenceParams: { url: urls[0] },
      points: suspicious ? 25 : 10,
    });
  } else {
    registerCheck({
      name: "Suspicious links",
      source: "rule",
      result: "pass",
      evidence: "No links in the message.",
      evidenceKey: "check.ev.suspicious_links_pass",
      points: 0,
    });
  }

  // 3. Rule: New payment details / bank account / sort code / UPI (+25)
  const paymentHandles = Array.isArray(entities.payment_handles)
    ? entities.payment_handles.filter(Boolean)
    : [];
  const paymentDetailsTactic = findMatchingTactic(
    tactics,
    /new[_ ]payment[_ ]details|bank[_ ]?(account|details|transfer)|sort[_ ]?code|\b\d{2}[-\s]\d{2}[-\s]\d{2}\b|account[_ ]?(no|number)|iban|routing|bic|swift|\bbsb\b|\bupi\b|\bvpa\b|@[a-z0-9]*(upi|ybl|oksbi|okicici|okaxis|okhdfcbank|paytm|ibl|axl)\b|zelle|venmo|cashapp|paypal|wallet|friend'?s account/i,
  );
  if (paymentHandles.length > 0 || paymentDetailsTactic) {
    if (paymentDetailsTactic) usedTactics.add(paymentDetailsTactic);
    registerCheck({
      name: "New payment details",
      source: "rule",
      result: "fail",
      evidence:
        paymentHandles.length > 0
          ? `Includes payment/account details: ${paymentHandles[0]}`
          : paymentDetailsTactic?.reason ||
            paymentDetailsTactic?.quote ||
            "Shares bank account, sort code, or UPI payment details.",
      ...(paymentHandles.length > 0
        ? {
            evidenceKey: "check.ev.payment_details_found",
            evidenceParams: { handle: paymentHandles[0] },
          }
        : {}),
      points: 25,
    });
  } else {
    registerCheck({
      name: "New payment details",
      source: "rule",
      result: "pass",
      evidence: "No external payment handles or bank details found.",
      evidenceKey: "check.ev.payment_details_pass",
      points: 0,
    });
  }

  // 4. AI: Urgency / time pressure (+10)
  const urgencyTactic = findMatchingTactic(
    tactics,
    /urgen|deadline|expire|scarcity|limited|now|today|hours|minutes|fast|immediately|asap/i,
  );
  if (urgencyTactic) {
    usedTactics.add(urgencyTactic);
    registerCheck({
      name: "Urgency",
      source: "ai",
      result: "fail",
      evidence: urgencyTactic.reason || urgencyTactic.quote,
      points: SCORING_WEIGHTS.urgency,
    });
  } else {
    registerCheck({
      name: "Urgency",
      source: "ai",
      result: "pass",
      evidence: "No artificial time pressure detected.",
      evidenceKey: "check.ev.urgency_pass",
      points: 0,
    });
  }

  // 5. Rule: Authority impersonation (+30) — police, CBI, customs, RBI, tax, court officials
  const authorityPattern =
    /authority[_ ]impersonation|\b(police|cbi|ncb|cyber cell|customs|rbi|reserve bank|income tax|irs|hmrc|fbi|court|warrant|summons|magistrate|enforcement directorate|federal agent|narcotics|digital arrest)\b/i;
  const authorityTactic = findMatchingTactic(tactics, authorityPattern);
  const brandClaimsAuthority = Boolean(
    entities.claimed_brand && authorityPattern.test(entities.claimed_brand),
  );
  if (authorityTactic || brandClaimsAuthority) {
    if (authorityTactic) usedTactics.add(authorityTactic);
    registerCheck({
      name: "Authority impersonation",
      source: "rule",
      result: "fail",
      evidence:
        authorityTactic?.reason ||
        authorityTactic?.quote ||
        `Impersonates government/law-enforcement authority (${entities.claimed_brand}).`,
      points: SCORING_WEIGHTS.authority_impersonation,
    });
  }

  // 6. Rule: Isolation & coercion (+20) — digital arrest, staying on video call, secrecy, extortion
  const coercionTactic = findMatchingTactic(
    tactics,
    /isolation[_ ]coercion|digital arrest|stay on (?:this |the )?(?:video )?call|do not hang up|don'?t hang up|keep (?:your )?camera on|forbid|blackmail|extort|sextort|leak (?:your )?(?:video|photos)|arrest you|isolat|secret|don'?t tell|off-platform/i,
  );
  if (coercionTactic) {
    usedTactics.add(coercionTactic);
    registerCheck({
      name: "Isolation & coercion",
      source: "rule",
      result: "fail",
      evidence: coercionTactic.reason || coercionTactic.quote,
      points: SCORING_WEIGHTS.isolation_coercion,
    });
  }

  // 7. AI: Avoids calling / excuses to avoid phone verification (+15)
  const avoidsCallingTactic = findMatchingTactic(
    tactics,
    /avoids?[_ ]?(call|calling|phone|verif)|blocking[_ ]?verification|don'?t call|do not call|can'?t call|cannot call|no signal|mic broken|speaker broken|broken phone|in a meeting|can'?t talk|cannot talk|voice note/i,
  );
  if (avoidsCallingTactic) {
    usedTactics.add(avoidsCallingTactic);
    registerCheck({
      name: "Avoids calling",
      source: "ai",
      result: "fail",
      evidence: avoidsCallingTactic.reason || avoidsCallingTactic.quote,
      points: SCORING_WEIGHTS.avoids_calling,
    });
  } else {
    registerCheck({
      name: "Avoids calling",
      source: "ai",
      result: "pass",
      evidence: "No excuse to avoid calling or block verification detected.",
      evidenceKey: "check.ev.avoids_calling_pass",
      points: 0,
    });
  }

  // Mark canonical synonym keys so AI tactics never duplicate core checks under alternate labels
  seenCheckKeys.add("money_request");
  seenCheckKeys.add("authority_impersonation");
  seenCheckKeys.add("isolation_coercion");
  seenCheckKeys.add("new_payment_details");
  seenCheckKeys.add("avoids_calling");
  seenCheckKeys.add("avoids verification");
  seenCheckKeys.add("avoids_verification");
  seenCheckKeys.add("blocking verification");
  seenCheckKeys.add("suspicious_link");
  seenCheckKeys.add("suspicious link");

  // 8. Kaggle Threat Intel: Check extracted URLs and OCR/AI text against known scam domains & phrases
  const combinedIntelText = [
    raw.ocr_text,
    ...tactics.map((t) => `${t.quote} ${t.reason}`),
    entities.claimed_brand,
    ...paymentHandles,
  ]
    .filter(Boolean)
    .join(" ");
  const kaggleMatch = evaluateKaggleThreatIntel({
    text: combinedIntelText,
    urls,
  });
  if (kaggleMatch.check) {
    registerCheck(kaggleMatch.check);
  }

  // 9. QR code checks
  const qrPayloadsRaw = Array.isArray(raw.qrPayloads) ? raw.qrPayloads : [];
  const qrItems: ParsedQr[] =
    Array.isArray(raw.qr?.items) && raw.qr.items.length > 0
      ? raw.qr.items.slice(0, 5)
      : qrPayloadsRaw.slice(0, 5).map((payload) => parseQrPayload(payload));
  const qrIntent: "pay" | "receive" | "unsure" = raw.qr?.intent ?? "unsure";
  const meaningfulOcr = (raw.ocr_text ?? "")
    .replace(/---\s*Screenshot\s*\d+\s*---/g, "")
    .trim();
  const isQrOnly = Boolean(
    raw.isStandaloneQr ??
      (qrItems.length > 0 &&
        (raw.image_type === "qr_code" ||
          (meaningfulOcr.length < 8 && tactics.length === 0))),
  );
  if (qrItems.length > 0) {
    const qrChecks = evaluateQrChecks({
      qrItems,
      intent: qrIntent,
      userExpectsToReceiveMoney: raw.user_expects_to_receive_money ?? false,
      claimedBrand: entities.claimed_brand,
      senderHandle: entities.sender_email,
    });
    for (const check of qrChecks) {
      registerCheck(check);
    }
  }

  // 10. Link & Domain Forensics (RDAP age + punycode/homograph)
  const domainForensics = Array.isArray(raw.domainForensics)
    ? raw.domainForensics
    : [];
  if (domainForensics.length > 0) {
    const alreadyFlaggedHosts = new Set<string>();
    const suspiciousLinksCheck = checks.find(
      (c) => c.name === "Suspicious links" && c.points >= 25,
    );
    if (suspiciousLinksCheck) {
      for (const u of urls) {
        if (isSuspiciousUrl(u, entities.claimed_brand)) {
          const h = extractHostname(u);
          if (h) {
            alreadyFlaggedHosts.add(h);
            alreadyFlaggedHosts.add(getRegistrableRootDomain(h));
          }
        }
      }
    }
    const qrDestCheck = checks.find(
      (c) => c.name === "QR destination" && c.points >= 25,
    );
    if (qrDestCheck) {
      for (const item of qrItems) {
        if (item.kind === "url" && item.fields.host) {
          alreadyFlaggedHosts.add(item.fields.host);
          alreadyFlaggedHosts.add(getRegistrableRootDomain(item.fields.host));
        }
      }
    }
    const forensicsChecks = evaluateDomainForensics(
      domainForensics,
      alreadyFlaggedHosts,
    );
    for (const check of forensicsChecks) {
      registerCheck(check);
    }
  }

  // 11. AI: Remaining unique high-signal tactics
  for (const tactic of tactics) {
    if (usedTactics.has(tactic)) continue;
    registerCheck({
      name: tactic.type,
      source: "ai",
      result: "fail",
      evidence: tactic.reason || tactic.quote,
      points: SCORING_WEIGHTS.other_tactic,
    });
  }

  // Cap total score at 100 while keeping check points consistent with riskScore.
  let remainingBudget = 100;
  const boundedChecks = checks.map((check) => {
    const allowedPoints = Math.min(check.points, remainingBudget);
    remainingBudget -= allowedPoints;
    return { ...check, points: allowedPoints };
  });

  const riskScore = boundedChecks.reduce((sum, check) => sum + check.points, 0);

  let riskLabel: RiskLabel = "Safe";
  if (riskScore >= 70) {
    riskLabel = "Likely Scam";
  } else if (riskScore >= 30) {
    riskLabel = "Suspicious";
  }

  const standaloneQrCopy =
    isQrOnly && qrItems.length > 0
      ? buildStandaloneQrSummary(qrItems)
      : null;

  const headline =
    typeof raw.headline === "string" && raw.headline.trim().length > 0
      ? raw.headline.trim()
      : standaloneQrCopy
        ? standaloneQrCopy.headline
        : riskLabel === "Safe"
          ? "This message looks safe."
          : riskLabel === "Suspicious"
            ? "Check before you reply."
            : scamKind === "video_call_scam"
              ? "Hang up immediately — police and courts never conduct 'digital arrests' over video calls."
              : "Do not send any money.";

  const baseSummary =
    typeof raw.summary === "string" && raw.summary.trim().length > 0
      ? raw.summary.trim()
      : standaloneQrCopy
        ? standaloneQrCopy.summary
        : riskLabel === "Safe"
          ? "No strong scam indicators were found in this message. Still verify through an official channel if anything feels unexpected."
          : tactics.length > 0
            ? `Detected ${tactics.length} ${tactics.length === 1 ? "warning sign" : "warning signs"} matching ${scamKind.replace(/_/g, " ")} patterns.`
            : "Some risk signals were detected in this message. Verify the sender independently before acting.";

  const audioNote =
    "Analyzed what was said in the audio — ScamLens checks spoken tactics, not whether a voice is AI-cloned.";
  const isAudio = Boolean(raw.isAudio || raw.image_type === "audio_transcript");
  const summary = isAudio ? `${baseSummary} ${audioNote}` : baseSummary;

  const verificationQuestion =
    (scamKind === "impersonation" || scamKind === "video_call_scam") &&
    typeof raw.verification_question === "string" &&
    raw.verification_question.trim().length > 0
      ? raw.verification_question.trim()
      : undefined;

  const phoneNumbers = Array.isArray(entities.phone_numbers)
    ? entities.phone_numbers.filter(Boolean)
    : [];
  const socialHandles = Array.isArray(entities.social_handles)
    ? entities.social_handles.filter(Boolean)
    : [];
  const senderHandle =
    [
      entities.sender_email?.trim(),
      phoneNumbers[0]?.trim(),
      socialHandles[0]?.trim(),
      entities.claimed_brand?.trim(),
      paymentHandles[0]?.trim(),
    ].find((v) => Boolean(v && v.length > 0)) ?? undefined;

  return {
    scanId: createScanId(),
    isScamRelated: riskScore >= 30,
    confidence,
    scamKind,
    killChainStage,
    riskScore,
    riskLabel,
    headline,
    summary,
    ...(senderHandle ? { senderHandle } : {}),
    ...(urls.length > 0 ? { extractedUrls: urls } : {}),
    ...(paymentHandles.length > 0 ? { paymentDetails: paymentHandles } : {}),
    ...(qrItems.length > 0
      ? { qr: { items: qrItems, intent: qrIntent }, isQrOnly }
      : {}),
    ...(domainForensics.length > 0 ? { domainForensics } : {}),
    ...(isAudio ? { isAudio: true } : {}),
    tactics,
    checks: boundedChecks,
    nextStepPrediction:
      typeof raw.next_step_prediction === "string" &&
      raw.next_step_prediction.trim().length > 0
        ? raw.next_step_prediction.trim()
        : "Be cautious before replying, clicking links, or sending money.",
    nextMessagePreview:
      typeof raw.next_message_preview === "string"
        ? raw.next_message_preview.trim()
        : "",
    ...(verificationQuestion ? { verificationQuestion } : {}),
    imageUrl: previewUrl,
  };
}

/**
 * Recomputes the score and QR payment direction check in the browser when the
 * user selects their intent ("pay" | "receive" | "unsure") inside QrCard.
 */
export function recomputeQrIntent(
  result: AnalysisResult,
  intent: "pay" | "receive" | "unsure",
): AnalysisResult {
  if (!result.qr || result.qr.items.length === 0) return result;

  const updatedQrChecks = evaluateQrChecks({
    qrItems: result.qr.items,
    intent,
    senderHandle: result.senderHandle,
  });
  const directionCheck = updatedQrChecks.find(
    (c) => c.name === "QR payment direction",
  );

  const rawChecks = result.checks.map((c) => {
    if (c.name === "QR payment direction" && directionCheck) {
      return directionCheck;
    }
    return c;
  });

  if (
    directionCheck &&
    !rawChecks.some((c) => c.name === "QR payment direction")
  ) {
    rawChecks.push(directionCheck);
  }

  let remainingBudget = 100;
  const boundedChecks = rawChecks.map((check) => {
    const allowedPoints = Math.min(check.points, remainingBudget);
    remainingBudget -= allowedPoints;
    return { ...check, points: allowedPoints };
  });

  const riskScore = boundedChecks.reduce((sum, c) => sum + c.points, 0);
  let riskLabel: RiskLabel = "Safe";
  if (riskScore >= 70) riskLabel = "Likely Scam";
  else if (riskScore >= 30) riskLabel = "Suspicious";

  const headline = result.isQrOnly
    ? buildStandaloneQrSummary(result.qr.items).headline
    : riskLabel === "Safe"
      ? "This message looks safe."
      : riskLabel === "Suspicious"
        ? "Check before you reply."
        : result.scamKind === "video_call_scam"
          ? "Hang up immediately — police and courts never conduct 'digital arrests' over video calls."
          : "Do not send any money.";

  const summary = result.isQrOnly
    ? buildStandaloneQrSummary(result.qr.items).summary
    : result.summary;

  return {
    ...result,
    qr: { ...result.qr, intent },
    checks: boundedChecks,
    riskScore,
    riskLabel,
    isScamRelated: riskScore >= 30,
    headline,
    summary,
  };
}
