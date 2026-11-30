import { GEMINI_API_KEY } from "./config";
import { GoogleGenAI } from "@google/genai";
import { geminiSchema } from "./geminiSchema";

// 25 seconds timeout in milliseconds
const TIMEOUT_MS = 25000;

/**
 * Uploads images to Gemini and gets analysis results.
 * 
 * @param images - Array of image file paths (absolute or relative to project root)
 * @param systemInstruction - System prompt/instructions for the AI
 * @param schema - JSON schema for the response
 * @param thinkingLevel - Thinking level for the model (e.g., "low", "medium", "high")
 * @returns Analysis result matching the schema, or null on failure
 */
export async function analyzeWithGemini(
  images: string[],
  systemInstruction: string,
  schema: string,
  thinkingLevel: "low" | "medium" | "high" = "low"
) {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

  // Build contents array with images and system instruction
  const contents: any[] = [];
  
  // Add images to contents
  for (const imgPath of images) {
    // Read file and convert to base64
    try {
      const fs = await import("fs");
      const imageBuffer = fs.readFileSync(imgPath);
      const base64Image = imageBuffer.toString("base64");
      contents.push({
        inlineData: {
          data: base64Image,
          mimeType: "image/jpeg", // Will be detected based on file extension
        },
      });
    } catch (err) {
      console.error(`Failed to read image: ${imgPath}`, err);
      return null;
    }
  }

  // Add system instruction as text
  contents.push({
    text: systemInstruction,
  });

  // Try primary model first with 25-second timeout
  try {
    const primaryResponse = await Promise.race([
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          maxOutputTokens: 4096,
          temperature: 0.0,
          responseMimeType: "application/json",
          responseSchema: JSON.parse(schema),
          // thinkingLevel is model-specific; include as requested
          ...(thinkingLevel && { thinkingLevel }),
        },
      }),
      new Promise<never>((_resolve, reject) =>
        setTimeout(() => reject(new Error("Primary model timeout")), TIMEOUT_MS)
      ),
    ]);

    if (!primaryResponse.candidates?.[0]?.content?.parts?.[0]?.text) {
      console.error("No valid response from primary model");
      return null;
    }

    const result = JSON.parse(primaryResponse.candidates[0].content.parts[0].text);
    return result;

  } catch (primaryError: any) {
    console.warn("Primary model failed, retrying with fallback:", primaryError.message);

    // Retry once with fallback model on error, permission error, 429, or timeout
    try {
      const fallbackResponse = await Promise.race([
        ai.models.generateContent({
          model: "gemini-3.6-flash",
          contents,
          config: {
            maxOutputTokens: 4096,
            temperature: 0.0,
            responseMimeType: "application/json",
            responseSchema: JSON.parse(schema),
          },
        }),
        new Promise<never>((_resolve, reject) =>
          setTimeout(() => reject(new Error("Fallback model timeout")), TIMEOUT_MS)
        ),
      ]);

      if (!fallbackResponse.candidates?.[0]?.content?.parts?.[0]?.text) {
        console.error("No valid response from fallback model");
        return null;
      }

      const result = JSON.parse(fallbackResponse.candidates[0].content.parts[0].text);
      return result;

    } catch (fallbackError: any) {
      console.error("Fallback model also failed:", fallbackError.message);
      return null;
    }
  }
}