"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { useResult } from "@/components/ResultProvider";
import QrCard from "@/components/QrCard";
import WarningCardModal from "@/components/WarningCardModal";
import { LANGS, SUPPORTED, t, type LangCode } from "@/lib/i18n";
import { REGIONS } from "@/lib/regions";
import { recomputeQrIntent } from "@/lib/scoring";
import {
  buildSpokenVerdictScript,
  speakVerdict,
  stopSpeaking,
  type SpeechStatus,
} from "@/lib/speech";
import type {
  AnalysisResult,
  KillChainStage,
  RegionCode,
  ScamKind,
} from "@/lib/types";

const SCAM_KIND_LABELS: Record<ScamKind, string> = {
  phishing: "Phishing",
  fake_job: "Fake job",
  payment_fraud: "Payment fraud",
  impersonation: "Family impersonation",
  video_call_scam: "Video call scam",
  delivery_scam: "Delivery scam",
  investment: "Investment",
  other: "Other",
};

const SCAM_KIND_PHRASES: Record<ScamKind, string> = {
  phishing: "phishing",
  fake_job: "a fake job scam",
  payment_fraud: "payment fraud",
  impersonation: "family impersonation",
  video_call_scam: "a video call / digital arrest scam",
  delivery_scam: "a delivery scam",
  investment: "an investment scam",
  other: "a scam",
};

const KILL_CHAIN_STAGES: Array<{
  key: KillChainStage;
  name: string;
  subtitle: string;
}> = [
  { key: "1_hook", name: "Hook", subtitle: "Initial contact" },
  { key: "2_trust", name: "Trust", subtitle: "Building trust" },
  { key: "3_urgency", name: "Urgency", subtitle: "Time pressure" },
  { key: "4_isolation", name: "Isolation", subtitle: "Cut off from help" },
  { key: "5_payment", name: "Payment", subtitle: "Money moves" },
];

const REGION_OPTIONS: Array<{ code: RegionCode; label: string }> = [
  { code: "global", label: "Global" },
  { code: "india", label: "India" },
  { code: "us", label: "US" },
  { code: "uk", label: "UK" },
];

const CHECK_BAR_COLORS = [
  "bg-[#E11D48]",
  "bg-[#BE123C]",
  "bg-[#D97706]",
  "bg-[#F59E0B]",
];

const CHECK_RESULT_STYLES = {
  fail: {
    label: "Fail",
    icon: "cancel",
    badge: "bg-rose-50 text-[#E11D48]",
  },
  warn: {
    label: "Warn",
    icon: "warning",
    badge: "bg-amber-50 text-[#D97706]",
  },
  pass: {
    label: "Pass",
    icon: "check_circle",
    badge: "bg-emerald-50 text-[#059669]",
  },
} as const;

const RECOVERY_REGION_CONFIG: Record<
  RegionCode,
  {
    helplinePhone?: string;
    helplineDisplay?: string;
    portalUrl: string;
    portalLabel: string;
  }
> = {
  uk: {
    helplinePhone: "159",
    helplineDisplay: "159",
    portalUrl: "https://www.actionfraud.police.uk",
    portalLabel: "Action Fraud",
  },
  india: {
    helplinePhone: "1930",
    helplineDisplay: "1930",
    portalUrl: "https://cybercrime.gov.in",
    portalLabel: "cybercrime.gov.in",
  },
  us: {
    helplinePhone: "18773824357",
    helplineDisplay: "1-877-382-4357",
    portalUrl: "https://reportfraud.ftc.gov",
    portalLabel: "ReportFraud.ftc.gov",
  },
  global: {
    portalUrl: "https://www.econsumer.gov",
    portalLabel: "econsumer.gov",
  },
};

const VIDEO_CALL_EMERGENCY_BY_REGION: Record<
  RegionCode,
  {
    helplineTitle: string;
    helplineDescription: string;
    helplinePhone?: string;
    helplineDisplay?: string;
    portalUrl: string;
    portalLabel: string;
    steps: string[];
  }
> = {
  global: {
    helplineTitle: "Disconnect the video call immediately",
    helplineDescription:
      "Hang up now, block the caller, and preserve screenshots of the call screen, caller number/ID, and call logs for police and your bank.",
    portalUrl: "https://www.econsumer.gov",
    portalLabel: "econsumer.gov",
    steps: [
      "Disconnect the video call immediately and block the caller — real police never hold 'digital arrests' over video.",
      "Preserve screenshots of the caller ID/uniform and call logs, and report to your national cybercrime portal.",
      "If you shared details or moved money, call your bank's fraud number on the back of your card and keep the reference number.",
    ],
  },
  india: {
    helplineTitle: "India National Cyber Crime Helpline — 1930",
    helplineDescription:
      "Disconnect the WhatsApp/video call immediately, call 1930 right away, and report with call logs and screenshots at cybercrime.gov.in.",
    helplinePhone: "1930",
    helplineDisplay: "1930",
    portalUrl: "https://cybercrime.gov.in",
    portalLabel: "cybercrime.gov.in",
    steps: [
      "Disconnect the video call immediately and call 1930 (India National Cyber Crime Helpline) right away.",
      "File a complaint on cybercrime.gov.in attaching screenshots of the video call, UPI/account details, and call logs.",
      "Notify your bank immediately to freeze any transfer and save your 1930/bank complaint reference number.",
    ],
  },
  uk: {
    helplineTitle: "Action Fraud UK — 0300 123 2040",
    helplineDescription:
      "Disconnect the video call immediately. Preserve screenshots and call logs, report the impersonation to Action Fraud on 0300 123 2040 (or 159 for your bank).",
    helplinePhone: "03001232040",
    helplineDisplay: "0300 123 2040",
    portalUrl: "https://www.actionfraud.police.uk",
    portalLabel: "Action Fraud",
    steps: [
      "Disconnect the video call immediately and call Action Fraud on 0300 123 2040 (or dial 159 if you moved money).",
      "Submit your screenshots, caller ID, and call logs at actionfraud.police.uk.",
      "Alert your bank's fraud team right away and save your Action Fraud crime reference number.",
    ],
  },
  us: {
    helplineTitle: "FTC Fraud Reporting — ReportFraud.ftc.gov",
    helplineDescription:
      "Disconnect the video call immediately. Preserve screenshots and call logs, report government impersonation at reportfraud.ftc.gov (1-877-382-4357).",
    helplinePhone: "18773824357",
    helplineDisplay: "1-877-382-4357",
    portalUrl: "https://reportfraud.ftc.gov",
    portalLabel: "ReportFraud.ftc.gov",
    steps: [
      "Disconnect the video call immediately and call the FTC helpline at 1-877-382-4357 or your bank's fraud line.",
      "Report the impersonation with call logs and screenshots at ReportFraud.ftc.gov (and ic3.gov if money was sent).",
      "Preserve screenshots/call logs and save your bank dispute and FTC report reference numbers.",
    ],
  },
};

function createEmptyCompletedByRegion(): Record<RegionCode, boolean[]> {
  return {
    global: REGIONS.global.steps.map(() => false),
    india: REGIONS.india.steps.map(() => false),
    us: REGIONS.us.steps.map(() => false),
    uk: REGIONS.uk.steps.map(() => false),
  };
}

function inferSenderHandle(result: AnalysisResult): string {
  if (result.senderHandle?.trim()) return result.senderHandle.trim();
  const combined = [
    ...result.tactics.map((t) => t.quote),
    ...result.checks.map((c) => c.evidence),
  ].join(" ");
  const emailMatch = combined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) return emailMatch[0];
  const phoneMatch = combined.match(/\+?\d[\d\s-]{7,}\d/);
  if (phoneMatch) return phoneMatch[0].trim();
  const handleMatch = combined.match(/@[a-z0-9_.-]{3,}/i);
  if (handleMatch) return handleMatch[0];
  return result.scamKind === "impersonation"
    ? "an unknown number claiming to be family"
    : "an unverified sender";
}

