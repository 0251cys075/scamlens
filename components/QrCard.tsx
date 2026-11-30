"use client";

import type { ParsedQr, ParsedQrKind } from "@/lib/paymentParsers";

interface QrCardProps {
  qrResults: Array<{ raw: string; parsed: ParsedQr }>;
}

const KIND_LABELS: Record<ParsedQrKind, { label: string; badgeClass: string }> = {
  upi_pay: {
    label: "UPI Pay",
    badgeClass: "bg-indigo-50 text-[#4F46E5] border-indigo-200",
  },
  upi_mandate: {
    label: "UPI Mandate",
    badgeClass: "bg-[#FFF1F2] text-[#E11D48] border-rose-200",
  },
  emvco: {
    label: "EMVCo Payment",
    badgeClass: "bg-indigo-50 text-[#4F46E5] border-indigo-200",
  },
  url: {
    label: "QR Link",
    badgeClass: "bg-[#FFFBEB] text-[#D97706] border-amber-200",
  },
  crypto: {
    label: "Crypto Wallet",
    badgeClass: "bg-[#FFF1F2] text-[#E11D48] border-rose-200",
  },
  unknown: {
    label: "QR Data",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function getDisplayFields(parsed: ParsedQr): Array<{ label: string; value: string }> {
  const f = parsed.fields;
  const rows: Array<{ label: string; value: string }> = [];

  if (parsed.kind === "upi_pay" || parsed.kind === "upi_mandate") {
    if (f.pn || f.pa) {
      rows.push({
        label: "Payee",
        value: f.pn && f.pa ? `${f.pn} (${f.pa})` : f.pn || f.pa,
      });
    }
    if (f.am) {
      rows.push({
        label: "Amount",
        value: f.cu ? `${f.cu} ${f.am}` : f.am,
      });
    }
    if (f.tn) {
      rows.push({ label: "Note", value: f.tn });
    }
  } else if (parsed.kind === "emvco") {
    if (f.merchant_name) rows.push({ label: "Payee", value: f.merchant_name });
    if (f.amount) rows.push({ label: "Amount", value: f.amount });
    if (f.merchant_city) rows.push({ label: "Location", value: f.merchant_city });
  } else if (parsed.kind === "url") {
    if (f.url) rows.push({ label: "Destination", value: f.url });
  } else if (parsed.kind === "crypto") {
    if (f.coin) rows.push({ label: "Asset", value: f.coin.toUpperCase() });
    if (f.address) rows.push({ label: "Address", value: f.address });
    if (f.amount) rows.push({ label: "Amount", value: f.amount });
  } else if (f.raw) {
    rows.push({ label: "Payload", value: f.raw });
  }

  return rows;
}

export default function QrCard({ qrResults }: QrCardProps) {
  if (!qrResults || qrResults.length === 0) return null;

  return (
    <div className="max-w-[360px] mx-auto pt-4">
      <div className="rounded-2xl bg-surface-container-lowest border border-slate-200/80 p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#4F46E5]">
              qr_code_2
            </span>
            <h3 className="font-headline-sm text-[16px] font-semibold text-on-surface">
              What&apos;s inside the QR code
            </h3>
          </div>
          <span className="font-label-sm text-label-sm text-on-surface-variant font-semibold">
            {qrResults.length} {qrResults.length === 1 ? "code" : "codes"}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {qrResults.map((item, idx) => {
            const chip = KIND_LABELS[item.parsed.kind] ?? KIND_LABELS.unknown;
            const rows = getDisplayFields(item.parsed);

            return (
              <div key={`${item.raw.slice(0, 24)}-${idx}`} className="pt-3 pb-2 first:pt-3 last:pb-0 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${chip.badgeClass}`}
                  >
                    {chip.label}
                  </span>
                </div>

                {rows.length > 0 && (
                  <dl className="space-y-1.5 text-xs">
                    {rows.map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-3">
                        <dt className="text-on-surface-variant font-medium shrink-0">
                          {row.label}
                        </dt>
                        <dd className="text-on-surface font-semibold text-right break-all">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                {item.parsed.warnings.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {item.parsed.warnings.map((warning, wIdx) => (
                      <div
                        key={wIdx}
                        className="inline-flex items-start gap-1.5 w-full px-2.5 py-1.5 rounded-lg bg-[#FFF1F2] border border-rose-200 text-[#E11D48] text-[11px] font-medium leading-snug"
                      >
                        <span className="material-symbols-outlined text-[14px] shrink-0 mt-0.5">
                          warning
                        </span>
                        <span>{warning}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
