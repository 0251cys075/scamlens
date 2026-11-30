"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import Tesseract from "tesseract.js";
import { useResult } from "@/components/ResultProvider";
import { CALL_CHECK_QUESTIONS, scoreLiveCall } from "@/lib/callCheck";
import { LANGS, SUPPORTED, t, type LangCode } from "@/lib/i18n";
import { decodeQrFromFiles } from "@/lib/qr";
import { scoreAnalysis, type RawAnalysisResponse } from "@/lib/scoring";
import type { RegionCode } from "@/lib/types";

const REGION_NAV_ITEMS: Array<{ code: RegionCode; label: string; dataPath: string }> = [
  { code: "global", label: "Global", dataPath: "scamlens-scanner" },
  { code: "india", label: "India", dataPath: "scamlens-india" },
  { code: "us", label: "US", dataPath: "scamlens-us" },
  { code: "uk", label: "UK", dataPath: "scamlens-uk" },
];

const REGION_GUIDANCE_NOTE: Record<RegionCode, string> = {
  global: "Region: Global",
  india: "Region: India — checks UPI/1930 cybercrime guidance",
  uk: "Region: UK — checks 159 bank scam & Action Fraud guidance",
  us: "Region: US — checks FTC & wire-fraud guidance",
};

const MAX_DIMENSION = 1400;
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const PREVIEW_MAX_DIMENSION = 420;
const MAX_FILES = 6;
const MAX_FILE_SIZE_BYTES = 250 * 1024 * 1024;
const MAX_AUDIO_BYTES = 4.5 * 1024 * 1024;
const OCR_TIMEOUT_MS = 10_000;
const ANALYZE_TIMEOUT_MS = 90_000;

async function extractBrowserOcrText(images: Blob[]): Promise<string> {
  const ocrPromise = (async () => {
    const sections: string[] = [];
    for (let i = 0; i < images.length; i++) {
      const ocrResult = await Tesseract.recognize(images[i], "eng");
      const trimmed = ocrResult.data.text?.trim() ?? "";
      if (trimmed) {
        sections.push(
          images.length > 1
            ? `--- Screenshot ${i + 1} ---\n${trimmed}`
            : trimmed,
        );
      }
    }
    return sections.join("\n\n").trim();
  })();

  const timeoutPromise = new Promise<string>((resolve) => {
    window.setTimeout(() => resolve(""), OCR_TIMEOUT_MS);
  });

  try {
    return await Promise.race([ocrPromise, timeoutPromise]);
  } catch {
    return "";
  }
}

