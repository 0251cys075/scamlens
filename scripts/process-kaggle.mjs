#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import Module from "node:module";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const KAGGLE_DIR = path.join(ROOT, "data", "kaggle");
const EXTRACTED_DIR = path.join(KAGGLE_DIR, "extracted");
const THREAT_INTEL_PATH = path.join(ROOT, "lib", "kaggleThreatIntel.json");

const EXPECTED_FILES = [
  "archive.zip",
  "archive (1).zip",
  "internet_scams_archive.csv",
];

const BENIGN_REFERENCE_DOMAINS = new Set([
  "google.com",
  "youtube.com",
  "youtu.be",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "wikipedia.org",
  "amazon.com",
  "apple.com",
  "microsoft.com",
  "github.com",
  "whatsapp.com",
  "telegram.org",
  "paypal.com",
  "dhl.com",
  "fedex.com",
  "ups.com",
  "usps.com",
]);

const CURATED_PATTERNS = [
  // SMS smishing
  { phrase: "urgent action required", category: "smishing", weight: 20 },
  { phrase: "account has been suspended", category: "smishing", weight: 20 },
  { phrase: "account suspended", category: "smishing", weight: 20 },
  { phrase: "verify your account immediately", category: "smishing", weight: 20 },
  { phrase: "confirm your identity", category: "smishing", weight: 15 },
  { phrase: "unusual sign-in activity", category: "smishing", weight: 15 },
  { phrase: "claim your prize", category: "smishing", weight: 20 },
  { phrase: "you have won a", category: "smishing", weight: 20 },
  { phrase: "free entry", category: "smishing", weight: 15 },
  { phrase: "win a guaranteed", category: "smishing", weight: 20 },
  { phrase: "call our customer service", category: "smishing", weight: 15 },
  { phrase: "to claim", category: "smishing", weight: 20 },
  { phrase: "cash prize", category: "smishing", weight: 25 },
  { phrase: "t&c's apply", category: "smishing", weight: 20 },
  { phrase: "150p/msg", category: "smishing", weight: 25 },
  { phrase: "txt stop", category: "smishing", weight: 20 },
  { phrase: "reply stop", category: "smishing", weight: 20 },
  { phrase: "you have been selected", category: "smishing", weight: 20 },
  { phrase: "valid for 12 hours", category: "smishing", weight: 20 },
  { phrase: "urgent! you have won", category: "smishing", weight: 25 },
  // Fake delivery
  { phrase: "parcel is held", category: "delivery", weight: 20 },
  { phrase: "customs clearance fee", category: "delivery", weight: 25 },
  { phrase: "redelivery fee", category: "delivery", weight: 20 },
  { phrase: "delivery attempt failed", category: "delivery", weight: 15 },
  { phrase: "update your shipping address", category: "delivery", weight: 20 },
  { phrase: "unable to deliver your package", category: "delivery", weight: 15 },
  { phrase: "aadhaar parcel", category: "delivery", weight: 25 },
  // UPI / bank fraud
  { phrase: "send to this account", category: "upi_bank", weight: 25 },
  { phrase: "transfer to this account", category: "upi_bank", weight: 25 },
  { phrase: "rbi verification account", category: "upi_bank", weight: 25 },
  { phrase: "enter your upi pin", category: "upi_bank", weight: 25 },
  { phrase: "upi pin", category: "upi_bank", weight: 20 },
  { phrase: "share the otp", category: "upi_bank", weight: 25 },
  { phrase: "send the otp", category: "upi_bank", weight: 25 },
  { phrase: "verification fee", category: "upi_bank", weight: 20 },
  { phrase: "refundable deposit", category: "upi_bank", weight: 20 },
  { phrase: "refundable fee", category: "upi_bank", weight: 20 },
  { phrase: "kyc verification", category: "upi_bank", weight: 20 },
  { phrase: "account will be blocked", category: "upi_bank", weight: 20 },
  { phrase: "freeze your account", category: "upi_bank", weight: 20 },
  // Authority / video-call coercion
  { phrase: "digital arrest", category: "authority_coercion", weight: 25 },
  { phrase: "cbi cyber cell", category: "authority_coercion", weight: 25 },
  { phrase: "stay on this video call", category: "authority_coercion", weight: 25 },
  { phrase: "stay on this call", category: "authority_coercion", weight: 20 },
  { phrase: "arrest warrant", category: "authority_coercion", weight: 25 },
  { phrase: "local police will arrest you", category: "authority_coercion", weight: 25 },
  { phrase: "do not hang up", category: "authority_coercion", weight: 20 },
  { phrase: "please don't call this number", category: "authority_coercion", weight: 20 },
  { phrase: "don't tell anyone", category: "authority_coercion", weight: 20 },
  { phrase: "legal action will be taken", category: "authority_coercion", weight: 20 },
];

