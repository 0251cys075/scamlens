<div align="center">

# ScamLens

### Instant scam, payment-QR, and phishing-link verification — with explainable scoring

**AI reads it. Deterministic rules verify it.**

Privacy-first scam verification for suspicious chats, UPI/EMVCo payment QR codes, newly registered lookalike links, and live pressure calls across **Global**, **India**, **US**, and **UK** helplines in 6 languages — no account required.

**Live demo:** https://scamlens-nu.vercel.app/ · **Source Code:** https://github.com/0251cys075/scamlens · **Demo Video:** [Add demo video link here]

<p>
  <img src="https://img.shields.io/badge/NEXT.JS_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/REACT_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TYPESCRIPT-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/TAILWIND_CSS-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
</p>
<p>
  <img src="https://img.shields.io/badge/OLLAMA_CLOUD-1E1B4B?style=for-the-badge&logo=ollama&logoColor=white" alt="Ollama Cloud" />
  <img src="https://img.shields.io/badge/GEMINI_VISION-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini Vision" />
  <img src="https://img.shields.io/badge/GROQ-F55036?style=for-the-badge&logo=groq&logoColor=white" alt="Groq" />
  <img src="https://img.shields.io/badge/TESSERACT.JS-4F46E5?style=for-the-badge" alt="Tesseract.js" />
  <img src="https://img.shields.io/badge/VERCEL-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
  <img src="https://img.shields.io/badge/LICENSE-MIT-059669?style=for-the-badge" alt="License MIT" />
</p>

