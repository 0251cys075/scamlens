/**
 * lib/qr.ts
 * Browser-only QR code decoder.
 * Uses native BarcodeDetector when available, else jsQR.
 * Scans full image, a downscaled copy (max 1000px), and a 2x2 grid of crops with overlap.
 * Returns up to 5 unique strings, each trimmed and capped at 2048 characters.
 * Never throws: returns [] on failure.
 */

import jsQR from "jsqr";

const MAX_QR_RESULTS = 5;
const MAX_QR_LENGTH = 2048;
const DOWNSCALE_MAX_DIM = 1000;

function normalizePayload(raw: string): string | null {
  const trimmed = raw.trim().slice(0, MAX_QR_LENGTH);
  return trimmed.length > 0 ? trimmed : null;
}

function addUniquePayload(list: string[], raw: string | null): void {
  if (!raw || list.length >= MAX_QR_RESULTS) return;
  const normalized = normalizePayload(raw);
  if (normalized && !list.includes(normalized)) {
    list.push(normalized);
  }
}

async function blobToCanvas(
  blob: Blob,
  maxDim?: number,
): Promise<HTMLCanvasElement | null> {
  try {
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(blob);
      try {
        const longest = Math.max(bitmap.width, bitmap.height);
        const scale = maxDim && longest > maxDim ? maxDim / longest : 1;
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(bitmap, 0, 0, w, h);
        return canvas;
      } finally {
        bitmap.close();
      }
    }

    return await new Promise<HTMLCanvasElement | null>((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const longest = Math.max(img.naturalWidth, img.naturalHeight);
        const scale = maxDim && longest > maxDim ? maxDim / longest : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

function scanCanvasWithJsQr(canvas: HTMLCanvasElement): string | null {
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const result = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "attemptBoth",
    });
    return result?.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Decode QR codes from a single File or Blob.
 * Never throws; returns [] on failure.
 */
export async function decodeQrFromImage(input: File | Blob): Promise<string[]> {
  const found: string[] = [];
  if (typeof window === "undefined" || typeof document === "undefined") {
    return found;
  }

  try {
    // 1. Native BarcodeDetector API when available
    if ("BarcodeDetector" in window) {
      try {
        // @ts-expect-error — BarcodeDetector is not in all TypeScript DOM libs
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        if (typeof createImageBitmap === "function") {
          const bitmap = await createImageBitmap(input);
          try {
            const barcodes = await detector.detect(bitmap);
            for (const barcode of barcodes) {
              if (typeof barcode?.rawValue === "string") {
                addUniquePayload(found, barcode.rawValue);
              }
            }
          } finally {
            bitmap.close();
          }
        }
        if (found.length > 0) return found.slice(0, MAX_QR_RESULTS);
      } catch {
        // Fall through to jsQR
      }
    }

    // 2. Full image scan via jsQR
    const fullCanvas = await blobToCanvas(input);
    if (!fullCanvas) return found;
    addUniquePayload(found, scanCanvasWithJsQr(fullCanvas));

    // 3. Downscaled copy (max 1000px) if larger
    if (
      found.length < MAX_QR_RESULTS &&
      Math.max(fullCanvas.width, fullCanvas.height) > DOWNSCALE_MAX_DIM
    ) {
      const downscaledCanvas = await blobToCanvas(input, DOWNSCALE_MAX_DIM);
      if (downscaledCanvas) {
        addUniquePayload(found, scanCanvasWithJsQr(downscaledCanvas));
      }
    }

    // 4. 2x2 grid of crops with 10% overlap
    if (found.length < MAX_QR_RESULTS) {
      const W = fullCanvas.width;
      const H = fullCanvas.height;
      const overlapX = Math.round(W * 0.1);
      const overlapY = Math.round(H * 0.1);
      const midX = Math.floor(W / 2);
      const midY = Math.floor(H / 2);

      const crops: Array<[number, number, number, number]> = [
        [0, 0, Math.min(W, midX + overlapX), Math.min(H, midY + overlapY)],
        [
          Math.max(0, midX - overlapX),
          0,
          W - Math.max(0, midX - overlapX),
          Math.min(H, midY + overlapY),
        ],
        [
          0,
          Math.max(0, midY - overlapY),
          Math.min(W, midX + overlapX),
          H - Math.max(0, midY - overlapY),
        ],
        [
          Math.max(0, midX - overlapX),
          Math.max(0, midY - overlapY),
          W - Math.max(0, midX - overlapX),
          H - Math.max(0, midY - overlapY),
        ],
      ];

      for (const [sx, sy, sw, sh] of crops) {
        if (found.length >= MAX_QR_RESULTS) break;
        if (sw < 16 || sh < 16) continue;
        const cropCanvas = document.createElement("canvas");
        cropCanvas.width = sw;
        cropCanvas.height = sh;
        const ctx = cropCanvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        addUniquePayload(found, scanCanvasWithJsQr(cropCanvas));
      }
    }
  } catch {
    return [];
  }

  return found.slice(0, MAX_QR_RESULTS);
}

/**
 * Decode QR codes from multiple Files, returning up to 5 unique strings.
 */
export async function decodeQrFromFiles(files: File[]): Promise<string[]> {
  const allPayloads: string[] = [];
  for (const file of files) {
    if (allPayloads.length >= MAX_QR_RESULTS) break;
    const payloads = await decodeQrFromImage(file);
    for (const p of payloads) {
      addUniquePayload(allPayloads, p);
      if (allPayloads.length >= MAX_QR_RESULTS) break;
    }
  }
  return allPayloads.slice(0, MAX_QR_RESULTS);
}