function ensureKaggleFiles() {
  fs.mkdirSync(KAGGLE_DIR, { recursive: true });
  fs.mkdirSync(EXTRACTED_DIR, { recursive: true });

  const existing = fs
    .readdirSync(KAGGLE_DIR)
    .filter((f) => f.endsWith(".zip") || f.endsWith(".csv"));

  if (existing.length === 0) {
    const candidateDirs = [ROOT, "C:\\Users\\LAP\\Downloads"];
    for (const fileName of EXPECTED_FILES) {
      const dest = path.join(KAGGLE_DIR, fileName);
      if (fs.existsSync(dest)) continue;
      for (const dir of candidateDirs) {
        const src = path.join(dir, fileName);
        try {
          if (fs.existsSync(src)) {
            fs.copyFileSync(src, dest);
            console.log(`[kaggle] Copied ${src} -> ${dest}`);
            break;
          }
        } catch {
          // Ignore unreadable paths outside workspace
        }
      }
    }
  }

  // Extract every .zip in data/kaggle/ into data/kaggle/extracted/<zipname>/
  const zips = fs
    .readdirSync(KAGGLE_DIR)
    .filter((f) => f.toLowerCase().endsWith(".zip"));

  for (const zipName of zips) {
    const zipPath = path.join(KAGGLE_DIR, zipName);
    const base = path.basename(zipName, ".zip").replace(/[^a-z0-9_-]+/gi, "_");
    const targetDir = path.join(EXTRACTED_DIR, base);
    fs.mkdirSync(targetDir, { recursive: true });

    const alreadyExtracted = fs
      .readdirSync(targetDir)
      .some((f) => f.toLowerCase().endsWith(".csv"));

    if (!alreadyExtracted) {
      console.log(`[kaggle] Extracting ${zipName} -> ${path.relative(ROOT, targetDir)}`);
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          `$ProgressPreference = 'SilentlyContinue'; Expand-Archive -Force -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}'`,
        ],
        { stdio: "inherit" },
      );
    }
  }
}

function collectCsvFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectCsvFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".csv")) {
      results.push(full);
    }
  }
  return results;
}

function parseCsvRows(rawText) {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  const rows = [];
  let row = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cur);
        cur = "";
      } else if (ch === "\r") {
        continue;
      } else if (ch === "\n") {
        row.push(cur);
        if (row.length > 1 || row[0] !== "") {
          rows.push(row);
        }
        row = [];
        cur = "";
      } else {
        cur += ch;
      }
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    if (row.length > 1 || row[0] !== "") {
      rows.push(row);
    }
  }
  return rows;
}

function normalizeLabel(rawLabel) {
  const v = String(rawLabel ?? "").trim().toLowerCase();
  if (
    v === "scam" ||
    v === "spam" ||
    v === "phishing" ||
    v === "fraud" ||
    v === "malicious" ||
    v === "1" ||
    v === "true"
  ) {
    return "scam";
  }
  if (
    v === "benign" ||
    v === "ham" ||
    v === "safe" ||
    v === "legitimate" ||
    v === "0" ||
    v === "false"
  ) {
    return "safe";
  }
  return "unknown";
}

