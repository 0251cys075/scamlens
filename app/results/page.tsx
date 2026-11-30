"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ResultsView from "@/components/ResultsView";
import { useResult } from "@/components/ResultProvider";
import { getExampleResult } from "@/lib/mockResult";

function ResultsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { result, previewUrl, previewUrls, isHydrated } = useResult();

  const exampleId = searchParams.get("example");
  const exampleResult = exampleId ? getExampleResult(exampleId) : null;

  const activeResult = exampleResult ?? result;
  const activePreviewUrls = exampleResult
    ? exampleResult.imageUrl
      ? [exampleResult.imageUrl]
      : []
    : previewUrls.length > 0
      ? previewUrls
      : previewUrl
        ? [previewUrl]
        : [];
  const activePreviewUrl = activePreviewUrls[0] ?? null;

  useEffect(() => {
    if (exampleResult) return;
    if (!isHydrated) return;
    if (!result) {
      router.replace("/");
    }
  }, [exampleResult, isHydrated, result, router]);

  if (!activeResult) {
    return null;
  }

  return (
    <ResultsView
      result={activeResult}
      previewUrl={activePreviewUrl}
      previewUrls={activePreviewUrls}
      scanId={exampleId ? `example:${exampleId}` : activeResult.scanId}
    />
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={null}>
      <ResultsPageContent />
    </Suspense>
  );
}