async function prepareImageForUpload(file: File): Promise<{
  uploadBlob: Blob;
  previewDataUrl: string;
}> {
  const imageBitmap = await createImageBitmap(file);
  try {
    const longestSide = Math.max(imageBitmap.width, imageBitmap.height);
    const scale = longestSide > MAX_DIMENSION ? MAX_DIMENSION / longestSide : 1;
    const width = Math.max(1, Math.round(imageBitmap.width * scale));
    const height = Math.max(1, Math.round(imageBitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare image in this browser.");
    }
    ctx.drawImage(imageBitmap, 0, 0, width, height);

    let uploadBlob: Blob | null = null;
    for (const quality of [0.85, 0.72, 0.58, 0.45]) {
      const candidate = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (candidate && candidate.size <= MAX_UPLOAD_BYTES) {
        uploadBlob = candidate;
        break;
      }
      uploadBlob = candidate;
    }

    if (!uploadBlob || uploadBlob.size > MAX_UPLOAD_BYTES) {
      throw new Error("Image is still over 3.5 MB after compression.");
    }

    // Small preview data URL so sessionStorage stays well within quota.
    const previewScale =
      longestSide > PREVIEW_MAX_DIMENSION
        ? PREVIEW_MAX_DIMENSION / longestSide
        : 1;
    const previewCanvas = document.createElement("canvas");
    previewCanvas.width = Math.max(1, Math.round(imageBitmap.width * previewScale));
    previewCanvas.height = Math.max(1, Math.round(imageBitmap.height * previewScale));
    const previewCtx = previewCanvas.getContext("2d");
    let previewDataUrl = "";
    if (previewCtx) {
      previewCtx.drawImage(
        imageBitmap,
        0,
        0,
        previewCanvas.width,
        previewCanvas.height,
      );
      previewDataUrl = previewCanvas.toDataURL("image/jpeg", 0.62);
    }

    return { uploadBlob, previewDataUrl };
  } finally {
    imageBitmap.close();
  }
}

export default function HomeView() {
  const router = useRouter();
  const { setResult, region, setRegion, lang, setLang } = useResult();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [thumbnailUrls, setThumbnailUrls] = useState<string[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [selectedAudio, setSelectedAudio] = useState<File | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [notAMessage, setNotAMessage] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<"screenshot" | "call" | "audio">("screenshot");
  const [callAnswers, setCallAnswers] = useState<boolean[]>(() =>
    CALL_CHECK_QUESTIONS.map(() => false),
  );
  const [familySafeWord, setFamilySafeWord] = useState("");

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (selectedFiles.length === 0) {
      setThumbnailUrls([]);
      return;
    }

    const objectUrls = selectedFiles.map((file) => URL.createObjectURL(file));
    setThumbnailUrls(objectUrls);

    return () => {
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  // Ctrl+V clipboard paste support — only when not currently scanning
  useEffect(() => {
    if (isScanning) return;

    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedImages: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            pastedImages.push(file);
          }
        }
      }
      if (pastedImages.length > 0) {
        handleFiles(pastedImages);
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isScanning]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleFiles(files: FileList | File[] | null) {
    const incoming = files ? Array.from(files) : [];
    if (incoming.length === 0) return;

    const validIncoming: File[] = [];
    for (const file of incoming) {
      const isImage =
        file.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
      if (!isImage) {
        setNotAMessage(false);
        setFileError(t("upload.err.file_type", lang));
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setNotAMessage(false);
        setFileError(t("upload.err.file_size", lang));
        return;
      }

      validIncoming.push(file);
    }

    setNotAMessage(false);
    setFileError(null);
    setSelectedFiles((prev) => {
      const merged = [...prev];
      for (const file of validIncoming) {
        const duplicate = merged.some(
          (existing) => existing.name === file.name && existing.size === file.size,
        );
        if (duplicate) continue;
        if (merged.length >= MAX_FILES) {
          setFileError(t("upload.err.max_files", lang, { max: MAX_FILES }));
          break;
        }
        merged.push(file);
      }
      return merged;
    });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    handleFiles(event.target.files);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    handleFiles(event.dataTransfer.files);
  }

  function removeSelectedFile(indexToRemove: number) {
    setFileError(null);
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  }

  function handleAudioSelection(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const isValidAudio =
      file.type.startsWith("audio/") ||
      /\.(mp3|wav|m4a|ogg|webm)$/i.test(file.name);
    if (!isValidAudio) {
      setAudioError("Use MP3, WAV, M4A, OGG, or WebM audio files.");
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setAudioError("Audio file must be under 4.5 MB (max 60 seconds).");
      return;
    }
    setAudioError(null);
    setSelectedAudio(file);
  }

  async function handleAnalyzeAudio() {
    if (!selectedAudio) {
      audioInputRef.current?.click();
      return;
    }

    setAudioError(null);
    setNotAMessage(false);
    setIsScanning(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ANALYZE_TIMEOUT_MS);

    try {
      const formData = new FormData();
      formData.append("audio", selectedAudio, selectedAudio.name || "voice-note.webm");
      formData.append("region", region);
      formData.append("lang", lang);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      } & RawAnalysisResponse;

      if (!response.ok) {
        throw new Error(
          payload.message || payload.error || "Could not analyze voice note.",
        );
      }

      const scored = scoreAnalysis({ ...payload, isAudio: true }, "");
      setResult(scored, []);
      router.push("/results");
    } catch (err) {
      setIsScanning(false);
      if (err instanceof DOMException && err.name === "AbortError") {
        if (timedOut) {
          setAudioError(t("upload.err.timeout", lang));
        }
        return;
      }
      setAudioError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing the voice note.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }

  async function handleAnalyze() {
    if (selectedFiles.length === 0) {
      fileInputRef.current?.click();
      return;
    }

    setNotAMessage(false);
    setFileError(null);
    setIsScanning(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ANALYZE_TIMEOUT_MS);

    try {
      const [prepared, qrPayloads] = await Promise.all([
        Promise.all(selectedFiles.map((file) => prepareImageForUpload(file))),
        decodeQrFromFiles(selectedFiles),
      ]);
      const combinedOcrText = await extractBrowserOcrText(
        prepared.map((item) => item.uploadBlob),
      );
      const formData = new FormData();
      prepared.forEach(({ uploadBlob }, index) => {
        const baseName = selectedFiles[index]?.name
          ? selectedFiles[index].name.replace(/\.[^.]+$/, "")
          : `screenshot-${index + 1}`;
        formData.append("images", uploadBlob, `${baseName}.jpg`);
      });
      formData.append("ocrText", combinedOcrText);
      qrPayloads.slice(0, 5).forEach((qr) => {
        formData.append("qr_payloads", qr.slice(0, 2048));
      });
      formData.append("region", region);
      const previewUrls = prepared
        .map((item) => item.previewDataUrl)
        .filter(Boolean);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      } & RawAnalysisResponse;

      if (response.status === 422) {
        setIsScanning(false);
        setNotAMessage(true);
        return;
      }

      if (!response.ok) {
        throw new Error(
          payload.message || payload.error || "Could not analyze screenshot.",
        );
      }

      const scored = scoreAnalysis(
        {
          ...payload,
          qrPayloads: payload.qrPayloads ?? qrPayloads,
        },
        previewUrls[0] ?? "",
      );
      setResult(scored, previewUrls);
      router.push("/results");
    } catch (err) {
      setIsScanning(false);
      if (err instanceof DOMException && err.name === "AbortError") {
        if (timedOut) {
          setFileError(t("upload.err.timeout", lang));
        }
        return;
      }
      setFileError(
        err instanceof Error
          ? err.message
          : t("upload.err.generic", lang),
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }

  function handleCancelScan() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsScanning(false);
  }

  function handleTryExample() {
    setNotAMessage(false);
    document.getElementById("examples")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="bg-background font-body-md text-on-surface antialiased">
      <header className="fixed top-0 left-0 w-full z-50 bg-[#0F172A]/85 backdrop-blur-md">
        <div className="h-20 w-full max-w-[1440px] mx-auto px-margin flex items-center justify-between">
          <a
            className="flex items-center gap-space-sm group"
            data-path="scamlens-scanner"
            href="#"
          >
            <div className="w-10 h-10 rounded-xl bg-primary-container flex items-center justify-center relative shadow-sm">
              <svg
                className="w-5 h-5 text-on-primary"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="7"></circle>
                <path d="m20 20-3.5-3.5"></path>
              </svg>
              <span className="absolute -top-1 -right-1 w-3 h-2.5 bg-tertiary-container rounded-xs transform rotate-12 flex items-center justify-center">
                <span className="w-1 h-1 bg-white rounded-full"></span>
              </span>
            </div>
            <div className="flex items-baseline tracking-tight font-headline-lg text-headline-lg text-white font-bold">
              Scam
              <span className="text-primary-fixed-dim font-headline-lg text-headline-lg">
                Lens
              </span>
            </div>
          </a>
          <div className="flex items-center gap-space-md">
            <div className="hidden md:flex items-center gap-space-xs px-space-sm py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-sm text-white/80 font-label-sm text-label-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed"></span>
              <span>{t("nav.tagline", lang)}</span>
            </div>
            <nav
              className="flex items-center bg-white/10 rounded-full p-1 backdrop-blur-sm"
              data-active-classes="bg-white/20 text-white font-bold"
              aria-label={t("nav.region_aria", lang)}
            >
              {REGION_NAV_ITEMS.map((item) => {
                const isActive = region === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    aria-pressed={isActive}
                    className={
                      isActive
                        ? "px-3 py-1 rounded-full transition-colors bg-white/20 text-white font-bold"
                        : "px-3 py-1 rounded-full text-white/70 hover:text-white font-label-sm text-label-sm transition-colors"
                    }
                    data-path={item.dataPath}
                    onClick={() => setRegion(item.code)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="relative bg-white/10 rounded-full p-1 backdrop-blur-sm">
              <select
                value={lang}
                onChange={(event) => setLang(event.target.value as LangCode)}
                aria-label={t("nav.lang_aria", lang)}
                className="appearance-none bg-transparent text-white font-label-sm text-label-sm pl-3 pr-7 py-1 rounded-full focus:outline-none cursor-pointer"
              >
                {SUPPORTED.map((code) => (
                  <option key={code} value={code} className="bg-[#0F172A] text-white">
                    {LANGS[code].label}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined text-[16px] text-white/70 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">
                expand_more
              </span>
            </div>
          </div>
        </div>
      </header>
      <main className="w-full pt-20 bg-background">
        <div className="flex flex-col w-full font-body-md text-on-surface antialiased bg-[#F7F8FC]">
          {/* HERO SECTION WITH NOC-NAVY ATMOSPHERE */}
          <section className="relative w-full overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#1E1B4B] to-[#312E81] text-white pt-12 pb-32">
            {/* Diffuse Ambient Glow Blobs */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[850px] h-[340px] bg-primary/20 blur-[110px] pointer-events-none rounded-full"></div>
            <div className="absolute -top-16 left-1/4 w-[420px] h-[280px] bg-primary-container/25 blur-[90px] pointer-events-none rounded-full"></div>
            <div className="relative max-w-[1200px] mx-auto px-margin text-center">
              {/* Reassurance Chips */}
              <div className="flex flex-wrap items-center justify-center gap-space-sm mb-6">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-white/90 text-label-sm font-label-sm shadow-sm">
                  <span className="material-symbols-outlined text-emerald-400 text-[18px]">
                    check_circle
                  </span>
                  {t("hero.chip.no_account", lang)}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-white/90 text-label-sm font-label-sm shadow-sm">
                  <span className="material-symbols-outlined text-emerald-400 text-[18px]">
                    check_circle
                  </span>
                  {t("hero.chip.not_stored", lang)}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-white/90 text-label-sm font-label-sm shadow-sm">
                  <span className="material-symbols-outlined text-emerald-400 text-[18px]">
                    check_circle
                  </span>
                  {t("hero.chip.free", lang)}
                </span>
              </div>
              {/* Main Headline */}
              <h1 className="font-headline-xl text-headline-xl text-white font-bold tracking-tight max-w-4xl mx-auto leading-tight">
                {t("hero.title", lang)}
              </h1>
              {/* Friendly Subtext */}
              <p className="font-body-lg text-body-lg text-slate-200 max-w-2xl mx-auto mt-4 leading-relaxed font-normal">
                {t("hero.subtitle", lang)}
              </p>
            </div>
          </section>
          {/* UPLOAD & SCANNING WORKSPACE */}
          <section className="relative w-full max-w-[1200px] mx-auto px-margin -mt-20 z-10">
            <div className="max-w-[760px] mx-auto">
              {/* Main Surface Container Card */}
              <div className="bg-surface-container-lowest rounded-[20px] p-8 shadow-[0_20px_40px_-15px_rgba(15,23,42,0.12)]">
                {/* 3-mode switcher pills */}
                {!isScanning ? (
                  <div
                    className="flex flex-wrap items-center gap-1.5 p-1 bg-surface-container-low rounded-xl w-fit mx-auto mb-6"
                    role="tablist"
                    aria-label="Scan mode"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "screenshot"}
                      onClick={() => setActiveTab("screenshot")}
                      className={`px-3.5 py-1.5 rounded-lg text-label-sm font-label-sm transition-all ${
                        activeTab === "screenshot"
                          ? "bg-white text-primary shadow-xs font-semibold"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      Screenshot / QR
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "call"}
                      onClick={() => setActiveTab("call")}
                      className={`px-3.5 py-1.5 rounded-lg text-label-sm font-label-sm transition-all ${
                        activeTab === "call"
                          ? "bg-white text-primary shadow-xs font-semibold"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      I&apos;m on a call right now
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "audio"}
                      onClick={() => setActiveTab("audio")}
                      className={`px-3.5 py-1.5 rounded-lg text-label-sm font-label-sm transition-all ${
                        activeTab === "audio"
                          ? "bg-white text-primary shadow-xs font-semibold"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      Voice note / audio
                    </button>
                  </div>
                ) : null}
                {activeTab === "call" && !isScanning ? (
                  (() => {
                    const liveCallResult = scoreLiveCall(callAnswers, region);
                    const scoreBarColor =
                      liveCallResult.riskScore >= 66
                        ? "bg-[#E11D48]"
                        : liveCallResult.riskScore >= 31
                          ? "bg-[#D97706]"
                          : "bg-[#059669]";
                    const scoreBadgeClass =
                      liveCallResult.riskScore >= 66
                        ? "bg-[#FFF1F2] text-[#E11D48]"
                        : liveCallResult.riskScore >= 31
                          ? "bg-[#FFFBEB] text-[#D97706]"
                          : "bg-[#ECFDF5] text-[#059669]";

                    return (
                      <div className="flex flex-col gap-6" id="view-live-call">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                          <div>
                            <h2 className="text-[18px] font-bold text-[#0F172A]">
                              Live Call / Video-Call Pressure Check
                            </h2>
                            <p className="text-xs text-[#475569] mt-0.5">
                              Answer honestly while you are on the phone—updates instantly without AI.
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${scoreBadgeClass}`}
                          >
                            {liveCallResult.riskScore} / 100 — {liveCallResult.riskLabel}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${scoreBarColor}`}
                              style={{ width: `${liveCallResult.riskScore}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                            <span>0–30 Safe</span>
                            <span>31–65 Suspicious</span>
                            <span>66–100 Likely Scam</span>
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {CALL_CHECK_QUESTIONS.map((item, idx) => {
                            const isYes = Boolean(callAnswers[idx]);
                            return (
                              <div
                                key={item.id}
                                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <span className="text-sm font-medium text-[#0F172A]">
                                  {idx + 1}. {item.question}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    aria-pressed={isYes}
                                    onClick={() =>
                                      setCallAnswers((prev) =>
                                        prev.map((val, i) => (i === idx ? true : val)),
                                      )
                                    }
                                    className={
                                      isYes
                                        ? "px-3.5 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-semibold transition-colors"
                                        : "px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors"
                                    }
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    aria-pressed={!isYes}
                                    onClick={() =>
                                      setCallAnswers((prev) =>
                                        prev.map((val, i) => (i === idx ? false : val)),
                                      )
                                    }
                                    className={
                                      !isYes
                                        ? "px-3.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold transition-colors"
                                        : "px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors"
                                    }
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setResult(liveCallResult, []);
                            router.push("/results");
                          }}
                          className="w-full h-14 rounded-xl font-bold text-base bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                        >
                          <span>See full recovery steps</span>
                          <span className="material-symbols-outlined text-[20px]">
                            arrow_forward
                          </span>
                        </button>

                        {/* Family Safe-Word Card */}
                        <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                              <span className="material-symbols-outlined text-[18px] text-[#4F46E5]">
                                shield_person
                              </span>
                              <span>Family Safe-Word Card</span>
                            </div>
                            <p className="text-xs text-[#475569]">
                              Agree on one secret offline phrase with parents or family. Never stored—stays only on your printed card.
                            </p>
                            <input
                              type="text"
                              value={familySafeWord}
                              onChange={(event) => setFamilySafeWord(event.target.value)}
                              placeholder="Write family safe-word to print (e.g., Mango-42)"
                              className="w-full max-w-xs px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-primary-container"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-50 transition-colors shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              print
                            </span>
                            <span>Print card</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : activeTab === "audio" && !isScanning ? (
                  <>
                    <input
                      ref={audioInputRef}
                      className="hidden"
                      type="file"
                      accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                      onChange={(event) => {
                        handleAudioSelection(event.target.files);
                        event.target.value = "";
                      }}
                    />
                    <div className="flex flex-col gap-6" id="view-audio">
                      <div
                        className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/40 rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer transition-colors group"
                        onClick={() => audioInputRef.current?.click()}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          handleAudioSelection(event.dataTransfer.files);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            audioInputRef.current?.click();
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label="Upload voice note or call recording"
                      >
                        <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center text-primary-container mb-3 transition-transform group-hover:scale-105">
                          <span className="material-symbols-outlined text-[30px]">
                            mic
                          </span>
                        </div>
                        <div className="text-[17px] font-semibold text-[#0F172A]">
                          {selectedAudio
                            ? selectedAudio.name
                            : "Drag a voice note or call recording here, or click to browse"}
                        </div>
                        <div className="text-[13px] text-[#475569] mt-1 font-normal" aria-live="polite">
                          {audioError ??
                            (selectedAudio
                              ? `${(selectedAudio.size / (1024 * 1024)).toFixed(2)} MB ready to transcribe & check`
                              : "Max 60 seconds / 4.5 MB — audio is transcribed and never stored")}
                        </div>
                        {selectedAudio ? (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedAudio(null);
                              setAudioError(null);
                            }}
                            className="mt-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:text-[#E11D48] transition-colors"
                          >
                            <span className="material-symbols-outlined text-[14px]">close</span>
                            Remove audio
                          </button>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50/70 border border-indigo-100 text-xs font-medium text-slate-600">
                          <span className="material-symbols-outlined text-[14px] text-[#4F46E5]">
                            info
                          </span>
                          <span>ScamLens checks spoken tactics, not whether a voice is AI-cloned.</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleAnalyzeAudio}
                        className="w-full h-14 rounded-xl font-bold text-base bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                      >
                        <span>Analyze voice note</span>
                        <span className="material-symbols-outlined text-[20px]">
                          arrow_forward
                        </span>
                      </button>
                    </div>
                  </>
                ) : !isScanning ? (
                  <>
                    {/* STATE 1: READY / DEFAULT */}
                    <input
                      ref={fileInputRef}
                      className="hidden"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileChange}
                    />
                    <div className="flex flex-col gap-6" id="view-ready">
                      <div
                        className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/40 rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer transition-colors group"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={handleDrop}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        aria-label="Upload screenshots"
                      >
                        <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center text-primary-container mb-3 transition-transform group-hover:scale-105">
                          <span className="material-symbols-outlined text-[30px]">
                            cloud_upload
                          </span>
                        </div>
                        <div className="text-[17px] font-semibold text-[#0F172A]">
                          {selectedFiles.length > 0
                            ? t(
                                selectedFiles.length === 1
                                  ? "upload.selected_one"
                                  : "upload.selected_many",
                                lang,
                                { count: selectedFiles.length },
                              )
                            : t("upload.drop_title", lang)}
                        </div>
                        <div className="text-[13px] text-[#475569] mt-1 font-normal" aria-live="polite">
                          {fileError ??
                            (selectedFiles.length > 0
                              ? t("upload.ready_hint", lang)
                              : t("upload.helper_hint", lang))}
                        </div>
                        {selectedFiles.length > 0 ? (
                          <div
                            className="mt-4 flex flex-wrap items-center justify-center gap-2.5"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {thumbnailUrls.map((thumbUrl, index) => (
                              <div key={`${selectedFiles[index]?.name}-${index}`} className="relative group/thumb">
                                <img
                                  src={thumbUrl}
                                  alt={`Selected screenshot ${index + 1}`}
                                  className="h-16 w-16 object-cover rounded-lg border border-indigo-200 bg-white shadow-xs"
                                />
                                <button
                                  type="button"
                                  aria-label={`Remove screenshot ${index + 1}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    removeSelectedFile(index);
                                  }}
                                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shadow hover:bg-[#E11D48] transition-colors"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                            {selectedFiles.length < MAX_FILES ? (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  fileInputRef.current?.click();
                                }}
                                className="h-16 px-3 rounded-lg border border-dashed border-indigo-300 bg-white/80 hover:bg-white text-xs font-semibold text-[#4F46E5] flex items-center justify-center transition-colors"
                              >
                                {t("upload.add_more", lang)}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                        <div className="inline-flex items-center gap-1.5 text-slate-500 text-xs mt-3 pt-2 border-t border-indigo-100/70">
                          <span className="material-symbols-outlined text-[16px] text-slate-400">
                            crop
                          </span>
                          <span>{t("upload.tip", lang)}</span>
                        </div>
                      </div>
                      {notAMessage && (
                        <div
                          className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          role="status"
                        >
                          <div className="flex items-start gap-3">
                            <span className="material-symbols-outlined text-amber-600 text-[22px] shrink-0 mt-0.5">
                              info
                            </span>
                            <div>
                              <div className="text-sm font-semibold text-[#0F172A]">
                                {t("upload.not_message_title", lang)}
                              </div>
                              <p className="text-xs text-[#475569] mt-0.5">
                                {t("upload.not_message_desc", lang)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleTryExample}
                            className="px-4 py-2 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-[#4F46E5] hover:bg-indigo-50 transition-colors shrink-0"
                          >
                            {t("upload.try_example", lang)}
                          </button>
                        </div>
                      )}
                      <div className="flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50/70 border border-indigo-100 text-xs font-medium text-slate-600">
                          <span className="material-symbols-outlined text-[14px] text-[#4F46E5]">
                            public
                          </span>
                          <span>{t(`region.note.${region}`, lang)}</span>
                        </span>
                      </div>
                      <button type="button" onClick={handleAnalyze} className="w-full h-14 rounded-xl font-bold text-base bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2">
                        <span>
                          {selectedFiles.length > 1
                            ? t("upload.analyze_many", lang, { count: selectedFiles.length })
                            : t("upload.analyze_one", lang)}
                        </span>
                        <span className="material-symbols-outlined text-[20px]">
                          arrow_forward
                        </span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div
                    className="flex flex-col md:flex-row gap-6 items-center"
                    id="view-scanning"
                  >
                    {/* Screenshot Scan Frame with Laser */}
                    <div className="relative w-full md:w-5/12 aspect-[4/5] max-h-[300px] rounded-xl overflow-hidden bg-slate-100 shadow-inner flex items-center justify-center">
                      {thumbnailUrls[0] ? (
                        <img
                          src={thumbnailUrls[0]}
                          alt="Uploaded screenshot preview"
                          className="object-contain max-h-72 w-full rounded-xl"
                        />
                      ) : null}
                      {selectedFiles.length > 1 ? (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-semibold backdrop-blur-sm">
                          1 of {selectedFiles.length} screenshots
                        </span>
                      ) : null}
                      {/* Laser Scanning Beam */}
                      <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#4F46E5] to-transparent shadow-[0_0_12px_#4F46E5] animate-[scan_2.4s_ease-in-out_infinite]"></div>
                    </div>
                    {/* Step Progression Checklist */}
                    <div className="w-full md:w-7/12 flex flex-col justify-center py-2">
                      <div className="text-headline-sm font-headline-sm font-bold text-[#0F172A] mb-1">
                        {t("scan.title", lang)}
                      </div>
                      <p className="text-body-sm font-body-sm text-[#475569] mb-6">
                        {t("scan.subtitle", lang)}
                      </p>
                      <div className="flex flex-col gap-4">
                        {/* Step 1: Done */}
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[18px]">
                              check
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-body-sm font-body-sm font-semibold text-[#0F172A]">
                              {t("scan.step1.title", lang)}
                            </span>
                            <span className="text-xs text-[#475569]">
                              {t("scan.step1.desc", lang)}
                            </span>
                          </div>
                        </div>
                        {/* Step 2: Active */}
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-indigo-50 text-primary-container flex items-center justify-center shrink-0">
                            <svg
                              className="animate-spin w-4 h-4 text-primary-container"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                d="M4 12a8 8 0 018-8v8H4z"
                                fill="currentColor"
                              ></path>
                            </svg>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-body-sm font-body-sm font-semibold text-[#0F172A]">
                              {t("scan.step2.title", lang)}
                            </span>
                            <span className="text-xs text-indigo-600 font-medium">
                              {t("scan.step2.desc", lang)}
                            </span>
                          </div>
                        </div>
                        {/* Step 3: Pending */}
                        <div className="flex items-center gap-3 opacity-60">
                          <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                            <div className="w-2 h-2 rounded-full bg-slate-400"></div>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-body-sm font-body-sm font-medium text-slate-700">
                              {t("scan.step3.title", lang)}
                            </span>
                            <span className="text-xs text-slate-400">
                              {t("scan.step3.desc", lang)}
                            </span>
                          </div>
                        </div>
                      </div>
                      {/* Cancel / Reset Action */}
                      <button type="button" onClick={handleCancelScan} className="mt-6 text-left text-xs font-semibold text-primary hover:text-indigo-800 transition-colors flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">
                          close
                        </span>
                        {t("scan.cancel", lang)}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
          {/* HOW IT WORKS STRIP */}
          <section className="w-full max-w-[1200px] mx-auto px-margin py-20">
            <div className="text-center max-w-xl mx-auto mb-12">
              <h2 className="font-headline-lg text-headline-lg font-bold text-[#0F172A]">
                {t("how.title", lang)}
              </h2>
              <p className="font-body-md text-body-md text-[#475569] mt-2">
                {t("how.subtitle", lang)}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Step 1 */}
              <div className="bg-surface-container-lowest rounded-[20px] p-8 shadow-sm flex flex-col items-start">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-primary-container flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-[26px]">
                    document_scanner
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-label-sm font-label-sm mb-3">
                  {t("how.step1.badge", lang)}
                </div>
                <h3 className="font-headline-sm text-headline-sm font-bold text-[#0F172A] mb-2">
                  {t("how.step1.title", lang)}
                </h3>
                <p className="font-body-md text-body-md text-[#475569] leading-relaxed">
                  {t("how.step1.desc", lang)}
                </p>
              </div>
              {/* Step 2 */}
              <div className="bg-surface-container-lowest rounded-[20px] p-8 shadow-sm flex flex-col items-start">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-primary-container flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-[26px]">
                    fact_check
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-label-sm font-label-sm mb-3">
                  {t("how.step2.badge", lang)}
                </div>
                <h3 className="font-headline-sm text-headline-sm font-bold text-[#0F172A] mb-2">
                  {t("how.step2.title", lang)}
                </h3>
                <p className="font-body-md text-body-md text-[#475569] leading-relaxed">
                  {t("how.step2.desc", lang)}
                </p>
              </div>
              {/* Step 3 */}
              <div className="bg-surface-container-lowest rounded-[20px] p-8 shadow-sm flex flex-col items-start">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-primary-container flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-[26px]">
                    assignment_turned_in
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-label-sm font-label-sm mb-3">
                  {t("how.step3.badge", lang)}
                </div>
                <h3 className="font-headline-sm text-headline-sm font-bold text-[#0F172A] mb-2">
                  {t("how.step3.title", lang)}
                </h3>
                <p className="font-body-md text-body-md text-[#475569] leading-relaxed">
                  {t("how.step3.desc", lang)}
                </p>
              </div>
            </div>
          </section>
          {/* DEMO EXAMPLES SECTION */}
          <section id="examples" className="w-full max-w-[1200px] mx-auto px-margin pb-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-[#E6E8F0]">
              <div>
                <h2 className="font-headline-lg text-headline-lg font-bold text-[#0F172A]">
                  {t("examples.title", lang)}
                </h2>
                <p className="font-body-md text-body-md text-[#475569] mt-1">
                  {t("examples.subtitle", lang)}
                </p>
              </div>
              <span className="text-xs text-slate-400 mt-2 sm:mt-0 font-medium">
                {t("examples.badge", lang)}
              </span>
            </div>
            {/* 6 Interactive Demo Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Card 1: Family Impersonation */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        chat
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFFBEB] text-[#D97706]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]"></span>
                      Family impersonation
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Hi Mum, New Number
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    Someone claiming to be your child asks for a quick payment
                    from an unknown number.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=hi-mum-new-number"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 2: Fake DHL */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        package_2
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      Phishing
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Fake DHL Customs Link SMS
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A text says your parcel is held and asks for a small fee
                    through a suspicious link.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=fake-dhl-customs-link-sms"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 3: Internship Fee */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        work
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      Job scam
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Remote Internship Equipment Fee
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A recruiter offers a role, then asks for a &apos;refundable&apos;
                    equipment deposit.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=remote-internship-equipment-fee"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 4: UPI Collect */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        account_balance_wallet
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      Payment fraud
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    UPI Collect Request Trap
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A &apos;buyer&apos; sends a request that takes money out of your
                    account instead of paying you.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=upi-collect-request-trap"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 5: PayPal Upgrade */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        receipt_long
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFFBEB] text-[#D97706]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]"></span>
                      Advance fee
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    PayPal Business Upgrade Scam
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A fake notice says you must send a fee to release a payment.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=paypal-business-upgrade-scam"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 6: Telegram Crypto */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        trending_up
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      Investment scam
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Telegram Guaranteed Crypto Return
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A channel promises fixed daily returns on a small deposit.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=telegram-guaranteed-crypto-return"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 7: Video Call / Digital Arrest Scam */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        videocam
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      Digital arrest
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Fake Police / Digital Arrest Video Call
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    Fake CBI or police officers keep you on a WhatsApp video call and demand money to clear a parcel threat.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=video-call-scam"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
              {/* Card 8: Scan to Receive Refund QR */}
              <div className="group bg-surface-container-lowest rounded-[20px] p-6 shadow-sm hover:shadow-xl transition-all duration-200 -translate-y-0 hover:-translate-y-1 focus-within:ring-2 focus-within:ring-[#4F46E5] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
                      <span className="material-symbols-outlined text-[24px]">
                        qr_code_scanner
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm font-label-sm bg-[#FFF1F2] text-[#E11D48]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]"></span>
                      QR payment trap
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#0F172A] mb-2">
                    Scan to Receive Refund QR
                    Scan to Receive Your Refund
                  </h3>
                  <p className="font-body-sm text-body-sm text-[#475569] leading-relaxed">
                    A seller sends a UPI QR code claiming you will receive a refund, but scanning it debits money from your account.
                  </p>
                </div>
                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <a
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#4F46E5] group-hover:text-[#4338CA] transition-colors focus:outline-none"
                    href="/results?example=refund-qr-scam"
                  >
                    <span>Try it</span>
                    <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-0.5">
                      arrow_forward
                    </span>
                  </a>
                </div>
              </div>
            </div>
            {/* Legitimate Baseline Anchor Link */}
            <div className="mt-12 text-center">
              <a
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white shadow-sm hover:shadow text-sm font-semibold text-[#0F172A] transition-all hover:bg-slate-50"
                href="/results?example=genuine-bank-alert"
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#ECFDF5] text-[#059669]">
                  <span className="material-symbols-outlined text-[14px]">
                    shield
                  </span>
                </span>
                <span>{t("examples.safe_cta", lang)}</span>
                <span className="material-symbols-outlined text-[16px] text-slate-400">
                  arrow_forward
                </span>
              </a>
            </div>
          </section>
        </div>
        <style>{`
          @keyframes scan {
            0% { top: 4%; opacity: 0.8; }
            50% { top: 92%; opacity: 1; }
            100% { top: 4%; opacity: 0.8; }
          }
        `}</style>
      </main>
      <footer className="w-full bg-surface-container-lowest border-t border-outline-variant/30 py-space-md">
        <div className="w-full max-w-[1440px] mx-auto px-margin flex flex-col sm:flex-row items-center gap-space-xs font-body-sm text-body-sm text-secondary justify-center">
          <div className="text-center">
            {t("footer.disclaimer", lang)}
          </div>
        </div>
      </footer>
    </div>
  );
}