function parseDataset(csvPath) {
  const raw = fs.readFileSync(csvPath, "utf8");
  const rows = parseCsvRows(raw);
  if (rows.length < 2) return { isMessagingDataset: false, records: [] };

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (names) => {
    for (const n of names) {
      const i = headers.indexOf(n);
      if (i !== -1) return i;
    }
    return -1;
  };

  const labelIdx = idx(["label", "v1", "category", "type", "class"]);
  const textIdx = idx(["message_text", "text", "v2", "message", "body", "url"]);
  const subjectIdx = idx(["subject"]);
  const categoryIdx = idx(["category"]);
  const sourceIdx = idx(["source"]);
  const languageIdx = idx(["language"]);

  if (textIdx === -1) {
    return { isMessagingDataset: false, records: [] };
  }

  // Distinguish actual message/scam/SMS/phishing datasets from general clickbait/FEVER news corpora
  const isMessagingDataset =
    headers.includes("message_text") ||
    headers.includes("v1") ||
    headers.includes("scam_id") ||
    headers.includes("url");

  const records = [];
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const body = cols[textIdx] ?? "";
    const subject = subjectIdx !== -1 ? cols[subjectIdx] ?? "" : "";
    const fullText = subject ? `${subject}\n${body}` : body;
    if (!fullText.trim()) continue;

    const label = labelIdx !== -1 ? normalizeLabel(cols[labelIdx]) : "unknown";
    const category = categoryIdx !== -1 ? String(cols[categoryIdx] ?? "") : "";
    const source = sourceIdx !== -1 ? String(cols[sourceIdx] ?? "") : "";
    const language = languageIdx !== -1 ? String(cols[languageIdx] ?? "English") : "English";

    records.push({
      text: fullText,
      label,
      category,
      source,
      language,
    });
  }

  return { isMessagingDataset, records };
}

function extractDomains(text) {
  const matches = text.match(/https?:\/\/[^\s"'<>()]+/gi) ?? [];
  const hosts = [];
  for (const rawUrl of matches) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (host && host.includes(".")) hosts.push(host);
    } catch {
      // ignore invalid URL
    }
  }
  return hosts;
}

function tokenizeWords(text) {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9'₹£$\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && w.length <= 24);
}

function classifyCategory(phrase) {
  if (/parcel|customs|delivery|shipping|package/.test(phrase)) return "delivery";
  if (/upi|bank|account|otp|pin|refund|kyc|transfer|deposit/.test(phrase)) return "upi_bank";
  if (/arrest|police|cbi|rbi|video call|hang up|warrant|legal action/.test(phrase))
    return "authority_coercion";
  return "smishing";
}