type ResultsViewProps = {
  result: AnalysisResult;
  previewUrl?: string | null;
  previewUrls?: string[];
  scanId?: string;
};

export default function ResultsView({
  result: initialResult,
  previewUrl,
  previewUrls,
  scanId,
}: ResultsViewProps) {
  const {
    region,
    setRegion,
    lang,
    setLang,
    result: contextResult,
    previewUrls: contextPreviewUrls,
    setResult,
  } = useResult();
  const [result, setLocalResult] = useState<AnalysisResult>(initialResult);
  const [exampleQrDataUrl, setExampleQrDataUrl] = useState<string>("");
  useEffect(() => {
    setLocalResult(initialResult);
  }, [initialResult]);

  useEffect(() => {
    const rawQr = initialResult.qr?.items?.[0]?.raw;
    if (!rawQr || previewUrl || (previewUrls && previewUrls.length > 0)) {
      setExampleQrDataUrl("");
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(rawQr, { width: 180, margin: 1 })
      .then((url) => {
        if (!cancelled) setExampleQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setExampleQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [initialResult, previewUrl, previewUrls]);

  function handleQrIntentChange(intent: "pay" | "receive" | "unsure") {
    const updated = recomputeQrIntent(result, intent);
    setLocalResult(updated);
    if (contextResult) {
      setResult(
        updated,
        contextPreviewUrls.length > 0 ? contextPreviewUrls : previewUrl,
      );
    }
  }
  const [completedByRegion, setCompletedByRegion] = useState<
    Record<RegionCode, boolean[]>
  >(createEmptyCompletedByRegion);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);
  const [activePreviewIndex, setActivePreviewIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copiedAction, setCopiedAction] = useState<"script" | "summary" | null>(
    null,
  );
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [translatedCache, setTranslatedCache] = useState<
    Record<
      string,
      {
        headline: string;
        summary: string;
        tacticReasons: string[];
        nextStepPrediction: string;
      }
    >
  >({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>({ kind: "idle" });
  const [isSlowSpeech, setIsSlowSpeech] = useState(false);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionCopyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasHydratedChecklist = useRef(false);

  const resolvedScanId =
    scanId ||
    result.scanId ||
    `${result.scamKind}-${result.riskScore}-${result.tactics.map((t) => t.quote.slice(0, 16)).join("|")}`;
  const checklistStorageKey = `scamlens:recovery:${resolvedScanId}`;

  useEffect(() => {
    hasHydratedChecklist.current = false;
    const empty = createEmptyCompletedByRegion();
    try {
      const saved = window.sessionStorage.getItem(checklistStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<
          Record<RegionCode, unknown>
        >;
        (["global", "india", "us", "uk"] as RegionCode[]).forEach((code) => {
          const arr = parsed?.[code];
          if (Array.isArray(arr)) {
            empty[code] = REGIONS[code].steps.map((_, idx) => Boolean(arr[idx]));
          }
        });
      }
    } catch {
      // Ignore sessionStorage read/parse errors.
    }
    setCompletedByRegion(empty);
    hasHydratedChecklist.current = true;
  }, [checklistStorageKey]);

  useEffect(() => {
    if (!hasHydratedChecklist.current) return;
    try {
      window.sessionStorage.setItem(
        checklistStorageKey,
        JSON.stringify(completedByRegion),
      );
    } catch {
      // Ignore sessionStorage write errors.
    }
  }, [checklistStorageKey, completedByRegion]);

  useEffect(() => {
    return () => {
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
      if (actionCopyTimeout.current) clearTimeout(actionCopyTimeout.current);
    };
  }, []);

  const isVideoCallScam = result.scamKind === "video_call_scam";
  const videoCallOverride = isVideoCallScam
    ? VIDEO_CALL_EMERGENCY_BY_REGION[region]
    : null;
  const regionInfo = REGIONS[region];
  const localizedRegionSteps = regionInfo.stepsByLang?.[lang] ?? regionInfo.steps;
  const regionSteps = videoCallOverride
    ? videoCallOverride.steps
    : localizedRegionSteps;
  const completed = completedByRegion[region] ?? regionSteps.map(() => false);
  const regionLabel =
    REGION_OPTIONS.find((option) => option.code === region)?.label ??
    regionInfo.name;
  const phoneContact = regionInfo.contacts.find((contact) => contact.phone);
  const linkContact = regionInfo.contacts.find((contact) => contact.url);
  const helplineTitle = videoCallOverride
    ? videoCallOverride.helplineTitle
    : (regionInfo.contacts[0]?.label ?? regionInfo.name);
  const helplineDescription = videoCallOverride
    ? videoCallOverride.helplineDescription
    : (localizedRegionSteps[0] ?? "");
  const helplinePhone = videoCallOverride
    ? videoCallOverride.helplinePhone
    : phoneContact?.phone;
  const helplineUrl = videoCallOverride
    ? videoCallOverride.portalUrl
    : linkContact?.url;
  const regionCtaHref = helplinePhone
    ? `tel:${helplinePhone}`
    : helplineUrl;
  const regionCtaText = videoCallOverride
    ? videoCallOverride.helplinePhone
      ? `Call ${videoCallOverride.helplineDisplay}`
      : `Report at ${videoCallOverride.portalLabel}`
    : helplinePhone
      ? `Call ${helplinePhone}`
      : helplineUrl
        ? `Report at ${linkContact?.urlLabel ?? "the official site"}`
        : "";
  const showVerificationCard =
    (result.scamKind === "impersonation" ||
      result.scamKind === "video_call_scam") &&
    Boolean(result.verificationQuestion);
  const copyText = result.verificationQuestion ?? "";
  const completedCount = completed.filter(Boolean).length;
  const billableChecks = result.checks.filter((check) => check.points > 0);
  const paidPoints = billableChecks.reduce(
    (total, check) => total + check.points,
    0,
  );
  const currentStageIndex = Math.max(
    0,
    KILL_CHAIN_STAGES.findIndex(
      (stage) => stage.key === result.killChainStage,
    ),
  );
  const progressWidth = Math.min(
    80,
    (currentStageIndex / (KILL_CHAIN_STAGES.length - 1)) * 80,
  );
  const gaugeScore = Math.min(100, Math.max(0, result.riskScore));
  const gaugeAngle = Math.PI - (gaugeScore / 100) * Math.PI;
  const gaugeX = 140 + 115 * Math.cos(gaugeAngle);
  const gaugeY = 135 - 115 * Math.sin(gaugeAngle);
  const gaugePath = `M 25 135 A 115 115 0 0 1 ${gaugeX.toFixed(2)} ${gaugeY.toFixed(2)}`;
  const isSafeScore = gaugeScore <= 30;
  const isSuspiciousScore = gaugeScore > 30 && gaugeScore <= 65;
  const gaugeColor = isSafeScore
    ? "#059669"
    : isSuspiciousScore
      ? "#D97706"
      : "#E11D48";
  const riskDisplayLabel = isSafeScore
    ? "Safe"
    : isSuspiciousScore
      ? "Suspicious"
      : "Likely Scam";
  const riskBadgeClass = isSafeScore
    ? "bg-emerald-500/20 text-emerald-300"
    : isSuspiciousScore
      ? "bg-amber-500/20 text-amber-300"
      : "bg-tertiary-container/30 text-tertiary-fixed";
  const riskIcon = isSafeScore
    ? "verified_user"
    : isSuspiciousScore
      ? "gpp_maybe"
      : "warning";
  const riskIconColorClass = isSafeScore
    ? "text-emerald-300"
    : isSuspiciousScore
      ? "text-amber-300"
      : "text-tertiary-fixed";
  const scamDotClass = isSafeScore
    ? "bg-emerald-400"
    : isSuspiciousScore
      ? "bg-amber-400"
      : "bg-rose-400";
  const scoreTextClass = isSafeScore
    ? "text-emerald-600"
    : isSuspiciousScore
      ? "text-amber-600"
      : "text-tertiary";
  const scamKindPhrase = SCAM_KIND_PHRASES[result.scamKind];
  const headline =
    result.headline ??
    (isSafeScore
      ? "This message looks safe."
      : isSuspiciousScore
        ? "Check before you reply."
        : "Do not send any money.");
  const summary =
    result.summary ??
    (result.isScamRelated
      ? `Detected ${result.tactics.length} ${result.tactics.length === 1 ? "warning sign" : "warning signs"} of ${scamKindPhrase}.`
      : "No known scam patterns were found in this message. Still verify the sender through a channel you already trust before acting on any request.");

  const translationKey = `${resolvedScanId}:${lang}`;
  const cachedTranslation = lang === "en" ? undefined : translatedCache[translationKey];
  const displayHeadline = cachedTranslation?.headline || headline;
  const displaySummary = cachedTranslation?.summary || summary;
  const displayTacticReasons = result.tactics.map(
    (tactic, idx) => cachedTranslation?.tacticReasons?.[idx] || tactic.reason,
  );
  const displayNextStepPrediction =
    cachedTranslation?.nextStepPrediction || result.nextStepPrediction;

  useEffect(() => {
    stopSpeaking();
    setSpeechStatus({ kind: "idle" });
  }, [lang, resolvedScanId]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (lang === "en" || translatedCache[translationKey]) return;

    let cancelled = false;
    setIsTranslating(true);
    fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetLang: lang,
        headline,
        summary,
        tacticReasons: result.tactics.map((item) => item.reason),
        nextStepPrediction: result.nextStepPrediction,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setTranslatedCache((prev) => ({
          ...prev,
          [translationKey]: {
            headline: typeof data.headline === "string" ? data.headline : headline,
            summary: typeof data.summary === "string" ? data.summary : summary,
            tacticReasons: Array.isArray(data.tacticReasons)
              ? data.tacticReasons
              : result.tactics.map((item) => item.reason),
            nextStepPrediction:
              typeof data.nextStepPrediction === "string"
                ? data.nextStepPrediction
                : result.nextStepPrediction,
          },
        }));
      })
      .catch(() => {
        // Fail soft: keep English text
      })
      .finally(() => {
        if (!cancelled) setIsTranslating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    lang,
    translationKey,
    translatedCache,
    headline,
    summary,
    result.tactics,
    result.nextStepPrediction,
  ]);

  function handleToggleListen() {
    if (speechStatus.kind === "playing") {
      stopSpeaking();
      setSpeechStatus({ kind: "idle" });
      return;
    }

    const spokenScript = buildSpokenVerdictScript({
      result,
      headline: displayHeadline,
      summary: displaySummary,
      tacticReasons: displayTacticReasons,
      steps: regionSteps,
      lang,
      region,
    });

    speakVerdict({
      text: spokenScript,
      lang,
      region,
      rate: isSlowSpeech ? 0.85 : 0.92,
      onStart: (status) => setSpeechStatus(status),
      onEnd: () => setSpeechStatus({ kind: "idle" }),
    });
  }

  function handleToggleSpeed() {
    const nextSlow = !isSlowSpeech;
    setIsSlowSpeech(nextSlow);
    if (speechStatus.kind === "playing") {
      const spokenScript = buildSpokenVerdictScript({
        result,
        headline: displayHeadline,
        summary: displaySummary,
        tacticReasons: displayTacticReasons,
        steps: regionSteps,
        lang,
        region,
      });
      speakVerdict({
        text: spokenScript,
        lang,
        region,
        rate: nextSlow ? 0.85 : 1.0,
        onStart: (status) => setSpeechStatus(status),
        onEnd: () => setSpeechStatus({ kind: "idle" }),
      });
    }
  }
  const resolvedPreviewUrls =
    previewUrls && previewUrls.length > 0
      ? previewUrls
      : previewUrl || result.imageUrl
        ? [previewUrl || result.imageUrl]
        : [];
  const safePreviewIndex = Math.min(
    activePreviewIndex,
    Math.max(0, resolvedPreviewUrls.length - 1),
  );
  const resolvedPreviewUrl = resolvedPreviewUrls[safePreviewIndex] || null;
  const recoveryMeta = videoCallOverride
    ? {
        helplinePhone: videoCallOverride.helplinePhone,
        helplineDisplay: videoCallOverride.helplineDisplay,
        portalUrl: videoCallOverride.portalUrl,
        portalLabel: videoCallOverride.portalLabel,
      }
    : RECOVERY_REGION_CONFIG[region];
  const scamTypeLabel = result.scamType ?? SCAM_KIND_LABELS[result.scamKind];
  const senderHandle = inferSenderHandle(result);
  const allStepsCompleted =
    regionSteps.length > 0 && completedCount === regionSteps.length;

  const freezeScript = `Hi, I'm calling because I received a suspected ${scamTypeLabel} message from ${senderHandle} and may have shared details, clicked a link, or authorized a transfer. Please freeze my card and online banking immediately, place a hold on any recent payments, and log a fraud dispute reference number for me.`;

  function buildIncidentSummary(): string {
    const suspiciousUrls = result.extractedUrls ?? [];
    const paymentDetails = result.paymentDetails ?? [];
    const flaggedEvidence = result.checks
      .filter(
        (c) =>
          c.result !== "pass" &&
          (c.name === "Suspicious links" || c.name === "New payment details"),
      )
      .map((c) => c.evidence);
    const allDetails = Array.from(
      new Set([...suspiciousUrls, ...paymentDetails, ...flaggedEvidence]),
    );
    const quoteLines =
      result.tactics.length > 0
        ? result.tactics
            .map((t) => `- [${t.type}] "${t.quote}"`)
            .join("\n")
        : "- No red-flag quotes extracted.";

    return [
      "SCAMLENS INCIDENT SUMMARY",
      `Date/Time: ${new Date().toLocaleString()}`,
      `Region: ${regionLabel}`,
      `Risk Score: ${result.riskScore}/100 (${riskDisplayLabel})`,
      `Scam Type: ${scamTypeLabel}`,
      `Sender / Handle: ${senderHandle}`,
      "",
      "Extracted Red-Flag Quotes:",
      quoteLines,
      "",
      "Suspicious URLs / Account Details:",
      allDetails.length > 0
        ? allDetails.map((d) => `- ${d}`).join("\n")
        : "- None extracted",
    ].join("\n");
  }

  async function writeClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
  }

  async function copyCheckMessage() {
    if (!copyText) return;
    await writeClipboard(copyText);

    setCopied(true);
    if (copyTimeout.current) clearTimeout(copyTimeout.current);
    copyTimeout.current = setTimeout(() => setCopied(false), 2500);
  }

  async function copyActionText(text: string, kind: "script" | "summary") {
    await writeClipboard(text);
    setCopiedAction(kind);
    if (actionCopyTimeout.current) clearTimeout(actionCopyTimeout.current);
    actionCopyTimeout.current = setTimeout(() => setCopiedAction(null), 2500);
  }

  function toggleCompleted(index: number) {
    const currentlyChecked = Boolean(completed[index]);
    if (index === 2 && !currentlyChecked) {
      void copyActionText(buildIncidentSummary(), "summary");
    }
    setCompletedByRegion((current) => {
      const regionItems =
        current[region] ?? REGIONS[region].steps.map(() => false);
      return {
        ...current,
        [region]: regionItems.map((value, itemIndex) =>
          itemIndex === index ? !value : value,
        ),
      };
    });
  }

  return (
    <div className="bg-surface font-body-md text-body-md text-on-surface min-h-screen flex flex-col">

{/* Top Header Navigation */}
<header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
<div className="h-16 max-w-[1200px] mx-auto px-margin-sm md:px-margin flex items-center justify-between">
<div className="flex items-center gap-space-lg">
<a className="flex items-center gap-space-sm" data-path="home" href="/">
<div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0">
<svg fill="none" height="20" viewBox="0 0 24 24" width="20" xmlns="http://www.w3.org/2000/svg">
<circle cx="10.5" cy="10.5" r="6" stroke="#ffffff" strokeWidth="2.2"></circle>
<path d="M15 15L20 20" stroke="#ffffff" strokeLinecap="round" strokeWidth="2.2"></path>
<path d="M10.5 4.5V1.5L14.5 3L10.5 4.5Z" fill="#c20038"></path>
</svg>
</div>
<span className="font-headline-sm text-headline-sm font-bold text-on-surface tracking-tight">ScamLens</span>
</a>
<a className="inline-flex items-center gap-space-xs px-space-sm max-lg:px-space-xs py-space-xs rounded-lg font-label-md text-label-md text-on-surface-variant hover:bg-primary-fixed hover:text-on-primary-fixed transition-colors min-h-[44px]" data-path="home" href="/">
          {t("results.analyze_another", lang)}
        </a>
</div>
<div className="flex items-center gap-2">
<div className="relative">
<select value={region} onChange={(event) => setRegion(event.target.value as RegionCode)} aria-label="Region" className="appearance-none bg-surface-container-lowest text-on-surface font-label-md text-label-md pl-space-sm pr-space-xl py-space-xs rounded-lg shadow-[0_1px_3px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-primary-container cursor-pointer">
{REGION_OPTIONS.map((option) => (
<option key={option.code} value={option.code}>{option.label}</option>
))}
</select>
<span className="material-symbols-outlined text-[18px] text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">expand_more</span>
</div>
<div className="relative">
<select value={lang} onChange={(event) => setLang(event.target.value as LangCode)} aria-label={t("nav.lang_aria", lang)} className="appearance-none bg-surface-container-lowest text-on-surface font-label-md text-label-md pl-space-sm pr-space-xl py-space-xs rounded-lg shadow-[0_1px_3px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-primary-container cursor-pointer">
{SUPPORTED.map((code) => (
<option key={code} value={code}>{LANGS[code].label}</option>
))}
</select>
<span className="material-symbols-outlined text-[18px] text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">expand_more</span>
</div>
</div>
</div>
</header>
<main className="w-full pt-16 flex-1 bg-surface">
<div className="flex flex-col w-full">
{/* 1. VERDICT HERO (Full-width dark navy-to-indigo band) */}
<section className="relative w-full -mt-16 pt-20 pb-16 max-lg:mx-margin-sm max-lg:mt-0 max-lg:w-auto max-lg:rounded-2xl max-lg:px-margin-sm max-lg:pt-space-md max-lg:pb-space-xl bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] text-white overflow-hidden shadow-xl">
{/* Atmospheric Ambient Glows */}
<div className="absolute -top-24 -left-24 w-96 h-96 bg-primary-container/20 rounded-full blur-3xl pointer-events-none"></div>
<div className="absolute top-1/2 -right-20 w-[500px] h-[500px] bg-tertiary-container/15 rounded-full blur-[110px] pointer-events-none"></div>
<div className="absolute bottom-0 left-1/3 w-80 h-40 bg-surface-tint/15 rounded-full blur-2xl pointer-events-none"></div>
<div className="max-w-[1200px] mx-auto px-margin-sm md:px-margin max-lg:px-0 relative z-10">
<div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-center pt-8 max-lg:gap-0 max-lg:pt-0">
{/* Left: Semicircular Risk Gauge */}
<div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left max-lg:order-2">
<div className="relative w-[280px] h-[160px] max-lg:w-[240px] max-lg:h-[135px] flex flex-col items-center justify-end">
<svg aria-hidden="true" className="w-[280px] h-[145px] max-lg:w-[240px] max-lg:h-[130px] overflow-visible" viewBox="0 0 280 145">
<defs>
<linearGradient id="scamGaugeGradient" x1="0%" x2="100%" y1="0%" y2="0%">
<stop offset="0%" stopColor="#059669"></stop>
<stop offset="35%" stopColor="#D97706"></stop>
<stop offset="70%" stopColor="#E11D48"></stop>
<stop offset="100%" stopColor="#950029"></stop>
</linearGradient>
<filter height="140%" id="softGlow" width="140%" x="-20%" y="-20%">
<feGaussianBlur result="blur" stdDeviation="3"></feGaussianBlur>
<feComposite in="SourceGraphic" in2="blur" operator="over"></feComposite>
</filter>
</defs>
{/* Background Arc */}
<path d="M 25 135 A 115 115 0 0 1 255 135" fill="none" stroke="rgba(255,255,255,0.12)" strokeLinecap="round" strokeWidth="16"></path>
{/* Ticks */}
<path d="M 40 135 L 48 135 M 68 85 L 75 90 M 140 45 L 140 55 M 212 90 L 205 85 M 240 135 L 232 135" stroke="rgba(255,255,255,0.25)" strokeLinecap="round" strokeWidth="2"></path>
{/* Filled Active Arc */}
<path d={gaugePath} fill="none" filter="url(#softGlow)" stroke={gaugeColor} strokeLinecap="round" strokeWidth="16"></path>
{/* Active Indicator Pip */}
{gaugeScore > 0 ? (
<circle className="shadow-md" cx={gaugeX} cy={gaugeY} fill="#FFFFFF" r="6"></circle>
) : null}
</svg>
{/* Numeric readout centered in gauge bottom */}
<div className="absolute bottom-0 inset-x-0 flex flex-col items-center justify-center">
<div className="flex items-baseline leading-none font-bold text-white tracking-tight">
<span className="text-[88px] tabular-nums font-bold tracking-tighter max-lg:text-[72px] max-lg:leading-[72px]">{result.riskScore}</span>
<span className="text-white/60 text-headline-sm font-semibold ml-1 max-lg:text-[22px]">/100</span>
</div>
</div>
</div>
{/* Risk Label Badge */}
<div className="w-[280px] flex items-center justify-center mt-3">
<div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-0 font-label-md text-label-md backdrop-blur-md ${riskBadgeClass}`}>
<span className={`material-symbols-outlined text-[18px] ${riskIconColorClass}`} style={{ fontVariationSettings: "'FILL' 1" }}>{riskIcon}</span>
<span>{t(`results.risk.${riskDisplayLabel}`, lang).toLowerCase()}</span>
</div>
</div>
{/* Gauge Range Legend */}
<div className="w-[280px] flex items-center justify-between text-[13px] text-slate-300 font-label-sm mt-3 pt-3 border-t border-white/10">
<div className="flex items-center gap-1.5">
<span className="w-2 h-2 rounded-full bg-[#059669]"></span>
<span>{t("results.risk.Safe", lang)} <span className="tabular-nums opacity-75">0-30</span></span>
</div>
<div className="flex items-center gap-1.5">
<span className="w-2 h-2 rounded-full bg-[#D97706]"></span>
<span>{t("results.risk.Suspicious", lang)} <span className="tabular-nums opacity-75">31-65</span></span>
</div>
<div className="flex items-center gap-1.5">
<span className="w-2 h-2 rounded-full bg-[#E11D48]"></span>
<span>{t("results.risk.Likely Scam", lang)} <span className="tabular-nums opacity-75">66-100</span></span>
</div>
</div>
</div>
{/* Right: Diagnostic Verdict & Actions */}
<div className="lg:col-span-7 flex flex-col items-start gap-4 max-lg:contents">
<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white/90 text-label-sm font-label-sm tracking-wide uppercase backdrop-blur-md max-lg:order-1 max-lg:mt-1 max-lg:mb-space-sm max-lg:w-fit max-lg:justify-self-center">
<span className={`w-1.5 h-1.5 rounded-full ${scamDotClass}`}></span>
                {scamTypeLabel}
              </div>
<h1 className="text-[36px] leading-[44px] font-bold text-white tracking-tight max-lg:order-3 max-lg:mt-6 max-lg:text-center max-lg:text-headline-lg-mobile max-lg:leading-[32px]">
                {displayHeadline}
              </h1>
<p className="text-body-lg font-body-lg text-slate-200 max-w-xl max-lg:order-4 max-lg:mt-2 max-lg:mx-auto max-lg:max-w-[320px] max-lg:text-center max-lg:text-body-md max-lg:text-white/80">
                {displaySummary}
              </p>
{isTranslating ? (
  <span className="text-xs text-primary-fixed font-medium max-lg:order-4">
    {t("listen.translating", lang)}
  </span>
) : null}
<div className="flex flex-wrap items-center gap-3 pt-2 max-lg:order-5 max-lg:mt-6 max-lg:mx-auto max-lg:w-full max-lg:max-w-[340px] max-lg:flex-col max-lg:items-stretch max-lg:gap-2.5 max-lg:pt-0">
<a className="h-12 px-6 rounded-xl bg-white text-[#0F172A] font-label-md text-label-md flex items-center gap-2 hover:bg-slate-100 transition-all shadow-md active:scale-[0.99] max-lg:w-full max-lg:justify-center" href="#action-plan">
<span>{t("results.see_action", lang)}</span>
<span className="material-symbols-outlined text-[18px]">arrow_downward</span>
</a>
<button
  type="button"
  onClick={handleToggleListen}
  aria-pressed={speechStatus.kind === "playing"}
  className="h-12 px-5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-label-md text-label-md flex items-center gap-2 backdrop-blur-md transition-all focus:outline-none focus:ring-2 focus:ring-white max-lg:w-full max-lg:justify-center"
>
  {speechStatus.kind === "playing" ? (
    <>
      <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-pulse" aria-hidden="true" />
      <span>⏹️ {t("listen.stop", lang)}</span>
    </>
  ) : (
    <span>🔊 {t("listen.idle", lang)}</span>
  )}
</button>
<button
  type="button"
  onClick={handleToggleSpeed}
  aria-pressed={isSlowSpeech}
  className="h-12 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white/90 font-label-sm text-label-sm flex items-center gap-1.5 backdrop-blur-md transition-all focus:outline-none focus:ring-2 focus:ring-white max-lg:w-full max-lg:justify-center"
>
  <span>{isSlowSpeech ? t("listen.speed_normal", lang) : t("listen.speed_slow", lang)}</span>
</button>
{showVerificationCard ? (
<a className="h-12 px-6 rounded-xl bg-white/10 hover:bg-white/15 text-white font-label-md text-label-md flex items-center gap-2 backdrop-blur-md transition-all max-lg:w-full max-lg:justify-center" href="#three-second-check">
<span className="material-symbols-outlined text-[18px]">shield_person</span>
<span>Try the 3-second check</span>
</a>
) : null}
<button
  type="button"
  onClick={() => setWarningModalOpen(true)}
  className="h-12 px-6 rounded-xl bg-white/10 hover:bg-white/15 text-white font-label-md text-label-md flex items-center gap-2 backdrop-blur-md transition-all max-lg:w-full max-lg:justify-center"
>
  <span className="material-symbols-outlined text-[18px]">family_restroom</span>
  <span>Warn my family</span>
</button>
</div>
<div aria-live="polite" className="w-full max-lg:order-5">
  {speechStatus.kind === "playing" && speechStatus.usingSystemFallback ? (
    <p className="text-xs text-primary-fixed mt-1">
      {t("listen.status_system", lang)}
    </p>
  ) : null}
  {speechStatus.kind === "unavailable" ? (
    <div className="mt-2 rounded-xl bg-white/10 border border-white/20 p-4 text-left space-y-1.5">
      <p className="text-xs font-semibold text-amber-200">
        {t("listen.status_unavailable", lang)}
      </p>
      <p className="text-lg leading-snug font-bold text-white">
        {displayHeadline}
      </p>
      <p className="text-sm leading-relaxed text-slate-100">
        {displaySummary}
      </p>
    </div>
  ) : null}
</div>
</div>
</div>
</div>
</section>
{/* 2. MAIN 12-COLUMN CONTENT AREA (Left 5/12, Right 7/12 Full-Width Vertical Stack) */}
<div className="max-w-[1200px] w-full mx-auto px-6 max-lg:px-margin-sm py-8">
<div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
{/* LEFT COLUMN (5/12): Phone mockup + Red Flags list */}
<div className="lg:col-span-5 lg:sticky lg:top-20 space-y-6">
{/* Phone Simulator Mockup */}
<div className="w-full max-w-[360px] max-lg:max-w-[420px] mx-auto bg-slate-900 p-3 rounded-[38px] max-lg:rounded-[28px] shadow-[0_12px_40px_rgba(15,23,42,0.18)]">
{/* Glass Screen Container */}
<div className="w-full bg-[#ECE5DD] rounded-[28px] max-lg:rounded-[22px] overflow-hidden flex flex-col min-h-[490px] shadow-inner text-slate-900">
{/* WhatsApp Style Status Bar */}
<div className="bg-[#075E54] text-white px-5 pt-3 pb-2 flex items-center justify-between">
<span className="text-xs font-semibold tabular-nums">9:41</span>
<div className="w-20 h-4 bg-black/30 rounded-full mx-auto"></div>
<div className="flex items-center gap-1.5 text-xs">
<span className="material-symbols-outlined text-[14px]">signal_cellular_alt</span>
<span className="material-symbols-outlined text-[14px]">wifi</span>
<span className="material-symbols-outlined text-[14px]">battery_full</span>
</div>
</div>
{/* WhatsApp Chat Header */}
<div className="bg-[#075E54] text-white px-4 py-2.5 flex items-center gap-3 shadow-sm">
<span className="material-symbols-outlined text-[20px] text-white/80 cursor-pointer">arrow_back</span>
<div className="w-9 h-9 rounded-full bg-slate-300 flex items-center justify-center text-slate-600 font-bold text-sm shrink-0">
<span className="material-symbols-outlined text-[22px]">person</span>
</div>
<div className="flex-1 min-w-0">
<p className="font-semibold text-sm leading-tight truncate text-white">{scamTypeLabel}</p>
<p className="text-[11px] text-white/70 leading-none truncate">{riskDisplayLabel}</p>
</div>
<div className="flex items-center gap-2 text-white/80">
<span className="material-symbols-outlined text-[20px]">videocam</span>
<span className="material-symbols-outlined text-[20px]">call</span>
</div>
</div>
{/* Chat Canvas with Flagged Bubbles or Uploaded Screenshot */}
<div className="flex-1 p-3.5 space-y-3 bg-[#EFEAE2] flex flex-col justify-end text-[14px] leading-relaxed">
{resolvedPreviewUrl ? (
  <img
    src={resolvedPreviewUrl}
    alt={`Uploaded message screenshot ${safePreviewIndex + 1}`}
    className="w-full h-full max-h-[380px] object-contain rounded-xl bg-slate-950"
  />
) : (
  <>
    <div className="mx-auto px-3 py-1 bg-white/70 backdrop-blur-sm rounded-md text-[11px] text-slate-600 font-medium uppercase tracking-wider">
      {SCAM_KIND_LABELS[result.scamKind]}
    </div>
    {exampleQrDataUrl ? (
      <div className="max-w-[75%] self-start bg-white rounded-xl rounded-tl-xs p-2.5 shadow-sm flex flex-col items-center gap-1.5">
        <img
          src={exampleQrDataUrl}
          alt="Example payment QR code"
          className="w-36 h-36 rounded-lg border border-slate-200 bg-white"
        />
        <span className="text-[11px] text-slate-500 font-medium">
          Scan QR to receive refund
        </span>
      </div>
    ) : null}
    {result.tactics.length > 0 ? (
      result.tactics.map((tactic, index) => (
        <div key={`${tactic.type}-${index}`} className="relative max-w-[85%] self-start bg-white rounded-xl rounded-tl-xs p-3 shadow-sm">
          <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold flex items-center justify-center shadow">{index + 1}</span>
          <span className="bg-rose-100 text-rose-950 font-medium px-1 rounded">{tactic.quote}</span>
        </div>
      ))
    ) : (
      <div className="relative max-w-[85%] self-start bg-white rounded-xl rounded-tl-xs p-3 shadow-sm text-slate-700">
        No suspicious quotes or red-flag tactics were detected in this message.
      </div>
    )}
  </>
)}
</div>
{/* Multi-screenshot switcher pills when > 1 image was uploaded */}
{resolvedPreviewUrls.length > 1 ? (
  <div className="bg-[#F0F2F5] px-3 py-2 border-t border-slate-200/80 flex items-center justify-center gap-1.5 flex-wrap">
    {resolvedPreviewUrls.map((thumbSrc, idx) => (
      <button
        key={`preview-pill-${idx}`}
        type="button"
        onClick={() => setActivePreviewIndex(idx)}
        className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
          idx === safePreviewIndex
            ? "bg-[#4F46E5] text-white shadow-xs"
            : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
        }`}
      >
        <img
          src={thumbSrc}
          alt={`Screenshot ${idx + 1}`}
          className="w-5 h-5 rounded-full object-cover"
        />
        <span>{idx + 1}</span>
      </button>
    ))}
  </div>
) : null}
{/* WhatsApp Input Field */}
<div className="bg-[#F0F2F5] px-3 py-2 flex items-center gap-2">
<span className="material-symbols-outlined text-[20px] text-slate-500">mood</span>
<div className="flex-1 bg-white rounded-full px-3.5 py-1.5 text-xs text-slate-400 font-normal">
                    Message...
                  </div>