[Features](#features) · [Verification Pipeline](#verification-pipeline) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Architecture](#architecture) · [Responsible AI](#responsible-ai-limitations--disclosures) · [Security](#security) · [Data sources](#data-sources) · [Tests](#tests) · [Troubleshooting](#troubleshooting) · [Known limits](#known-limits) · [Roadmap](#roadmap)

<br />

<img src="docs/screenshots/hero-results.png" alt="ScamLens Verdict and 5-Stage Kill-Chain Analysis" width="900" />

</div>

---

> [!IMPORTANT]
> **Privacy & Emergency Notice:** Screenshots and audio are **not stored** on our servers; images and text are sent to AI providers (**Ollama Cloud**, **Gemini**, or **Groq**) for analysis, and extracted URLs are **never opened or fetched** by the backend. If you have already transferred money or shared an OTP, immediately call **1930** (India), **159** (UK), or report at **ReportFraud.ftc.gov** (US).

---

## ✨ Features

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3>🔍 Multi-screenshot &amp; QR code inspector</h3>
      <ul>
        <li>Upload, drag-and-drop, or paste (<code>Ctrl+V</code>) up to <strong>6 screenshots</strong> per scan to analyze a full chat thread together.</li>
        <li>Client-side <strong>Tesseract.js</strong> WebAssembly OCR runs in the browser with zero serverless worker overhead.</li>
        <li>Browser-side <code>BarcodeDetector</code> + <code>jsQR</code> decoding (full image, 1000px downscale, and 2×2 overlapping crops).</li>
        <li>Deterministic parsers for <code>upi://pay</code>, <code>upi://mandate</code>, EMVCo CRC-16 merchant QRs, crypto URIs, links, and device actions.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Deterministic 0–100 rule engine &amp; domain forensics</h3>
      <ul>
        <li>Transparent point breakdown across money requests, new payment handles, QR payment direction, and urgency cues.</li>
        <li><strong>Safe Domain Forensics:</strong> queries only the public RDAP registry (<code>rdap.org</code>) for domain age (<code>&lt; 30 days</code> = +30 pts) and flags punycode/IDN homographs and brand lookalikes.</li>
        <li>Matches URLs and text against offline Kaggle scam pattern intelligence (<code>lib/kaggleThreatIntel.json</code>).</li>
        <li>Consistent verdict bands capped at 100: <code>0–30 Safe</code>, <code>31–65 Suspicious</code>, <code>66–100 Likely Scam</code>.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌍 Multilingual UI, AI translation &amp; Read-Aloud</h3>
      <ul>
        <li>Translates fixed UI chrome, deterministic check explanations, verdict summaries/reasons (<code>POST /api/translate</code>), and emergency steps across <strong>English</strong>, <strong>हिन्दी</strong>, <strong>Español</strong>, <strong>Português</strong>, <strong>Français</strong>, and <strong>Bahasa Indonesia</strong>.</li>
        <li>Accessible <strong>Listen / Read-Aloud</strong> bar (<code>window.speechSynthesis</code>) with locale voice matching, <code>0.85x</code> slower toggle, and large-print fallback.</li>
        <li>Preserves original red-flag message quotes verbatim so evidence never shifts meaning.</li>
        <li>Keeps critical phone numbers (<code>1930</code>, <code>159</code>) and official portals (<code>cybercrime.gov.in</code>, <code>ReportFraud.ftc.gov</code>, <code>ic3.gov</code>) unchanged across every language.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🚨 Live call check &amp; family protection</h3>
      <ul>
        <li><strong>Live Call Mode:</strong> 7-question <em>"I'm on a call right now"</em> rule-only scorer for Digital Arrest and bank-freeze calls, paired with a printable <strong>Family Safe-Word Card</strong>.</li>
        <li><strong>Voice Note Mode:</strong> transcribes <code>.mp3</code>, <code>.wav</code>, <code>.m4a</code>, <code>.ogg</code>, and <code>.webm</code> clips (&le; 4.5 MB) via Groq Whisper (<code>whisper-large-v3-turbo</code>) with Gemini audio fallback.</li>
        <li><strong>Shareable Warning PNG:</strong> browser <code>&lt;canvas&gt;</code> generator creates a <strong>1080×1350</strong> zero-PII WhatsApp warning card via <em>"Warn my family"</em>.</li>
        <li><strong>3-Second Check:</strong> copyable memory verification prompt to expose family impersonators.</li>
      </ul>
    </td>
  </tr>
</table>

---

## ⚙️ Verification Pipeline

| Stage | Automated Workflow | Deterministic Guardrail |
| :--- | :--- | :--- |
| **1. Browser Capture & QR Decode** | Compresses up to 6 images client-side, runs `tesseract.js` OCR, and decodes QR codes from originals before resizing. | Up to 5 unique QR strings per scan, trimmed and capped at 2,048 chars (`never throws`). |
| **2. QR & Payment Parsing** | Classifies `upi`, `upi_mandate`, `emv_merchant`, `url`, `crypto`, and `other` in `lib/paymentParsers.ts`. | Verifies EMVCo CRC-16/CCITT-FALSE checksum; standalone QR images bypass `not_a_message` rejection. |
| **3. Multi-Provider AI Chain** | Calls **Ollama Cloud** (`qwen3-vl:235b-cloud` → `deepseek-v4.1-flash` / `qwen3.5:397b`), then **Groq** (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`), then **Gemini** (`gemini-3.8-flash` / `gemini-4-hydrogen`). | Validates all responses strictly against Zod `AnalysisSchema` (`12s` / `10s` / `4s` timeouts); treats extracted text purely as data. |
| **4. Safe Domain Forensics** | Inspects up to 3 unique registrable root domains via `https://rdap.org/domain/<rootDomain>` with a 10-minute TTL cache. | **Never fetches suspect URLs**; blocks private IPs, `localhost`, `.local`, `.internal`; `3s` timeout fails soft as `unavailable`. |
| **5. Deterministic Scoring** | Evaluates payment requests, links, handles, QR intent direction (`+35`), domain age (`+30`), punycode (`+25`), and Kaggle patterns. | Enforces a strict **100-point cap**, deduplicates overlapping link/domain penalties, and locks `Safe` / `Suspicious` / `Likely Scam` thresholds. |
| **6. Regional Recovery Plan** | Selects localized checklists for **Global**, **India**, **US**, or **UK** (with Digital Arrest overrides for video-call scams). | Never alters `1930`, `159`, `cybercrime.gov.in`, `ReportFraud.ftc.gov`, or `ic3.gov` across translations. |

---

## 📸 Screenshots

<table width="100%">
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/home-upload.png" alt="Home multi-screenshot upload, region and language bar" width="100%" /><br />
      <strong>Home: multi-screenshot dropzone, region &amp; language bar</strong>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/hero-results.png" alt="Verdict 0-100 risk gauge and 5-stage kill-chain tracker" width="100%" /><br />
      <strong>Verdict: 0–100 risk gauge &amp; 5-stage kill-chain tracker</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/qr-inspector.png" alt="QR Inspector flagging outgoing UPI payment on refund scam" width="100%" /><br />
      <strong>QR Inspector: detects outgoing UPI pay on fake refund</strong>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/domain-forensics.png" alt="Domain Forensics flagging newly registered DHL lookalike link" width="100%" /><br />
      <strong>Domain Forensics: flags newly registered lookalike link</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/multilingual-readaloud.png" alt="Hindi UI localization and India 1930 recovery steps" width="100%" /><br />
      <strong>Multilingual UI: Hindi checks + India 1930 emergency steps</strong>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/safe-baseline.png" alt="Safe baseline genuine bank alert scoring 0 out of 100" width="100%" /><br />
      <strong>Safe Baseline: genuine bank alert scores Safe (0/100)</strong>
    </td>
  </tr>
</table>

---

## 🚀 Quick start

### Prerequisites
- **Node.js 20+** (tested on Node `24.14.0`) and **npm**
- At least one API key in `.env.local` (`OLLAMA_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY`)

### Local setup

```bash
# 1. Clone the repository
git clone https://github.com/0251cys075/scamlens.git
cd scamlens

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
```

Edit `.env.local` with your keys (never commit `.env.local`):

```env
OLLAMA_API_KEY=your_ollama_api_key_here
GROQ_API_KEY=your_groq_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

```bash
# 4. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Try any of the 9 built-in examples (including **Scan to Receive Your Refund**, **Fake DHL Customs Link SMS**, and **Genuine Bank Alert**) immediately with zero API calls needed.

---

## 🧠 Architecture

```mermaid
flowchart LR
  U["Browser UI<br/>(HomeView + QrCard)"] -->|"Tesseract OCR + jsQR"| API["POST /api/analyze<br/>(Zod Validation)"]
  API -->|"Images / OCR"| AI["3-Provider AI Chain<br/>Ollama Cloud → Groq → Gemini"]
  API -->|"Audio ≤ 4.5MB"| WH["Groq Whisper → Gemini Audio"]
  WH --> AI
  AI -->|"Extracted URLs"| RDAP["Safe RDAP Lookup<br/>rdap.org (3s timeout)"]
  AI --> SC["Deterministic Scoring<br/>lib/checks.ts + lib/scoring.ts"]
  RDAP --> SC
  SC -->|"0-100 Score + Red Flags"| RES["ResultsView +<br/>WarningCardModal PNG"]
```

### Key directories
- `app/api/analyze/route.ts` & `app/api/translate/route.ts` — Multi-provider AI fallback, Whisper transcription, QR fallback, RDAP orchestration, and verdict localization
- `lib/qr.ts` & `lib/paymentParsers.ts` — Browser QR decoder (`BarcodeDetector` + `jsQR`) and UPI/EMVCo/URL/Crypto parsers
- `lib/domainForensics.ts` — Strict SSRF-safe hostname validator, punycode/brand detector, and RDAP client
- `lib/checks.ts`, `lib/scoring.ts`, `lib/callCheck.ts` — Deterministic rule checks, 100-point budget cap, and 7-question live call scorer
- `lib/i18n.ts`, `lib/translations.ts`, `lib/regions.ts`, `lib/speech.ts` — 6-language dictionary, regional emergency recovery checklists, and `speechSynthesis` Read-Aloud helper
- `components/` — `HomeView.tsx`, `ResultsView.tsx`, `QrCard.tsx`, `WarningCardModal.tsx`, `ResultProvider.tsx`

---

## 🤝 Responsible AI, Limitations & Disclosures

1. **Guidance, not legal or financial proof:** ScamLens provides automated risk guidance, not legal, law-enforcement, or financial advice. False positives and false negatives are possible—always verify independently via an official bank or government channel.
2. **Third-party AI processing:** Screenshots, audio clips, and extracted text are processed transiently via **Ollama Cloud**, **Google Gemini**, and **Groq** solely to perform real-time analysis; ScamLens stores nothing on its own servers.
3. **No deepfake or voice-clone detection:** Voice-note and call-recording analysis checks *what was said* (persuasion tactics via speech-to-text) and does not detect acoustic AI voice cloning.
4. **Language scope:** UI labels, deterministic check explanations, and regional recovery steps support 6 languages (`en`, `hi`, `es`, `pt`, `fr`, `id`). However, the offline Kaggle keyword/phrase matcher (`lib/kaggleThreatIntel.json`) targets English scam patterns and is not applied to non-English phrase matching (other than URL/domain checks).
5. **Data sources & attribution:** Offline threat intelligence in `lib/kaggleThreatIntel.json` is compiled from public **Kaggle SMS Spam & Phishing URL datasets**; domain registration age and registrar metadata come from public **RDAP registries** via `https://rdap.org/domain/<rootDomain>`.
6. **Development tooling disclosure:** Built with **Next.js 15**, **React 19**, **TypeScript**, **Tailwind CSS**, **Stitch UI**, and **Antigravity**.

| Principle | How ScamLens Implements It |
| :--- | :--- |
| **AI extracts, rules decide** | LLMs extract entities, tactics, and verbatim quotes; deterministic TypeScript rules (`lib/checks.ts`, `lib/scoring.ts`) assign the 0–100 risk score. |
| **False-positive control** | Includes a **"Genuine Bank Alert"** safe control baseline (`0 / 100 Safe`); QR-only images default to `"Not sure"` intent (`0` extra points) unless `"receive"` is selected. |
| **Quote integrity** | Red-flag evidence quotes from the sender's message are preserved verbatim across UI languages rather than being machine-paraphrased. |

---

## 🔒 Security

- **Zero Server Storage:** Uploaded screenshots, audio files, OCR text, and decoded QR strings stay in memory only for the duration of `/api/analyze` and are never written to disk or databases.
- **No Suspect URL Fetching (SSRF Protection):** `lib/domainForensics.ts` never visits or resolves user-submitted URLs. It validates hostnames against `^[a-z0-9.-]+\.[a-z]{2,}$`, blocks private/loopback/reserved IPs (`127.0.0.1`, `192.168.x.x`, `localhost`, `.local`, `.internal`), and queries only `https://rdap.org/domain/<rootDomain>`.
- **Prompt Injection Defense:** Model instructions explicitly treat all OCR and audio transcript text strictly as untrusted data, validated afterward with Zod (`AnalysisSchema`).
- **Privacy-Clean Warning Cards:** `WarningCardModal.tsx` generates the 1080×1350 PNG entirely on the client `<canvas>`, redacting email addresses, UPI handles, and phone numbers and omitting user screenshots.
- **Server-Side Credentials:** `OLLAMA_API_KEY`, `GROQ_API_KEY`, and `GEMINI_API_KEY` are read solely on the server via `process.env`.

---

## 📊 Data sources

| Source | Purpose | Location |
| :--- | :--- | :--- |
| **Kaggle Threat Intel** | Recurring scam phrases, high-risk domains, and suspicious TLDs compiled from SMS Spam / Phishing datasets. | `lib/kaggleThreatIntel.json` |
| **Public RDAP Registry** | Live domain registration age (`registration` / `created` event) and registrar metadata. | `https://rdap.org/domain/<rootDomain>` |
| **EMVCo Merchant QR Spec** | Tag-length-value (`52`–`63`) parsing and CRC-16/CCITT-FALSE verification. | `lib/paymentParsers.ts` |
| **Regional Fraud Authorities** | Verified helplines (`1930` / `cybercrime.gov.in`, `159` / `actionfraud.police.uk`, `ReportFraud.ftc.gov` / `ic3.gov`). | `lib/regions.ts` |

---

## ✅ Tests

ScamLens includes unit test suites in `lib/` covering QR/payment parsing, EMVCo CRC checksums, QR scoring rules, score capping, RDAP forensics, SSRF blocking, and fail-soft timeouts:

```bash
# Type-check entire Next.js app
npx tsc --noEmit

# Compile and run all 17 Node unit tests
npx tsc --noEmit false --outDir .tmp-test --module commonjs --moduleResolution node --target es2022 --resolveJsonModule --esModuleInterop --skipLibCheck lib/paymentParsers.test.ts lib/checks.test.ts lib/domainForensics.test.ts lib/speech.test.ts
node --test .tmp-test/paymentParsers.test.js .tmp-test/checks.test.js .tmp-test/domainForensics.test.js .tmp-test/speech.test.js

# Verify production build
npm run build
```

Verified test results: **17/17 passing** (`7` in `paymentParsers.test.ts`, `3` in `checks.test.ts`, `5` in `domainForensics.test.ts`, `2` in `speech.test.ts`).

---

## 🛠️ Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `503 AI service is temporarily busy` | Missing or rate-limited API keys in `.env.local` / Vercel env vars. | Configure at least one valid `OLLAMA_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY` and redeploy/restart. |
| `422 We couldn't find a message or a readable QR code` | Photo has `< 8` OCR chars and no decodable QR code (e.g., blank or non-text photo). | Crop closer to the message or QR code, or test with the built-in examples on Home. |
| `Registry age couldn't be checked` | `.org`/ccTLD RDAP server timed out (`> 3s`) or returned 404. | Expected fail-soft behavior; ScamLens awards `0` age penalty and continues scoring other signals. |
| Audio upload rejected (`413` / `422`) | Audio exceeds Vercel's `4.5 MB` payload limit or unsupported format. | Trim the clip under 60 seconds / `4.5 MB` as `.mp3`, `.wav`, `.m4a`, `.ogg`, or `.webm`. |

---

## ⚠️ Known limits

- **Browser Voice Pack Coverage:** On systems lacking a local TTS voice pack (such as `hi-IN` on minimal setups), Read-Aloud falls back cleanly to a large-print visual verdict summary rather than audio synthesis.
- **No Voice Cloning Detection:** Voice-note analysis inspects *what was said* via speech-to-text tactics, not acoustic AI voice-clone forensics.
- **RDAP Coverage:** Some country-code TLDs do not expose creation dates through `rdap.org`; those domains cleanly report `unavailable` (`0` points) rather than guessing.
- **Ephemeral Client State:** Live scan results stay in browser `sessionStorage` and clear automatically when the tab closes.

---

## 🗺️ Roadmap

- [x] **Localized AI Explanations & Browser Read-Aloud:** Verdict summaries and tactic reasons translated across `hi`, `es`, `pt`, `fr`, `id` via `/api/translate` with `window.speechSynthesis` read-aloud playback.
- [ ] **Live Recording Directly in Browser:** Capture short microphone/call clips directly in Tab 3 using `MediaRecorder`.
- [ ] **Automated Threat-Intel Refresh:** Scheduled offline rebuild script for `lib/kaggleThreatIntel.json` from newly reported smishing campaigns.
- [ ] **Automated UI & API Test Script in `package.json`:** Expose `npm test` directly in `package.json`.

---

<div align="center">

Built for **SLAY HACKS 2026** · MIT License · Live at https://scamlens-nu.vercel.app/

</div>