function buildThreatIntel(datasets) {
  const scamDomainCounts = new Map();
  const safeDomainSet = new Set();

  const ngramScamCounts = new Map();
  const ngramSafeCounts = new Map();

  let totalMessagingRows = 0;
  let scamRows = 0;
  let safeRows = 0;

  const messagingRecords = [];

  for (const ds of datasets) {
    if (!ds.isMessagingDataset) continue;
    for (const rec of ds.records) {
      if (rec.label === "unknown") continue;
      // Focus English phrase extraction on readable ASCII/English text so foreign templates don't noise up ngrams
      totalMessagingRows++;
      if (rec.label === "scam") scamRows++;
      else safeRows++;

      const hosts = extractDomains(rec.text);
      for (const h of hosts) {
        if (rec.label === "safe") {
          safeDomainSet.add(h);
        } else {
          scamDomainCounts.set(h, (scamDomainCounts.get(h) ?? 0) + 1);
        }
      }

      if (!rec.language || rec.language.toLowerCase() === "english") {
        messagingRecords.push(rec);
        const words = tokenizeWords(rec.text);
        const seenInDoc = new Set();
        for (let n = 2; n <= 3; n++) {
          for (let i = 0; i <= words.length - n; i++) {
            const gram = words.slice(i, i + n).join(" ");
            if (seenInDoc.has(gram)) continue;
            seenInDoc.add(gram);
            if (rec.label === "scam") {
              ngramScamCounts.set(gram, (ngramScamCounts.get(gram) ?? 0) + 1);
            } else {
              ngramSafeCounts.set(gram, (ngramSafeCounts.get(gram) ?? 0) + 1);
            }
          }
        }
      }
    }
  }

  // Top verified scam domains (appear in scam rows, zero appearances in benign rows)
  const scamDomains = Array.from(scamDomainCounts.entries())
    .filter(([host, count]) => {
      if (count < 2) return false;
      if (safeDomainSet.has(host)) return false;
      if (BENIGN_REFERENCE_DOMAINS.has(host)) return false;
      return true;
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 350)
    .map(([host]) => host);

  // Measure curated patterns directly against dataset rows to keep zero/low false-positive rates
  const phraseMap = new Map();
  for (const item of CURATED_PATTERNS) {
    let sHits = 0;
    let bHits = 0;
    for (const rec of messagingRecords) {
      if (rec.text.toLowerCase().includes(item.phrase)) {
        if (rec.label === "scam") sHits++;
        else bHits++;
      }
    }
    if (bHits === 0 || sHits >= bHits * 10) {
      phraseMap.set(item.phrase, {
        phrase: item.phrase,
        category: item.category,
        weight: item.weight,
        scamHits: sHits,
        safeHits: bHits,
      });
    }
  }

  // Mine high-precision recurring n-grams from Kaggle messaging datasets
  const STOP_GRAM =
    /^(?:in the|of the|to the|on the|for the|and the|is the|if you|you are|you have|we have|thank you|let me|this is|that you|with your|from your|to your|will be|has been|have been|can you|could you|please let|right now|at the)$/;

  const minedNgrams = [];
  for (const [gram, sCount] of ngramScamCounts.entries()) {
    if (sCount < 15) continue;
    if (STOP_GRAM.test(gram)) continue;
    if (phraseMap.has(gram)) continue;
    // Require strong scam indicator keywords inside discovered phrase so benign phrasing isn't caught
    if (
      !/(urgent|verify|suspend|prize|won|claim|customs|parcel|fee|otp|pin|bank|account|transfer|deposit|wallet|crypto|warrant|police|arrest|click|free|cash|guaranteed|refund|blocked|reward|winner|bonus)/.test(
        gram,
      )
    ) {
      continue;
    }
    const bCount = ngramSafeCounts.get(gram) ?? 0;
    if (bCount > 0 && sCount / bCount < 25) continue;
    if (bCount > 2) continue;

    minedNgrams.push({
      phrase: gram,
      category: classifyCategory(gram),
      weight: bCount === 0 && sCount >= 40 ? 20 : 15,
      scamHits: sCount,
      safeHits: bCount,
    });
  }

  minedNgrams.sort((a, b) => b.scamHits - a.scamHits);
  for (const entry of minedNgrams.slice(0, 90)) {
    phraseMap.set(entry.phrase, entry);
  }

  const threatIntel = {
    version: 1,
    generatedAt: new Date().toISOString(),
    stats: {
      totalRowsScanned: totalMessagingRows,
      scamRows,
      safeRows,
      domainsCount: scamDomains.length,
      phrasesCount: phraseMap.size,
    },
    scamDomains,
    suspiciousTlds: [
      ".xyz",
      ".top",
      ".click",
      ".link",
      ".tk",
      ".ml",
      ".ga",
      ".cf",
      ".gq",
      ".cfd",
      ".shop",
      ".vip",
      ".cc",
      ".icu",
    ],
    highRiskPhrases: Array.from(phraseMap.values()),
  };

  const jsonOutput = JSON.stringify(threatIntel, null, 2);
  fs.writeFileSync(THREAT_INTEL_PATH, jsonOutput, "utf8");
  const sizeKb = (Buffer.byteLength(jsonOutput, "utf8") / 1024).toFixed(1);
  console.log(
    `[kaggle] Wrote lib/kaggleThreatIntel.json (${sizeKb} KB): ${scamDomains.length} scam domains, ${phraseMap.size} high-risk phrases`,
  );
  if (Buffer.byteLength(jsonOutput, "utf8") >= 150 * 1024) {
    throw new Error(`kaggleThreatIntel.json exceeded 150 KB (${sizeKb} KB)`);
  }
}

/**
 * Dynamically transpiles and loads lib/checks.ts & lib/scoring.ts using the
 * local TypeScript compiler so the offline benchmark executes the exact same
 * production logic used by Next.js.
 */
function loadTsRuleEngine() {
  const ts = require("typescript");
  const cache = new Map();

  function loadTsModule(tsPath) {
    const resolved = path.resolve(tsPath);
    if (cache.has(resolved)) return cache.get(resolved).exports;

    if (resolved.endsWith(".json")) {
      const jsonData = JSON.parse(fs.readFileSync(resolved, "utf8"));
      cache.set(resolved, { exports: jsonData });
      return jsonData;
    }

    const source = fs.readFileSync(resolved, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
      fileName: resolved,
    });

    const mod = new Module(resolved);
    cache.set(resolved, mod);

    const localRequire = (specifier) => {
      if (specifier.startsWith(".")) {
        const base = path.resolve(path.dirname(resolved), specifier);
        for (const ext of ["", ".ts", ".tsx", ".json", ".js"]) {
          if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
            return loadTsModule(base + ext);
          }
        }
      }
      return require(specifier);
    };

    mod.filename = resolved;
    mod.paths = Module._nodeModulePaths(path.dirname(resolved));
    const fn = new Function(
      "exports",
      "require",
      "module",
      "__filename",
      "__dirname",
      outputText,
    );
    fn(mod.exports, localRequire, mod, resolved, path.dirname(resolved));
    return mod.exports;
  }

  const checksMod = loadTsModule(path.join(ROOT, "lib", "checks.ts"));
  const scoringMod = loadTsModule(path.join(ROOT, "lib", "scoring.ts"));
  return {
    buildRawAnalysisFromText: checksMod.buildRawAnalysisFromText,
    scoreAnalysis: scoringMod.scoreAnalysis,
  };
}

