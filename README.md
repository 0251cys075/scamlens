# ScamLens

> **SLAY HACKS 2026 Submission** — AI-powered multi-screenshot & video-call scam verification platform with deterministic rule checks and region-specific emergency recovery.

- **Live Demo:** [https://scamlens-nu.vercel.app/](https://scamlens-nu.vercel.app/)
- **Source Code:** [https://github.com/0251cys075/scamlens](https://github.com/0251cys075/scamlens)
- **Demo Video:** `[Add YouTube / Loom link here]` *(2–4 minute walkthrough)*
- **Screenshots Directory:** [`docs/screenshots/`](./docs/screenshots/)

---

## 1. Project Overview

**ScamLens** is an AI-powered scam verification platform that inspects single or multiple message and video-call screenshots in seconds—without requiring user accounts or storing uploaded images on a server.

Users can upload, drag-and-drop, or press **`Ctrl+V`** to paste up to **6 screenshots** at once. ScamLens reads the full thread, verifies suspicious claims with deterministic security rules and real-world Kaggle threat intelligence, assigns an explainable **0–100 risk score**, highlights exact red-flag quotes, predicts the scammer's next move, and provides region-specific emergency recovery steps.

---

## 2. Problem & Solution

### The Problem
Scammers have moved beyond obvious typo-filled emails to fast-moving social engineering attacks across **WhatsApp, SMS, Telegram, email, and live video calls**:
- **WhatsApp / SMS Smishing & Family Impersonation:** *"Hi Mum, dropped my phone, send money to this new account today."*
- **Fake Delivery & Customs Links:** Shortened or lookalike URLs (e.g., spoofed DHL parcel notices) asking for small clearance fees.
- **UPI Collect Traps & Payment-Detail Swaps:** Fraudulent refund requests, new bank/sort-code/UPI handles, and spoofed KYC notices.
- **"Digital Arrest" & Fake Police Video Calls:** Attackers impersonating CBI, Police, RBI, Customs, or tax officials on WhatsApp/FaceTime/Zoom, pressuring victims to stay on camera and transfer money to fake "verification accounts."

Most tools either require users to copy-paste raw phishing links manually or output an opaque "high risk" warning without telling victims what to do if they already clicked or transferred funds.

### The ScamLens Solution
**"AI reads it. Rules verify it."**
1. **Multimodal Thread Extraction:** Reads 1–6 chat, payment, email, or video-call screenshots together as one continuous conversation.
2. **Transparent Deterministic Verification:** Evaluates concrete security signals (`Money request`, `Authority impersonation`, `New payment details`, `Suspicious links`, `Isolation & coercion`, `Avoids calling`, `Urgency`, plus Kaggle threat-intel matches) into a clear, deduplicated **0–100** score.
3. **Interactive Recovery Guidance:** Equips users with a 3-second verification question (for impersonation scams), direct `tel:` links and fraud reporting portals for their region, a copyable **Freeze / Fraud Script**, and a formatted plain-text **Incident Summary** ready for bank dispute forms.

---

## 3. AI & Hybrid Architecture

ScamLens pairs low-latency multimodal vision extraction with a client-side OCR + LLM fallback and deterministic rule scoring so analysis stays fast and reliable under serverless constraints and upstream API spikes:

```text
[1–6 Screenshots (Upload / Drop / Ctrl+V)]
        │  Client-side Canvas Resize (max 1400px JPEG)
        │  + Client-side Tesseract.js WebAssembly OCR (10s safety timeout)
        ▼
POST /api/analyze (Vercel Node.js Serverless, maxDuration = 60s)
  ├─► Primary: Gemini Vision (gemini-3.8-flash → gemini-4-hydrogen, 4s timeout/model)
  │     └─ Structured JSON extraction + non-message rejection (HTTP 422)
  │
  └─► Automatic Fallback (on timeout / 429 / 503):
        ├─ Rejects non-text images (< 8 OCR chars → HTTP 422 not_a_message)
        └─ Groq Text Inference (openai/gpt-oss-120b → qwen/qwen3.8-27b, JSON mode)
        │
        ▼
Deterministic Rule & Scoring Engine (lib/checks.ts + lib/scoring.ts)
  ├─ Evaluates lookalike domains, URL shorteners, urgency, money requests,
  │  new payment details, avoids calling, authority impersonation & isolation coercion
  ├─ Deduplicates tactics (case-insensitive) & scores 0–100:
  │  0–30 Safe · 31–65 Suspicious · 66–100 Likely Scam
  └─ Checks URLs & extracted text against Kaggle Threat Intel (lib/kaggleThreatIntel.json)
        │
        ▼
[/results] Verdict Gauge, Kill-Chain Timeline & Interactive Recovery Tracker
```

- **Multimodal AI Extraction (`app/api/analyze/route.ts`):** Uses Gemini Vision (`gemini-3.8-flash` / `gemini-4-hydrogen`) for direct visual and textual understanding across multi-screenshot threads, with an automatic client-side `tesseract.js` WebAssembly OCR + Groq (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`) text fallback when Gemini is unavailable.
- **Deterministic Rule & Scoring Engine (`lib/checks.ts`, `lib/scoring.ts`, `lib/scoringConfig.ts`):** Verifies lookalike domains, suspicious TLDs, URL shorteners, urgency, authority impersonation, isolation coercion, avoids calling, money requests, and new payment/UPI/bank details on an explainable 0–100 scale (`0–30 Safe`, `31–65 Suspicious`, `66–100 Likely Scam`).
- **Kaggle Threat Intelligence Calibration (`lib/kaggleThreatIntel.json`):** A compact **31.1 KB** lookup table (**350 scam domains** and **140 high-risk phrases**) compiled offline via [`scripts/process-kaggle.mjs`](./scripts/process-kaggle.mjs) from real-world Kaggle SMS spam and internet scam datasets (`internet_scams_archive.csv`: `74.18%` detection rate with `0.00%` safe false-positive rate across 6,080 benign messages; `spam-ham v2.csv`: `0.68%` safe false-positive rate across 4,825 ham messages).

---

## 4. Key Features

- **Multi-Screenshot Upload, Drop & `Ctrl+V` Paste:** Select, drag-and-drop, or paste **1 to 6 screenshots** (up to 250 MB each, compressed client-side), manage thumbnail previews with `×` removal, and switch between uploaded images inside the phone preview on `/results`.
- **8 Built-in Interactive Examples:** Explore real-world scam scripts in one click—including **Hi Mum New Number**, **Fake DHL Customs Link SMS**, **Remote Internship Equipment Fee**, **UPI Collect Request Trap**, **PayPal Business Upgrade Scam**, **Telegram Guaranteed Crypto Return**, **Fake Police / Digital Arrest Video Call**, and a **Genuine Bank Alert** safe baseline.
- **5-Stage Kill-Chain Tracker & Next-Move Prediction:** Visualizes where the conversation sits across `Hook → Trust → Urgency → Isolation → Payment`, predicts what the scammer will likely text next, and generates a **3-Second Verification Check** question for impersonation threats.
- **Region-Aware Emergency Recovery Tracker:** Persists step progress per scan in `sessionStorage` across **`Global`**, **`India` (`1930` / `cybercrime.gov.in`)**, **`US` (`ReportFraud.ftc.gov` / `1-877-382-4357`)**, and **`UK` (`159` / Action Fraud `0300 123 2040` / `actionfraud.police.uk`)**, with click-to-call links, a tailored **Freeze / Fraud Script**, and one-click **Copy Incident Summary** export.

---

## 5. Local Setup & Environment Variables

### 1. Clone the repository
```bash
git clone https://github.com/0251cys075/scamlens.git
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

> **Note:** `GEMINI_API_KEY` powers primary Gemini Vision extraction; `GROQ_API_KEY` enables the automatic browser-OCR + Groq fallback. Never commit `.env.local`.

### 4. Run locally
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## License

This project is licensed under the **MIT License** — see [`LICENSE`](./LICENSE) for details.