<div className="w-8 h-8 rounded-full bg-[#00A884] text-white flex items-center justify-center shrink-0">
<span className="material-symbols-outlined text-[16px]">mic</span>
</div>
</div>
</div>
</div>
{result.qr && result.qr.items.length > 0 && (
  <QrCard qr={result.qr} onIntentChange={handleQrIntentChange} lang={lang} />
)}
{/* Red Flags List directly beneath phone mockup */}
<div className="max-w-[360px] mx-auto pt-2">
<div className="flex items-center justify-between pb-3">
<h3 className="font-headline-sm text-[18px] font-semibold text-on-surface">{t("results.red_flags", lang)}</h3>
<span className="font-label-sm text-label-sm text-tertiary font-semibold">{result.tactics.length} {result.tactics.length === 1 ? t("results.warning_one", lang) : t("results.warning_many", lang)}</span>
</div>
<div className="divide-y divide-slate-200">
{result.tactics.map((tactic, index) => (
<div key={`${tactic.type}-${index}`} className="py-3 flex items-start gap-3">
<span className="w-5 h-5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">{index + 1}</span>
<div>
<p className="font-label-md text-label-md text-on-surface">
<span className="font-bold">{tactic.type}:</span> &quot;{tactic.quote}&quot;
                    </p>
<p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {displayTacticReasons[index]}
                    </p>
</div>
</div>
))}
</div>
</div>
</div>
{/* RIGHT COLUMN (7/12): Clean single vertical stack (w-full, space-y-8) */}
<div className="lg:col-span-7 flex flex-col space-y-8 w-full">
{/* SECTION 1: Where this scam is heading */}
<section className="w-full pb-8 border-b border-slate-200">
<div className="flex items-center justify-between mb-6">
<div>
<h2 className="text-[24px] leading-8 font-semibold text-on-surface tracking-tight">{t("results.kill_chain.title", lang)}</h2>
<p className="font-body-md text-body-md text-on-surface-variant">{t("results.kill_chain.subtitle", lang)}</p>
</div>
</div>
{/* Horizontal Timeline (5 Stages) */}
<div className="relative w-full pt-4 pb-4">
  {/* Connecting background track (centered vertically through 40px/44px node circle centers: top-9 / 36px) */}
  <div className="absolute top-[36px] left-[10%] right-[10%] h-1 bg-slate-200 rounded-full z-0"></div>
  <div className="absolute top-[36px] left-[10%] w-[60%] h-1 bg-primary-container rounded-full z-0 transition-all duration-700" style={{ width: `${progressWidth}%` }}></div>
  {/* 5-Stage Stepper Flex Row (No wrap, evenly distributed) */}
  <div className="relative z-10 flex items-start justify-between w-full">
    {KILL_CHAIN_STAGES.map((stage, index) => {
      const isCompleted = index < currentStageIndex;
      const isCurrent = index === currentStageIndex;
      const isNext = index === currentStageIndex + 1;

      return (
        <div key={stage.key} className={`flex flex-col items-center flex-1 min-w-0 text-center${isCurrent ? " -mt-0.5" : ""}`}>
          {isCurrent ? (
            <div className="w-11 h-11 rounded-full bg-primary-container text-white flex items-center justify-center shadow-lg ring-4 ring-primary-container/25 animate-pulse">
              <span className="text-sm font-bold">{index + 1}</span>
            </div>
          ) : isCompleted ? (
            <div className="w-10 h-10 rounded-full bg-primary-container text-white flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-[20px]">check</span>
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-white border-2 border-dashed border-slate-300 text-slate-500 flex items-center justify-center shadow-xs">
              <span className="text-sm font-semibold tabular-nums">{index + 1}</span>
            </div>
          )}
          {isCurrent ? (
            <div className="mt-2.5 flex flex-col items-center">
              <span className="inline-block px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                {t("results.kill_chain.current", lang)}
              </span>
            </div>
          ) : null}
          <span className={isCurrent ? "font-label-md text-label-md text-primary font-bold mt-1 whitespace-nowrap" : isCompleted ? "font-label-md text-label-md text-on-surface font-semibold mt-3 whitespace-nowrap" : "font-label-md text-label-md text-on-surface-variant font-medium mt-3 whitespace-nowrap"}>
            {isCurrent ? t(`results.stage.${stage.key}`, lang) : `${index + 1} ${t(`results.stage.${stage.key}`, lang)}`}
          </span>
          {isCompleted ? (
            <span className="text-[12px] text-on-surface-variant truncate w-full">{stage.subtitle}</span>
          ) : null}
          {isNext ? (
            <div className="mt-1">
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-semibold">Next</span>
            </div>
          ) : null}
        </div>
      );
    })}
  </div>
