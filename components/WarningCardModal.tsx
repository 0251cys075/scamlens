"use client";

import { useEffect, useState } from "react";
import type { AnalysisResult, ScamKind } from "@/lib/types";

interface WarningCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: AnalysisResult;
  headline: string;
}

const SCAM_KIND_TITLES: Record<ScamKind, string> = {
  phishing: "Phishing / Fake Link",
  fake_job: "Fake Job Scam",
  payment_fraud: "Payment / UPI Fraud",
  impersonation: "Impersonation Scam",
  video_call_scam: "Video Call / Digital Arrest",
  delivery_scam: "Fake Delivery Scam",
  investment: "Investment Scam",
  other: "Suspicious Message",
};

/**
 * Strips any accidental emails, phone numbers, UPI handles, or account numbers
 * so shared family warning cards never leak personal identifiers.
 */
function sanitizeWarningLine(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+/gi, "[redacted handle]")
    .replace(/\+?\d[\d\s-]{6,}\d/g, "[redacted number]")
    .trim();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (last.length > 3 && ctx.measureText(`${last}...`).width <= maxWidth) {
      // Keep clean
    }
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getSanitizedBullets(result: AnalysisResult): string[] {
  const fromTactics = result.tactics
    .slice(0, 3)
    .map((t) => sanitizeWarningLine(t.reason ? `${t.type}: ${t.reason}` : t.type))
    .filter(Boolean);

  if (fromTactics.length > 0) return fromTactics;

  const fromChecks = result.checks
    .filter((c) => c.result !== "pass")
    .slice(0, 3)
    .map((c) => sanitizeWarningLine(`${c.name}: ${c.evidence}`))
    .filter(Boolean);

  if (fromChecks.length > 0) return fromChecks;

  return [
    "Verify unexpected payment requests, links, or urgent threats directly via an official number.",
  ];
}

export default function WarningCardModal({
  isOpen,
  onClose,
  result,
  headline,
}: WarningCardModalProps) {
  const [pngDataUrl, setPngDataUrl] = useState<string>("");
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background gradient (ScamLens dark navy -> indigo)
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, "#0F172A");
    grad.addColorStop(0.55, "#1E1B4B");
    grad.addColorStop(1, "#312E81");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle ambient accent circle
    ctx.fillStyle = "rgba(79, 70, 229, 0.22)";
    ctx.beginPath();
    ctx.arc(880, 180, 260, 0, Math.PI * 2);
    ctx.fill();

    // Header: ScamLens branding
    drawRoundedRect(ctx, 72, 72, 68, 68, 18);
    ctx.fillStyle = "#4F46E5";
    ctx.fill();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(103, 103, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(114, 114);
    ctx.lineTo(126, 126);
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText("ScamLens", 160, 120);

    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = "600 24px sans-serif";
    ctx.fillText("FAMILY SCAM WARNING", 160, 154);

    // Risk score badge
    const isHigh = result.riskScore >= 66;
    const isMed = result.riskScore >= 31 && result.riskScore < 66;
    const badgeBg = isHigh ? "#E11D48" : isMed ? "#D97706" : "#059669";

    drawRoundedRect(ctx, 72, 200, 936, 112, 24);
    ctx.fillStyle = badgeBg;
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(`${result.riskScore} / 100 — ${result.riskLabel}`, 110, 271);

    // Scam Category Pill
    const categoryLabel =
      result.scamType || SCAM_KIND_TITLES[result.scamKind] || "Scam Alert";
    drawRoundedRect(ctx, 72, 344, 460, 52, 26);
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();
    ctx.fillStyle = "#E2DFFF";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(categoryLabel.toUpperCase(), 100, 378);

    // Verdict Headline
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 52px sans-serif";
    const headlineLines = wrapTextLines(
      ctx,
      sanitizeWarningLine(headline),
      936,
      3,
    );
    let yCursor = 468;
    for (const line of headlineLines) {
      ctx.fillText(line, 72, yCursor);
      yCursor += 66;
    }

    // White Card for Top 3 Red Flags
    const cardTop = Math.max(660, yCursor + 20);
    const cardHeight = 440;
    drawRoundedRect(ctx, 72, cardTop, 936, cardHeight, 28);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("Why this looks dangerous:", 112, cardTop + 62);

    const bullets = getSanitizedBullets(result);
    let bulletY = cardTop + 124;
    ctx.font = "500 26px sans-serif";

    bullets.forEach((bullet, idx) => {
      // Bullet circle
      ctx.fillStyle = "#E11D48";
      ctx.beginPath();
      ctx.arc(128, bulletY - 9, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(String(idx + 1), 121, bulletY - 2);

      ctx.fillStyle = "#1E293B";
      ctx.font = "500 26px sans-serif";
      const wrapped = wrapTextLines(ctx, bullet, 790, 2);
      for (const bLine of wrapped) {
        ctx.fillText(bLine, 166, bulletY);
        bulletY += 36;
      }
      bulletY += 22;
    });

    // Bottom Emergency Helpline Bar
    drawRoundedRect(ctx, 72, 1152, 936, 124, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fill();

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("Need immediate help? Never pay to verify or clear a threat.", 108, 1202);

    ctx.fillStyle = "#C3C0FF";
    ctx.font = "600 24px sans-serif";
    ctx.fillText("India: Call 1930  |  UK: Call 159  |  US: ReportFraud.ftc.gov", 108, 1244);

    setPngDataUrl(canvas.toDataURL("image/png"));
    canvas.toBlob((blob) => {
      setPngBlob(blob);
    }, "image/png");
  }, [isOpen, result, headline]);

  if (!isOpen) return null;

  function triggerDownload() {
    if (!pngDataUrl) return;
    const link = document.createElement("a");
    link.href = pngDataUrl;
    link.download = "scamlens-warning.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleShare() {
    const shareText = `ScamLens Warning (${result.riskScore}/100 - ${result.riskLabel}): ${sanitizeWarningLine(headline)} | India: Call 1930 | UK: Call 159 | US: ReportFraud.ftc.gov`;

    if (pngBlob && typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        const pngFile = new File([pngBlob], "scamlens-warning.png", {
          type: "image/png",
        });
        if (!navigator.canShare || navigator.canShare({ files: [pngFile] })) {
          await navigator.share({
            title: "ScamLens Warning",
            text: shareText,
            files: [pngFile],
          });
          return;
        }
      } catch {
        // Fall through to download + WhatsApp share link
      }
    }

    triggerDownload();
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareText)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Warn my family"
      onClick={onClose}
    >
      <div
        className="bg-surface-container-lowest rounded-[20px] max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="font-headline-sm text-[18px] font-bold text-[#0F172A]">
              Shareable Family Warning Card
            </h3>
            <p className="text-xs text-[#475569]">
              Contains zero screenshots, phone numbers, or personal names.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {pngDataUrl ? (
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
            <img
              src={pngDataUrl}
              alt="ScamLens Family Warning Card preview"
              className="w-full h-auto object-contain"
            />
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleShare}
            className="flex-1 h-11 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">share</span>
            <span>Share to WhatsApp / Apps</span>
          </button>
          <button
            type="button"
            onClick={triggerDownload}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
