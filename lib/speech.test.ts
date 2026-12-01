import test from "node:test";
import assert from "node:assert/strict";
import { buildSpokenVerdictScript, matchVoiceForLang } from "./speech";
import type { AnalysisResult } from "./types";

const sampleResult: AnalysisResult = {
  isScamRelated: true,
  confidence: 0.95,
  scamKind: "payment_fraud",
  killChainStage: "5_payment",
  riskScore: 85,
  riskLabel: "Likely Scam",
  tactics: [],
  checks: [],
  nextStepPrediction: "",
  nextMessagePreview: "",
  imageUrl: "",
};

test("buildSpokenVerdictScript formats calm English and Hindi scripts preserving 1930", () => {
  const enScript = buildSpokenVerdictScript({
    result: sampleResult,
    headline: "Do not send any money.",
    summary: "This QR requests an outgoing payment.",
    tacticReasons: ["Asks for your UPI PIN to receive a refund."],
    steps: ["Call 1930 immediately.", "Report at cybercrime.gov.in."],
    lang: "en",
    region: "india",
  });
  assert.ok(enScript.includes("Risk score 85 out of 100: Likely Scam"));
  assert.ok(enScript.includes("Why this is risky:"));
  assert.ok(enScript.includes("1930"));

  const hiScript = buildSpokenVerdictScript({
    result: sampleResult,
    headline: "पैसे न भेजें।",
    summary: "यह QR भुगतान मांगता है।",
    tacticReasons: ["रिफंड के लिए UPI पिन मांगा गया।"],
    steps: ["तुरंत 1930 पर कॉल करें।"],
    lang: "hi",
    region: "india",
  });
  assert.ok(hiScript.includes("जोखिम स्कोर 100 में से 85: संभावित स्कैम"));
  assert.ok(hiScript.includes("1930"));
});

test("matchVoiceForLang selects regional English and Hindi voices cleanly", () => {
  const voices = [
    { lang: "en-US", name: "US English" },
    { lang: "en-IN", name: "India English" },
    { lang: "hi-IN", name: "Google हिन्दी" },
    { lang: "fr-FR", name: "French" },
  ];

  assert.equal(matchVoiceForLang(voices, "hi", "india")?.lang, "hi-IN");
  assert.equal(matchVoiceForLang(voices, "en", "india")?.lang, "en-IN");
  assert.equal(matchVoiceForLang(voices, "en", "us")?.lang, "en-US");
  assert.equal(matchVoiceForLang(voices, "fr", "global")?.lang, "fr-FR");
  assert.equal(matchVoiceForLang(voices, "id", "global"), null);
});
