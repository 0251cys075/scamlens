export type RegionCode = "global" | "india" | "us" | "uk";

export type RiskLabel = "Safe" | "Suspicious" | "Likely Scam";

export type ScamKind =
  | "phishing"
  | "fake_job"
  | "payment_fraud"
  | "impersonation"
  | "video_call_scam"
  | "delivery_scam"
  | "investment"
  | "other";

export type KillChainStage =
  | "1_hook"
  | "2_trust"
  | "3_urgency"
  | "4_isolation"
  | "5_payment";

export interface Tactic {
  type: string;
  quote: string;
  reason: string;
}

export interface CheckResult {
  name: string;
  source: "rule" | "ai";
  result: "pass" | "warn" | "fail";
  evidence: string;
  points: number;
}

export interface AnalysisResult {
  scanId?: string;
  isScamRelated: boolean;
  confidence: number;
  scamKind: ScamKind;
  scamType?: string;
  killChainStage: KillChainStage;
  riskScore: number;
  riskLabel: RiskLabel;
  headline?: string;
  summary?: string;
  senderHandle?: string;
  extractedUrls?: string[];
  paymentDetails?: string[];
  tactics: Tactic[];
  checks: CheckResult[];
  nextStepPrediction: string;
  nextMessagePreview: string;
  verificationQuestion?: string;
  imageUrl: string;
  /** Decoded QR code results, if any QR codes were found in the uploaded images. */
  qrResults?: Array<{ raw: string; parsed: import("./paymentParsers").ParsedQr }>;
}

export interface DemoExample {
  id: string;
  title: string;
  category: string;
  description: string;
}
