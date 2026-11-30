"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AnalysisResult } from "@/lib/types";

const STORAGE_KEY = "scamlens:live-result";

type StoredPayload = {
  result: AnalysisResult;
  previewUrl?: string | null;
  previewUrls?: string[];
};

export type ResultContextValue = {
  result: AnalysisResult | null;
  previewUrl: string | null;
  previewUrls: string[];
  isHydrated: boolean;
  setResult: (
    result: AnalysisResult,
    nextPreview?: string | string[] | null,
  ) => void;
  clear: () => void;
};

const ResultContext = createContext<ResultContextValue | null>(null);

function normalizePreviewUrls(
  input?: string | string[] | null,
): string[] {
  if (Array.isArray(input)) {
    return input.filter((u): u is string => typeof u === "string" && u.length > 0);
  }
  if (typeof input === "string" && input.length > 0) {
    return [input];
  }
  return [];
}

export function ResultProvider({ children }: { children: ReactNode }) {
  const [result, setResultState] = useState<AnalysisResult | null>(null);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredPayload>;
        if (parsed && parsed.result) {
          setResultState(parsed.result);
          const restored = normalizePreviewUrls(
            parsed.previewUrls && parsed.previewUrls.length > 0
              ? parsed.previewUrls
              : parsed.previewUrl,
          );
          setPreviewUrls(restored);
        }
      }
    } catch {
      // Ignore sessionStorage read/parse errors.
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const setResult = useCallback(
    (
      nextResult: AnalysisResult,
      nextPreview: string | string[] | null = null,
    ) => {
      const normalized = normalizePreviewUrls(nextPreview);
      setResultState(nextResult);
      setPreviewUrls(normalized);
      try {
        const payload: StoredPayload = {
          result: nextResult,
          previewUrls: normalized,
          previewUrl: normalized[0] ?? null,
        };
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore sessionStorage quota/security errors.
      }
    },
    [],
  );

  const clear = useCallback(() => {
    setResultState(null);
    setPreviewUrls([]);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore sessionStorage errors.
    }
  }, []);

  const previewUrl = previewUrls[0] ?? null;

  return (
    <ResultContext.Provider
      value={{ result, previewUrl, previewUrls, isHydrated, setResult, clear }}
    >
      {children}
    </ResultContext.Provider>
  );
}

export function useResult(): ResultContextValue {
  const ctx = useContext(ResultContext);
  if (!ctx) {
    throw new Error("useResult must be used within a ResultProvider");
  }
  return ctx;
}
