import { REGIONS } from "./regions";
import type {
  AnalysisResult,
  CheckResult,
  KillChainStage,
  RegionCode,
  RiskLabel,
  Tactic,
} from "./types";

export interface CallCheckQuestion {
  id: string;
  question: string;
  checkName: string;
  tacticType: string;
  reason: string;
  points: number;
}

export const CALL_CHECK_QUESTIONS: CallCheckQuestion[] = [
  {
    id: "authority",
    question:
      "Are they claiming to be police, CBI, customs, a judge, or your bank's fraud team?",
    checkName: "Authority claim",
    tacticType: "Authority impersonation",
    reason:
      "Scammers impersonate law enforcement, courts, or bank fraud desks to gain instant compliance.",
    points: 25,
  },
  {
    id: "no_hangup",
    question: "Are they telling you to stay on the call/video and NOT hang up?",
    checkName: "Do not hang up",
    tacticType: "Isolation & coercion",
    reason:
      "Real police, courts, and banks never forbid you from hanging up and calling back on an official number.",
    points: 25,
  },
  {
    id: "secrecy",
    question:
      "Did they tell you to keep this secret or not tell family or friends?",
    checkName: "Secrecy demand",
    tacticType: "Secrecy & isolation",
    reason:
      "Secrecy stops a trusted family member or friend from spotting the scam.",
    points: 20,
  },
  {
    id: "platform_switch",
    question:
      "Are they asking you to switch to WhatsApp, Skype, Telegram, or share your screen?",
    checkName: "Off-platform / screen share",
    tacticType: "Platform shift",
    reason:
      "Moving to WhatsApp/Skype or screen-sharing lets scammers intimidate you or capture OTPs and banking screens.",
    points: 20,
  },
  {
    id: "money_demand",
    question:
      "Are they demanding money, a 'verification transfer', gift cards, or UPI/OTP details?",
    checkName: "Money / OTP demand",
    tacticType: "Money request",
    reason:
      "No official agency or bank ever asks for a 'verification transfer', gift card, or OTP.",
    points: 30,
  },
  {
    id: "threat",
    question:
      "Are they threatening immediate arrest, a frozen bank account, or a seized parcel?",
    checkName: "Arrest / freeze threat",
    tacticType: "Urgency & fear",
    reason:
      "Severe legal or financial threats are used to force panic decisions before you verify.",
    points: 20,
  },
  {
    id: "unexpected_inbound",
    question:
      "Did they call you unexpectedly instead of you dialing the official number on your card?",
    checkName: "Unexpected inbound call",
    tacticType: "Unsolicited contact",
    reason:
      "Inbound caller IDs can be spoofed; only calling the number on your bank card verifies who you are talking to.",
    points: 10,
  },
];

function getRegionHelpNote(region: RegionCode): string {
  if (region === "india") {
    return "Hang up immediately. Call India's cyber fraud helpline at 1930 or report at cybercrime.gov.in.";
  }
  if (region === "uk") {
    return "Hang up immediately. Dial 159 to reach your bank's fraud team and report to Action Fraud.";
  }
  if (region === "us") {
    return "Hang up immediately. Call your bank's official card number and report at ReportFraud.ftc.gov.";
  }
  return `Hang up immediately and follow ${REGIONS.global.name} bank-fraud steps using the number on the back of your card.`;
}

/**
 * Deterministically scores a live phone/video call from 7 Yes/No pressure answers.
 * Never uses AI; caps score at 100 using 0-30 Safe, 31-65 Suspicious, 66-100 Likely Scam.
 */
export function scoreLiveCall(
  answers: boolean[],
  region: RegionCode = "global",
): AnalysisResult {
  let remainingBudget = 100;
  const checks: CheckResult[] = [];
  const tactics: Tactic[] = [];

  CALL_CHECK_QUESTIONS.forEach((item, index) => {
    const isYes = Boolean(answers[index]);
    const allowedPoints = isYes ? Math.min(item.points, remainingBudget) : 0;
    remainingBudget -= allowedPoints;

    checks.push({
      name: item.checkName,
      source: "rule",
      result: isYes ? (item.points >= 25 ? "fail" : "warn") : "pass",
      evidence: isYes
        ? `Yes — ${item.reason}`
        : `No — "${item.question}" not reported.`,
      points: allowedPoints,
    });

    if (isYes) {
      tactics.push({
        type: item.tacticType,
        quote: item.question,
        reason: item.reason,
      });
    }
  });

  const riskScore = checks.reduce((sum, check) => sum + check.points, 0);

  let riskLabel: RiskLabel = "Safe";
  if (riskScore >= 66) {
    riskLabel = "Likely Scam";
  } else if (riskScore >= 31) {
    riskLabel = "Suspicious";
  }

  let killChainStage: KillChainStage = "1_hook";
  if (answers[4]) {
    killChainStage = "5_payment";
  } else if (answers[1] || answers[2] || answers[3]) {
    killChainStage = "4_isolation";
  } else if (answers[5]) {
    killChainStage = "3_urgency";
  } else if (answers[0]) {
    killChainStage = "2_trust";
  }

  const headline =
    riskLabel === "Likely Scam"
      ? "Hang up right now — this is an active call scam."
      : riskLabel === "Suspicious"
        ? "Pause and hang up before sharing details or money."
        : "Low pressure detected — still verify independently.";

  const regionHelp = getRegionHelpNote(region);
  const summary =
    riskLabel === "Safe"
      ? `No strong live-call pressure signs were checked. If anything feels unexpected, hang up and dial an official number directly.`
      : `Detected ${tactics.length} high-pressure live-call warning ${tactics.length === 1 ? "sign" : "signs"}. ${regionHelp}`;

  return {
    scanId: `call-check-${Date.now()}`,
    isScamRelated: riskScore >= 31,
    confidence: 0.95,
    scamKind: "impersonation",
    scamType: "impersonation",
    killChainStage,
    riskScore,
    riskLabel,
    headline,
    summary,
    senderHandle: "Active phone / video call",
    tactics,
    checks,
    nextStepPrediction:
      answers[4]
        ? "If you stay on the line, the caller will push harder for an immediate UPI/bank transfer, gift card, or OTP while forbidding you from checking with anyone."
        : "Scammers typically escalate from authority claims and isolation to demanding a 'verification deposit' or screen-share to drain your account.",
    nextMessagePreview:
      "Do not disconnect this call or tell anyone—your account will be frozen in 10 minutes unless you complete the verification transfer now.",
    verificationQuestion:
      "Can you hang up right now and call your bank or family member using a saved or official number on the back of your card?",
    imageUrl: "",
  };
}
