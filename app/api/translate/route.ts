import { NextResponse } from "next/server";
import { GEMINI_API_KEY } from "@/lib/config";
import { LANGS, isSupportedLang } from "@/lib/i18n";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 30;

const TranslateRequestSchema = z.object({
  targetLang: z.string(),
  headline: z.string().max(500).default(""),
  summary: z.string().max(2000).default(""),
  tacticReasons: z.array(z.string().max(600)).max(12).default([]),
  nextStepPrediction: z.string().max(1000).default(""),
});

const TranslateOutputSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  tacticReasons: z.array(z.string()),
  nextStepPrediction: z.string().optional(),
});

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Translation timed out after ${ms}ms`)),
      ms,
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function parseTranslationJson(rawText: string) {
  if (!rawText) return null;
  const stripped = rawText
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  const firstBrace = stripped.indexOf("{");
  const lastBrace = stripped.lastIndexOf("}");
  const slice =
    firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace
      ? stripped.slice(firstBrace, lastBrace + 1)
      : stripped;
  const parsed = JSON.parse(slice);
  return TranslateOutputSchema.parse(parsed);
}

export const POST = async (request: Request) => {
  try {
    const body = await request.json();
    const input = TranslateRequestSchema.parse(body);

    if (!isSupportedLang(input.targetLang) || input.targetLang === "en") {
      return NextResponse.json({
        headline: input.headline,
        summary: input.summary,
        tacticReasons: input.tacticReasons,
        nextStepPrediction: input.nextStepPrediction,
      });
    }

    const langLabel = LANGS[input.targetLang].label;
    const prompt = `Translate the following scam warning fields into natural, calm, elderly-friendly ${langLabel} (${input.targetLang}).
RULES:
1. Keep emergency phone numbers (1930, 159), URLs (cybercrime.gov.in, ReportFraud.ftc.gov, ic3.gov), currency symbols, numbers, and brand names (ScamLens, UPI, DHL, PayPal, WhatsApp, CBI, RBI) unchanged.
2. Return the exact same array length (${input.tacticReasons.length}) for tacticReasons.
3. Return ONLY valid JSON with keys: "headline", "summary", "tacticReasons", "nextStepPrediction".

Input JSON:
${JSON.stringify({
  headline: input.headline,
  summary: input.summary,
  tacticReasons: input.tacticReasons,
  nextStepPrediction: input.nextStepPrediction,
})}`;

    // 1. Primary: Ollama Cloud
    if (process.env.OLLAMA_API_KEY) {
      for (const model of ["deepseek-v4.1-flash", "qwen3.5:397b"]) {
        try {
          const res = await withTimeout(
            fetch("https://ollama.com/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${process.env.OLLAMA_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model,
                temperature: 0.1,
                response_format: { type: "json_object" },
                messages: [{ role: "user", content: prompt }],
              }),
            }),
            8000,
          );
          if (res.ok) {
            const data = await res.json();
            const raw = String(data?.choices?.[0]?.message?.content ?? "");
            const translated = parseTranslationJson(raw);
            if (translated) return NextResponse.json(translated);
          }
        } catch {
          // Try next model/provider
        }
      }
    }

    // 2. Fallback: Gemini
    if (GEMINI_API_KEY) {
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
      for (const model of ["gemini-3.8-flash", "gemini-4-hydrogen"]) {
        try {
          const geminiRes = await withTimeout(
            ai.models.generateContent({
              model,
              contents: [{ text: prompt }],
              config: {
                maxOutputTokens: 1024,
                temperature: 0.1,
                responseMimeType: "application/json",
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
            4500,
          );
          const raw =
            geminiRes.text ??
            geminiRes.candidates?.[0]?.content?.parts?.[0]?.text ??
            "";
          const translated = parseTranslationJson(raw);
          if (translated) return NextResponse.json(translated);
        } catch {
          // Try next model/provider
        }
      }
    }

    // 3. Final fallback: Groq
    if (process.env.GROQ_API_KEY) {
      for (const model of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]) {
        try {
          const res = await withTimeout(
            fetch("https://api.groq.com/openai/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model,
                temperature: 0.1,
                response_format: { type: "json_object" },
                messages: [{ role: "user", content: prompt }],
              }),
            }),
            8000,
          );
          if (res.ok) {
            const data = await res.json();
            const raw = String(data?.choices?.[0]?.message?.content ?? "");
            const translated = parseTranslationJson(raw);
            if (translated) return NextResponse.json(translated);
          }
        } catch {
          // Fall through
        }
      }
    }

    // Fail soft: return original English fields so UI never breaks
    return NextResponse.json({
      headline: input.headline,
      summary: input.summary,
      tacticReasons: input.tacticReasons,
      nextStepPrediction: input.nextStepPrediction,
      fallback: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid translation request" },
      { status: 400 },
    );
  }
};