</div>
{/* Predicted Next Message Speech Bubble Directly Beneath Timeline */}
<div className="mt-6 p-4 rounded-2xl bg-surface-container-low shadow-sm flex flex-col gap-2.5">
<div className="flex items-center gap-2">
<span className="material-symbols-outlined text-primary-container text-[20px]">psychology</span>
<span className="font-label-md text-label-md text-on-surface font-semibold">What they will probably text next</span>
<span className="text-[11px] px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-medium">Scammer script</span>
</div>
{result.nextMessagePreview ? (
<div className="p-3.5 bg-surface-container-lowest rounded-xl shadow-xs text-on-surface font-body-md italic border border-slate-100">
                  &quot;{result.nextMessagePreview}&quot;
                </div>
) : null}
<p className="font-body-sm text-body-sm text-on-surface-variant">
                  {displayNextStepPrediction}
                </p>
</div>
</section>
{/* SECTION 2: "Ask something only the real person knows" / "Try the 3-second check" */}
{showVerificationCard ? (
<section className="w-full rounded-2xl bg-gradient-to-br from-[#3525CD] to-[#20158B] max-lg:to-[#4F46E5] text-white p-6 max-lg:p-5 shadow-lg relative overflow-hidden" id="three-second-check">
<div className="absolute -right-12 -bottom-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
<div className="relative z-10 space-y-4">
<div className="flex items-center justify-between">
<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-white text-label-sm font-label-sm backdrop-blur-sm">
<span className="material-symbols-outlined text-[16px]">verified_user</span>
                    The 3-Second Verification Test
                  </div>
</div>
<div>
<h3 className="text-[22px] leading-7 max-lg:text-headline-sm font-bold text-white tracking-tight">
                    Ask something only the real person knows.
                  </h3>
<p className="text-white/80 font-body-md text-body-md max-lg:text-body-sm mt-1">
                    Family imposters scour social media for names, but they have zero access to intimate, offline shared memories. A scammer will deflect or get angry; your real family member answers in 3 seconds.
                  </p>
</div>
{/* Chat Bubble from "You" */}
<div className="bg-white/10 backdrop-blur-md rounded-xl p-4 flex items-start gap-3">
<div className="w-8 h-8 rounded-full bg-white text-primary-container font-bold text-xs flex items-center justify-center shrink-0">
                    You
                  </div>
<div className="flex-1">
<p className="text-white font-medium text-[15px] leading-snug" id="sample-check-text">
                      &quot;{copyText}&quot;
                    </p>
<p className="text-[12px] text-white/60 mt-1">Send this exact question to the new number right now.</p>
</div>
</div>
{/* Copy Action Button (Full width in column context) */}
<div className="pt-1 flex items-center gap-3 max-sm:flex-col max-sm:items-start">
<button type="button" onClick={copyCheckMessage} className={`h-11 px-5 rounded-xl ${copied ? "bg-emerald-50 text-emerald-700" : "bg-white text-primary"} font-label-md text-label-md flex items-center gap-2 hover:bg-slate-100 active:scale-95 transition-all shadow-md max-sm:w-full max-sm:justify-center`} id="copy-btn">
<span className="material-symbols-outlined text-[18px]" id="copy-icon">{copied ? "check" : "content_copy"}</span>
<span id="copy-text">{copied ? "Copied!" : "Copy message"}</span>
</button>
<span className="text-[13px] text-white/70">Tap to copy, then paste directly into your chat.</span>
</div>
</div>
</section>
) : null}
{/* SECTION 3: "How we scored it" */}
<section className="w-full rounded-2xl bg-white p-6 shadow-sm border border-slate-100 space-y-6">
<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
<div>
<h2 className="text-[22px] leading-7 font-semibold text-on-surface">{t("results.score.title", lang)}</h2>
<p className="font-body-sm text-body-sm text-on-surface-variant">{t("results.score.subtitle", lang)}</p>
</div>
<div className="flex items-baseline gap-1 bg-surface-container-low px-3 py-1.5 rounded-lg shrink-0">
<span className={`font-headline-sm text-headline-sm font-bold tabular-nums ${scoreTextClass}`}>{result.riskScore}</span>
<span className="text-on-surface-variant text-label-sm font-medium">/ 100</span>
</div>
</div>
{/* Stacked Contribution Bar */}
<div className="space-y-1.5">
<div className="flex justify-between text-xs text-on-surface-variant font-label-sm">
<span>{t("results.score.contributions", lang)}</span>
<span className="font-semibold text-on-surface tabular-nums">{billableChecks.length > 0 ? `${billableChecks.map((check) => check.points).join(" + ")} = ${paidPoints} pts` : "0 pts"}</span>
</div>
<div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
{billableChecks.map((check, index) => (
<div key={check.name} className={`${CHECK_BAR_COLORS[index % CHECK_BAR_COLORS.length]} h-full`} style={{ width: `${check.points}%` }} title={`${check.name} (+${check.points})`}></div>
))}
<div className="bg-slate-200 h-full flex-1" title={`Remaining (${Math.max(0, 100 - paidPoints)})`}></div>
</div>
</div>
{/* Clean List Breakdown of Checks */}
<div className="divide-y divide-slate-100 font-body-md">
{result.checks.map((check) => {
  const resultStyle = CHECK_RESULT_STYLES[check.result];
  const sourceClass = check.source === "rule" ? "bg-surface-container text-on-surface-variant" : "bg-indigo-50 text-primary";
  const pointsClass = check.points > 0
    ? check.result === "warn" ? "text-amber-700" : "text-tertiary"
    : "text-on-surface-variant";
  const checkNameKey = `check.name.${check.name}`;
  const localizedCheckName = t(checkNameKey, lang) === checkNameKey ? check.name : t(checkNameKey, lang);
  const localizedEvidence = check.evidenceKey
    ? t(check.evidenceKey, lang, check.evidenceParams)
    : check.evidence;
  const isUnavailableDomainAge =
    check.name === "Domain age" &&
    check.evidence.startsWith("Registry age couldn't be checked");
  const newDomainEntry =
    check.name === "Domain age"
      ? result.domainForensics?.find(
          (d) =>
            d.status === "ok" &&
            typeof d.ageDays === "number" &&
            d.ageDays < 30,
        )
      : undefined;

  return (
<div key={check.name} className="py-3.5 flex items-center justify-between gap-4 w-full flex-nowrap max-sm:flex-col max-sm:items-stretch max-sm:gap-3">
  <div className="flex items-center gap-2 w-48 shrink-0 max-sm:w-full">
    <span className="font-semibold text-on-surface text-[15px]">{localizedCheckName}</span>
    <span className={`px-1.5 py-0.5 rounded text-[11px] font-label-sm font-medium ${sourceClass}`}>{check.source === "rule" ? t("results.source.rule", lang) : t("results.source.ai", lang)}</span>
  </div>
  <div className="flex items-center gap-3 flex-1 min-w-0 max-sm:flex-wrap">
    {isUnavailableDomainAge ? (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold shrink-0 bg-slate-100 text-slate-500">
        <span className="material-symbols-outlined text-[14px]">info</span>
        {t("results.badge.Info", lang)}
      </span>
    ) : (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold shrink-0 ${resultStyle.badge}`}>
        <span className="material-symbols-outlined text-[14px]">{resultStyle.icon}</span>
        {t(`results.badge.${resultStyle.label}`, lang)}
      </span>
    )}
    <span className={`font-body-sm text-body-sm truncate ${isUnavailableDomainAge ? "text-slate-400" : "text-on-surface-variant"}`}>
      {localizedEvidence}
    </span>
    {newDomainEntry ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FFF1F2] text-[#E11D48] text-[11px] font-semibold shrink-0">
        Registered {newDomainEntry.ageDays} days ago
      </span>
    ) : null}
  </div>
  <div className="text-right shrink-0 w-16 max-sm:text-left max-sm:w-full">
    <span className={`font-bold tabular-nums text-[15px] ${pointsClass}`}>{check.points > 0 ? `+${check.points}` : "0"}</span>
  </div>
</div>
  );
})}
</div>
</section>
{/* SECTION 4: Action Plan ("Already sent money or clicked a link?") */}
<section className="w-full rounded-2xl bg-white p-6 max-lg:p-4 shadow-sm border-t-4 border-rose-600 space-y-6 max-lg:scroll-mt-20" id="action-plan"><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
  <div>
    <h2 className="text-[22px] leading-7 font-semibold text-on-surface">{t("results.action.title", lang)}</h2>
    <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">{t("results.action.subtitle", lang)}</p>
  </div>
  <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-surface-container font-label-sm text-label-sm text-on-surface font-semibold shrink-0">
    <span className="tabular-nums" id="completed-count">{t("results.action.done", lang, { done: completedCount, total: regionSteps.length })}</span>
  </div>
</div>

<div className="space-y-4 w-full">
  <div className="flex items-center justify-between flex-wrap gap-2">
    <div className="flex items-center gap-1.5 p-1 bg-surface-container-low rounded-xl w-fit">
      {REGION_OPTIONS.map((option) => (
        <button key={option.code} type="button" onClick={() => setRegion(option.code)} className={`region-tab px-3 py-1 rounded-lg text-label-sm font-label-sm transition-all ${region === option.code ? "bg-white text-primary shadow-xs font-semibold" : "text-on-surface-variant hover:text-on-surface"}`} data-region={option.label}>{option.label}</button>
      ))}
    </div>
    <span className="text-[11px] text-tertiary font-semibold flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">emergency</span>{t("results.action.contacts_badge", lang)}</span>
  </div>
  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs" id="emergency-helpline-box">
    <div className="flex items-start gap-3 flex-1 min-w-0">
      <div className="w-10 h-10 rounded-full bg-[#E11D48] text-white flex items-center justify-center shrink-0 shadow-sm"><span className="material-symbols-outlined text-[20px]">call</span></div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-on-surface text-[16px]" id="helpline-title">{helplineTitle}</span>
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-[#E11D48] text-[11px] font-bold uppercase tracking-wider" id="helpline-badge">{region === "global" ? "International" : regionLabel}</span>
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5" id="helpline-desc">{helplineDescription}</p>
      </div>
    </div>
  </div>
</div>

<div className="space-y-3 font-body-md w-full">
  {regionSteps.map((stepText, index) => {
    const isChecked = Boolean(completed[index]);
    const isExpanded = expandedStep === index;

    return (
      <div
        key={`${region}-${index}`}
        className={
          index === 0
            ? "rounded-xl bg-amber-50/70 transition-colors hover:bg-amber-50 border border-slate-100"
            : "rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors border border-slate-100"
        }
      >
        <div
          className="flex items-start gap-3.5 p-3.5 cursor-pointer"
          onClick={() => setExpandedStep(isExpanded ? null : index)}
        >
          <input
            aria-label={`Mark step ${index + 1} done`}
            className="mt-1 w-5 h-5 rounded text-primary-container focus:ring-primary-container accent-primary-container shrink-0 cursor-pointer"
            type="checkbox"
            checked={isChecked}
            onClick={(event) => event.stopPropagation()}
            onChange={() => toggleCompleted(index)}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`font-semibold text-[15px] ${isChecked ? "line-through text-on-surface-variant" : "text-on-surface"}`}
                >
                  {index + 1}. {stepText}
                </span>
                {index === 0 ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-tertiary-container text-white shrink-0">
                    {t("results.action.most_urgent", lang)}
                  </span>
                ) : null}
              </div>
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0 mt-0.5">
                {isExpanded ? "expand_less" : "expand_more"}
              </span>
            </div>

            {/* Inline action links/triggers */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {index === 0 ? (
                <>
                  {recoveryMeta.helplinePhone ? (
                    <a
                      href={`tel:${recoveryMeta.helplinePhone}`}
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E11D48] text-white text-xs font-semibold hover:bg-[#BE123C] transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">call</span>
                      Call {recoveryMeta.helplineDisplay}
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setExpandedStep(isExpanded ? null : 0);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-primary hover:bg-indigo-50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">description</span>
                    Freeze / Fraud Script
                  </button>
                </>
              ) : null}

              {index === 1 ? (
                <a
                  href={recoveryMeta.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => event.stopPropagation()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-primary hover:bg-indigo-50 transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                  Report on {recoveryMeta.portalLabel}
                </a>
              ) : null}

              {index === 2 ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    void copyActionText(buildIncidentSummary(), "summary");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-primary hover:bg-indigo-50 transition-colors"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {copiedAction === "summary" ? "check" : "content_copy"}
                  </span>
                  {copiedAction === "summary"
                    ? "Copied Incident Summary!"
                    : "Copy Incident Summary"}
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Expandable step drawer */}
        {isExpanded ? (
          <div className="px-3.5 pb-3.5 pl-12">
            {index === 0 ? (
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Freeze / Fraud Script
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyActionText(freezeScript, "script")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 text-primary text-xs font-semibold hover:bg-indigo-100 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {copiedAction === "script" ? "check" : "content_copy"}
                    </span>
                    {copiedAction === "script" ? "Copied!" : "Copy script"}
                  </button>
                </div>
                <p className="text-xs text-on-surface leading-relaxed italic">
                  &quot;{freezeScript}&quot;
                </p>
              </div>
            ) : null}

            {index === 1 ? (
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Submit the uncropped screenshot, sender details ({senderHandle}), and any payment or link details on{" "}
                  <a
                    href={recoveryMeta.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary underline"
                  >
                    {recoveryMeta.portalUrl}
                  </a>
                  .
                </p>
              </div>
            ) : null}

            {index === 2 ? (
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Incident Summary (ready to paste)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyActionText(buildIncidentSummary(), "summary")
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 text-primary text-xs font-semibold hover:bg-indigo-100 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {copiedAction === "summary" ? "check" : "content_copy"}
                    </span>
                    {copiedAction === "summary"
                      ? "Copied!"
                      : "Copy Incident Summary"}
                  </button>
                </div>
                <pre className="text-[11px] text-on-surface-variant whitespace-pre-wrap font-mono leading-relaxed">
                  {buildIncidentSummary()}
                </pre>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  })}
</div>

{allStepsCompleted ? (
  <div
    className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    role="status"
  >
    <div className="flex items-center gap-2.5">
      <span className="material-symbols-outlined text-[#059669] text-[20px] shrink-0">
        check_circle
      </span>
      <span className="text-sm font-semibold text-emerald-950">
        All emergency steps completed — keep your bank reference number safe.
      </span>
    </div>
    <button
      type="button"
      onClick={() => void copyActionText(buildIncidentSummary(), "summary")}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/60 transition-colors shrink-0"
    >
      <span className="material-symbols-outlined text-[15px]">
        {copiedAction === "summary" ? "check" : "content_copy"}
      </span>
      {copiedAction === "summary" ? "Copied!" : "Copy Incident Summary"}
    </button>
  </div>
) : null}

{regionCtaHref ? (
  <div className="pt-2 w-full"><a className="w-full h-12 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-label-md text-label-md flex items-center justify-center gap-2 shadow-md transition-all" href={regionCtaHref} id="region-cta-btn" target={helplinePhone ? undefined : "_blank"} rel={helplinePhone ? undefined : "noreferrer"}><span className="material-symbols-outlined text-[20px]" id="region-cta-icon">{helplinePhone ? "phone_in_talk" : "support_agent"}</span><span id="region-cta-text">{regionCtaText}</span></a></div>
) : null}
</section>
</div>
</div>
</div>
</div>

</main>
<footer className="w-full bg-surface py-space-lg max-lg:py-space-md">
<div className="max-w-[1200px] mx-auto px-margin-sm md:px-margin text-center font-body-sm text-body-sm text-on-surface-variant">
      ScamLens gives guidance, not legal or financial advice.
    </div>
</footer>



      <WarningCardModal
        isOpen={warningModalOpen}
        onClose={() => setWarningModalOpen(false)}
        result={result}
        headline={displayHeadline}
      />
    </div>
  );
}
