/**
 * Gemini AI Configuration
 * 
 * Primary model: gemini-4-hydrogen (Interactions API)
 * Fallback model: gemini-3.6-flash (standard generateContent)
 * Max total bytes: 250 MB
 * Max images: 8
 * Min confidence threshold: 0.5
 * 
 * API Key: Set via GEMINI_API_KEY environment variable in .env.local
 */
export const GEMINI_MODEL_PRIMARY = "gemini-4-hydrogen";
export const GEMINI_MODEL_FALLBACK = "gemini-3.6-flash";
export const MAX_TOTAL_BYTES = 250 * 1024 * 1024; // 250 MB
export const MAX_IMAGES = 8;
export const MIN_CONFIDENCE = 0.5;

// API key from environment (never commit this to source control)
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";