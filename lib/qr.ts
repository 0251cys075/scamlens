/**
 * lib/qr.ts
 * Browser-only QR code decoder.
 * Uses native BarcodeDetector (Chrome 83+) with jsQR as a universal fallback.
 * Scans each image in full + a 2×2 grid of crops to catch small corner codes.
 * Returns up to 5 unique decoded payload strings across all uploaded files.
 */

import jsQR from "jsqr";

/** Draw a File / Blob onto a canvas and return its ImageData. */
async function fileToImageData(
  blob: Blob,
  width?: number,
  height?: number
): Promise<{ data: ImageData; canvas: HTMLCanvasElement } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = width ?? img.naturalWidth;
      const h = height ?? img.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve({ data: ctx.getImageData(0, 0, w, h), canvas });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** Scan a single ImageData with jsQR. Returns the payload string or null. */
function scanWithJsQr(imageData: ImageData): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: "dontInvert",
  });
  return result?.data ?? null;
}

/** Attempt to decode QR codes from one Blob using all available strategies. */
async function decodeFromBlob(blob: Blob): Promise<string[]> {
  const found: string[] = [];

  // 1. BarcodeDetector API (Chrome 83+, Safari 17+ macOS only)
  if (typeof window !== "undefined" && "BarcodeDetector" in window) {
    try {
      // @ts-ignore — BarcodeDetector is not in TypeScript lib yet
      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      const imgUrl = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = rej;
        img.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);
      // @ts-ignore
      const barcodes = await detector.detect(img);
      for (const barcode of barcodes) {
        if (barcode.rawValue && !found.includes(barcode.rawValue)) {
          found.push(barcode.rawValue);
        }
      }
      if (found.length > 0) return found; // native detector succeeded
    } catch {
      // Fall through to jsQR
    }
  }

  // 2. jsQR full image
  const full = await fileToImageData(blob);
  if (!full) return found;

  const { canvas: fullCanvas } = full;
  const W = fullCanvas.width;
  const H = fullCanvas.height;

  const fullPayload = scanWithJsQr(full.data);
  if (fullPayload && !found.includes(fullPayload)) found.push(fullPayload);

  // 3. jsQR on a 2×2 grid of crops (catches small QR codes in corners)
  const halfW = Math.floor(W / 2);
  const halfH = Math.floor(H / 2);
  const crops: Array<[sx: number, sy: number, sw: number, sh: number]> = [
    [0, 0, halfW, halfH], // top-left
    [halfW, 0, W - halfW, halfH], // top-right
    [0, halfH, halfW, H - halfH], // bottom-left
    [halfW, halfH, W - halfW, H - halfH], // bottom-right
  ];

  for (const [sx, sy, sw, sh] of crops) {
    if (sw < 10 || sh < 10) continue;
    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const ctx = cropCanvas.getContext("2d");
    if (!ctx) continue;
    ctx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    const cropData = ctx.getImageData(0, 0, sw, sh);
    const payload = scanWithJsQr(cropData);
    if (payload && !found.includes(payload)) found.push(payload);
  }

  return found;
}

/**
 * Decode QR codes from an array of File objects.
 * Returns up to 5 unique payload strings across all files.
 */
export async function decodeQrFromFiles(files: File[]): Promise<string[]> {
  const allPayloads: string[] = [];

  for (const file of files) {
    if (allPayloads.length >= 5) break;
    try {
      const payloads = await decodeFromBlob(file);
      for (const p of payloads) {
        if (!allPayloads.includes(p)) {
          allPayloads.push(p);
          if (allPayloads.length >= 5) break;
        }
      }
    } catch {
      // Skip files that can't be decoded
    }
  }

  return allPayloads;
}
