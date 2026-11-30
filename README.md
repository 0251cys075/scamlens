# ScamLens

> **SLAY HACKS 2026 Submission** — AI-powered multi-screenshot & video-call scam detector with deterministic rule verification and region-specific emergency recovery.

- **Live Demo URL:** `[TBD — Add Vercel deployment URL after deploy]`
- **Demo Video Link:** `[TBD — Add Devpost / YouTube walkthrough URL]`
- **Screenshots Directory:** [`docs/screenshots/`](./docs/screenshots/)

---

## Overview

**ScamLens** helps everyday users check suspicious messages, links, payment requests, and live video-call threats in seconds—without needing an account or storing private screenshots on a server.

Upload up to **6 screenshots** (or press **`Ctrl+V`** to paste directly from clipboard), and ScamLens reads the conversation as a single continuous thread, verifies red flags with deterministic security rules + real-world Kaggle threat intelligence, scores the threat from **0–100**, predicts the scammer's next move, and guides the user through region-specific emergency recovery.

---

## Problem & Solution

### The Problem
Scammers no longer rely on obvious spelling mistakes in emails. Today's fastest-growing scams hit people across **WhatsApp, SMS, Telegram, email, and live video calls**:
- **WhatsApp / SMS Smishing & Family Impersonation:** *"Hi Mum, dropped my phone, send money to this new account today."*
- **UPI & Bank Payment Fraud:** Collect-request traps, fake refund fees, and spoofed KYC alerts.
- **Fake Delivery & Customs Links:** Shortened or lookalike URLs demanding small clearance fees.
- **"Digital Arrest" Video Call Scams:** Fraudsters impersonating CBI, Police, RBI, Customs, or tax officials on WhatsApp/FaceTime/Zoom, demanding victims stay on camera and wire money to "verification accounts."

Existing security tools either require copying raw links blindly or give opaque "high risk" warnings with zero actionable help once someone has already clicked or paid.

### The ScamLens Solution
**"AI reads it. Rules verify it."**
1. **Multimodal Thread Extraction:** Reads 1–6 chat or video-call screenshots together as one continuous conversation.
2. **Deterministic Verification:** Scores concrete rules (`Money request`, `Authority impersonation`, `New payment details`, `Suspicious links`, `Isolation & coercion`, `Avoids calling`, `Urgency`, plus Kaggle domain/phrase matches) so points are transparent, deduplicated, and explainable.
3. **Actionable Recovery:** Gives victims immediate verification checks, click-to-call national fraud helplines (`1930` India, `159` / `0300 123 2040` UK, FTC `ReportFraud.ftc.gov` US), call scripts, and a formatted plain-text incident summary ready to paste into bank dispute forms.

---

## AI & Hybrid Architecture

ScamLens uses a resilient **two-tier multimodal + deterministic verification pipeline** so scans stay fast even under upstream API rate limits or `503` high-demand spikes:

```text
[1–6 Screenshots (Upload / Drop / Ctrl+V)]
        │  Client-side Canvas Resize (max 1400px JPEG)
        ▼
POST /api/analyze
  ├─► Primary: Gemini Vision (gemini-3.8-flash → gemini-4-hydrogen, 4s timeout/model)
  │     └─ Strict JSON schema + non-message rejection (HTTP 422)
  │
  └─► Automatic Fallback (on timeout / 429 / 503):
        ├─ Tesseract.js (server-side OCR across all screenshots in sequence)
        └─ Groq Text Inference (openai/gpt-oss-120b → qwen/qwen3.8-27b, JSON mode)
        │
        ▼
Client Scoring & Threat Intel Engine (lib/scoring.ts + lib/checks.ts)
  ├─ Deterministic rules & weights (lib/scoringConfig.ts)
  ├─ Case-insensitive tactic deduplication (no double-counted points)
  └─ Compact Threat Intel lookup (lib/kaggleThreatIntel.json, 31.1 KB)
        │  (350 scam domains + 140 high-risk smishing/delivery/UPI/coercion phrases)
        ▼
[/results] Explainable Verdict, Kill-Chain Timeline & Recovery Tracker
```

### Offline Threat-Intelligence Calibration
Running [`scripts/process-kaggle.mjs`](./scripts/process-kaggle.mjs) processes raw Kaggle datasets (`internet_scams_archive.csv`, `spam-ham v2.csv`, and `master_cleaned_dataset_with_synthetic.csv`) offline into a compact **31.1 KB** lookup file ([`lib/kaggleThreatIntel.json`](./lib/kaggleThreatIntel.json)) kept in the repo so Vercel/local builds stay fast without shipping multi-megabyte raw CSVs.

Offline benchmark on messaging datasets using [`lib/checks.ts`](./lib/checks.ts) + [`lib/scoring.ts`](./lib/scoring.ts):
- **`internet_scams_archive.csv` (24,000 rows):** `74.18%` scam detection rate · `0.00%` safe false-positive rate (`0 / 6,080` benign messages)
- **`spam-ham v2.csv` (5,572 rows):** `0.68%` safe false-positive rate (`33 / 4,825` ham messages)

---

## Features

- **Multi-Image Upload & `Ctrl+V` Paste:** Upload, drag-and-drop, or paste **1 to 6 screenshots** at once (PNG, JPG, WebP up to 250 MB each, compressed client-side), manage thumbnails with `×` remove buttons, and switch between uploaded screenshots on `/results`.
- **Video Call / "Digital Arrest" Detection:** Recognizes WhatsApp/FaceTime/Skype/Zoom call screenshots and scores `authority_impersonation` (`+30`) and `isolation_coercion` (`+20`).
- **0–100 Explainable Risk Gauge & Score Breakdown:** Categorizes messages as `Safe` (`0–30`), `Suspicious` (`31–65`), or `Likely Scam` (`66–100`) with a stacked bar and line-item rule/AI evidence table.
- **5-Stage Kill-Chain Tracker & Next-Move Prediction:** Maps the scam across `Hook → Trust → Urgency → Isolation → Payment` and previews what the scammer is likely to demand next.
- **3-Second Verification Check:** For family/authority impersonation scams, generates a one-click copyable question only the real person would know.
- **Interactive Region-Aware Recovery Tracker:** Persists step progress in `sessionStorage` per scan ID, provides direct `tel:` links (`1930` India, `159` / `0300 123 2040` UK, `1-877-382-4357` US), portal links (`cybercrime.gov.in`, `actionfraud.police.uk`, `reportfraud.ftc.gov`), a custom **Freeze / Fraud Script**, and a **Copy Incident Summary** export.
- **8 Built-in Interactive Examples:** Test every major scam pattern (including Fake Police / Digital Arrest Video Call and a Safe Genuine Bank Alert control) with one click.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS 3.4
- **Primary Vision AI:** Google GenAI SDK (`@google/genai`)
- **OCR & Fallback LLM:** `tesseract.js` + Groq Chat Completions API (`openai/gpt-oss-120b`)
- **Validation:** Zod

---

## Local Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/<your-username>/scamlens.git
cd scamlens
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env.local` and add your API keys:
```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
GROQ_API_KEY=your_groq_api_key_here
```

> **Note:** At minimum, set `GEMINI_API_KEY` (and optionally `GROQ_API_KEY` for automatic OCR + Groq fallback when Gemini is busy or unavailable). Never commit `.env.local`.

### 4. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Build for production
```bash
npm run build
npm run start
```

---

## License

This project is licensed under the **MIT License** — see [`LICENSE`](./LICENSE) for details.
