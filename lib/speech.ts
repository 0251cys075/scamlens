import { LANGS, t, type LangCode } from "./i18n";
import type { AnalysisResult, RegionCode } from "./types";

export interface SpokenScriptInput {
  result: AnalysisResult;
  headline: string;
  summary: string;
  tacticReasons: string[];
  steps: string[];
  lang: LangCode;
  region: RegionCode;
}

const SPOKEN_TEMPLATES: Record<
  LangCode,
  {
    intro: string;
    scoreLine: (score: number, label: string) => string;
    whyRisky: string;
    whatToDo: string;
    noFlags: string;
  }
> = {
  en: {
    intro: "ScamLens verdict.",
    scoreLine: (score, label) => `Risk score ${score} out of 100: ${label}.`,
    whyRisky: "Why this is risky:",
    whatToDo: "What you should do right now:",
    noFlags: "No strong scam indicators were found.",
  },
  hi: {
    intro: "ScamLens जांच परिणाम।",
    scoreLine: (score, label) => `जोखिम स्कोर 100 में से ${score}: ${label}।`,
    whyRisky: "यह जोखिम भरा क्यों है:",
    whatToDo: "आपको अभी क्या करना चाहिए:",
    noFlags: "कोई बड़ा स्कैम संकेत नहीं मिला।",
  },
  es: {
    intro: "Resultado de ScamLens.",
    scoreLine: (score, label) => `Puntuación de riesgo ${score} de 100: ${label}.`,
    whyRisky: "Por qué es riesgoso:",
    whatToDo: "Qué debes hacer ahora mismo:",
    noFlags: "No se encontraron señales fuertes de estafa.",
  },
  pt: {
    intro: "Resultado do ScamLens.",
    scoreLine: (score, label) => `Pontuação de risco ${score} de 100: ${label}.`,
    whyRisky: "Por que isso é arriscado:",
    whatToDo: "O que você deve fazer agora:",
    noFlags: "Nenhum sinal forte de golpe foi encontrado.",
  },
  fr: {
    intro: "Verdict ScamLens.",
    scoreLine: (score, label) => `Score de risque ${score} sur 100 : ${label}.`,
    whyRisky: "Pourquoi c'est risqué :",
    whatToDo: "Ce que vous devez faire maintenant :",
    noFlags: "Aucun signal fort d'arnaque détecté.",
  },
  id: {
    intro: "Hasil pemeriksaan ScamLens.",
    scoreLine: (score, label) => `Skor risiko ${score} dari 100: ${label}.`,
    whyRisky: "Mengapa ini berisiko:",
    whatToDo: "Yang harus Anda lakukan sekarang:",
    noFlags: "Tidak ditemukan tanda penipuan yang kuat.",
  },
};

/**
 * Formats a calm, elderly-friendly spoken verdict script in the selected language.
 */
export function buildSpokenVerdictScript(input: SpokenScriptInput): string {
  const tpl = SPOKEN_TEMPLATES[input.lang] ?? SPOKEN_TEMPLATES.en;
  const localizedRiskLabel = t(`results.risk.${input.result.riskLabel}`, input.lang);

  const reasons = input.tacticReasons
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 3);
  const topSteps = input.steps
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);

  const parts: string[] = [
    tpl.intro,
    tpl.scoreLine(input.result.riskScore, localizedRiskLabel),
    input.headline.trim(),
    input.summary.trim(),
  ];

  if (reasons.length > 0) {
    parts.push(`${tpl.whyRisky} ${reasons.join(" ")}`);
  } else {
    parts.push(tpl.noFlags);
  }

  if (topSteps.length > 0) {
    const numberedSteps = topSteps
      .map((step, idx) => `${idx + 1}. ${step}`)
      .join(" ");
    parts.push(`${tpl.whatToDo} ${numberedSteps}`);
  }

  return parts.filter(Boolean).join(" ");
}

export interface MinimalVoice {
  lang: string;
  name?: string;
  default?: boolean;
}

/**
 * Matches the best available TTS voice for a language and region.
 */
export function matchVoiceForLang<T extends MinimalVoice>(
  voices: T[],
  lang: LangCode,
  region: RegionCode = "global",
): T | null {
  if (!voices || voices.length === 0) return null;

  const preferredLocales: Record<LangCode, string[]> = {
    en:
      region === "india"
        ? ["en-IN", "en-GB", "en-US", "en"]
        : region === "uk"
          ? ["en-GB", "en-US", "en-IN", "en"]
          : ["en-US", "en-GB", "en-IN", "en"],
    hi: ["hi-IN", "hi"],
    es: ["es-ES", "es-US", "es-419", "es"],
    pt: ["pt-BR", "pt-PT", "pt"],
    fr: ["fr-FR", "fr-CA", "fr"],
    id: ["id-ID", "id"],
  };

  const candidates = preferredLocales[lang] ?? ["en-US", "en"];

  for (const locale of candidates) {
    const lowerLocale = locale.toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase() === lowerLocale);
    if (exact) return exact;
    const prefix = voices.find((v) =>
      v.lang.toLowerCase().startsWith(lowerLocale.split("-")[0] + "-"),
    );
    if (prefix) return prefix;
  }

  // Try base language code alone (e.g. "hi")
  const baseCode = lang.toLowerCase();
  const baseMatch = voices.find(
    (v) =>
      v.lang.toLowerCase() === baseCode ||
      v.lang.toLowerCase().startsWith(`${baseCode}-`),
  );
  return baseMatch ?? null;
}

export type SpeechStatus =
  | { kind: "idle" }
  | { kind: "playing"; usingSystemFallback: boolean }
  | { kind: "unavailable" };

export function stopSpeaking(): void {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore speechSynthesis errors
  }
}

export function speakVerdict(options: {
  text: string;
  lang: LangCode;
  region: RegionCode;
  rate?: number;
  onStart?: (status: SpeechStatus) => void;
  onEnd?: () => void;
}): void {
  const { text, lang, region, rate = 0.92, onStart, onEnd } = options;

  try {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      onStart?.({ kind: "unavailable" });
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();

    const startWithVoices = (voices: SpeechSynthesisVoice[]) => {
      try {
        const matched = matchVoiceForLang(voices, lang, region);
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = matched?.lang || LANGS[lang].bcp47;
        if (matched) utterance.voice = matched;
        utterance.rate = rate;
        utterance.pitch = 1.0;

        utterance.onend = () => onEnd?.();
        utterance.onerror = () => onEnd?.();

        const hasVoices = voices.length > 0;
        const usingSystemFallback = hasVoices && !matched;

        if (!hasVoices && lang !== "en") {
          onStart?.({ kind: "unavailable" });
          return;
        }

        onStart?.({ kind: "playing", usingSystemFallback });
        synth.speak(utterance);
      } catch {
        onStart?.({ kind: "unavailable" });
      }
    };

    const currentVoices = synth.getVoices();
    if (currentVoices.length > 0) {
      startWithVoices(currentVoices);
      return;
    }

    // Some browsers populate getVoices() asynchronously
    let handled = false;
    const handleVoicesChanged = () => {
      if (handled) return;
      handled = true;
      synth.removeEventListener?.("voiceschanged", handleVoicesChanged);
      startWithVoices(synth.getVoices());
    };

    synth.addEventListener?.("voiceschanged", handleVoicesChanged);
    window.setTimeout(() => {
      if (handled) return;
      handled = true;
      synth.removeEventListener?.("voiceschanged", handleVoicesChanged);
      startWithVoices(synth.getVoices());
    }, 350);
  } catch {
    onStart?.({ kind: "unavailable" });
  }
}