function runBenchmark(datasets) {
  const { buildRawAnalysisFromText, scoreAnalysis } = loadTsRuleEngine();

  console.log("\n=== ScamLens Offline Benchmark (lib/checks.ts + lib/scoring.ts) ===");
  for (const ds of datasets) {
    let actualScam = 0;
    let detectedScam = 0;
    let actualSafe = 0;
    let falsePositives = 0;

    for (const rec of ds.records) {
      if (rec.label !== "scam" && rec.label !== "safe") continue;
      const raw = buildRawAnalysisFromText(rec.text);
      const scored = scoreAnalysis(raw, "");
      const flagged = scored.riskScore >= 30;

      if (rec.label === "scam") {
        actualScam++;
        if (flagged) detectedScam++;
      } else {
        actualSafe++;
        if (flagged) falsePositives++;
      }
    }

    const relPath = path.relative(ROOT, ds.path);
    const detectionRate =
      actualScam > 0 ? ((detectedScam / actualScam) * 100).toFixed(2) + "%" : "N/A";
    const safeFpr =
      actualSafe > 0 ? ((falsePositives / actualSafe) * 100).toFixed(2) + "%" : "N/A";
    const corpusNote = ds.isMessagingDataset
      ? "Messaging scam/SMS corpus"
      : "News/clickbait corpus (non-messaging)";

    console.log(
      [
        `\nFile: ${relPath} [${corpusNote}]`,
        `  Total rows:          ${ds.records.length.toLocaleString()} (scam: ${actualScam.toLocaleString()}, safe: ${actualSafe.toLocaleString()})`,
        `  Scam detection rate: ${detectionRate} (${detectedScam.toLocaleString()}/${actualScam.toLocaleString()})`,
        `  Safe false-positive: ${safeFpr} (${falsePositives.toLocaleString()}/${actualSafe.toLocaleString()})`,
      ].join("\n"),
    );
  }
}

function main() {
  ensureKaggleFiles();
  const csvFiles = collectCsvFiles(KAGGLE_DIR);
  if (csvFiles.length === 0) {
    throw new Error(`No CSV files found in ${KAGGLE_DIR}`);
  }

  console.log(`[kaggle] Found ${csvFiles.length} CSV file(s):`);
  const datasets = csvFiles.map((csvPath) => {
    const parsed = parseDataset(csvPath);
    console.log(
      `  - ${path.relative(ROOT, csvPath)} (${parsed.records.length.toLocaleString()} rows)`,
    );
    return { path: csvPath, ...parsed };
  });

  buildThreatIntel(datasets);
  runBenchmark(datasets);
}

main();
