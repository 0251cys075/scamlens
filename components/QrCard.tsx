"use client";

import { t, type LangCode } from "@/lib/i18n";
import type { ParsedQr, ParsedQrKind } from "@/lib/paymentParsers";

interface QrCardProps {
  qr: {
    items: ParsedQr[];
    intent?: "pay" | "receive" | "unsure";
  };
  onIntentChange: (intent: "pay" | "receive" | "unsure") => void;
  lang?: LangCode;
}

const KIND_META: Record<ParsedQrKind, { label: string; badgeClass: string }> = {
  upi: {
    label: "UPI payment request",
    badgeClass: "bg-indigo-50 text-[#4F46E5] border-indigo-200",
  },
  upi_mandate: {
    label: "UPI mandate",
    badgeClass: "bg-[#FFF1F2] text-[#E11D48] border-rose-200",
  },
  emv_merchant: {
    label: "Merchant QR",
    badgeClass: "bg-indigo-50 text-[#4F46E5] border-indigo-200",
  },
  url: {
    label: "Link",
    badgeClass: "bg-[#FFFBEB] text-[#D97706] border-amber-200",
  },
  crypto: {
    label: "Crypto",
    badgeClass: "bg-[#FFF1F2] text-[#E11D48] border-rose-200",
  },
  other: {
    label: "Other",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

const INTENT_OPTIONS: Array<{
  value: "pay" | "receive" | "unsure";
  labelKey: string;
}> = [
  { value: "pay", labelKey: "qr.intent.pay" },
  { value: "receive", labelKey: "qr.intent.receive" },
  { value: "unsure", labelKey: "qr.intent.unsure" },
];

function getDisplayFields(item: ParsedQr): Array<{ label: string; value: string }> {
  const f = item.fields;
  const rows: Array<{ label: string; value: string }> = [];

  if (item.kind === "upi" || item.kind === "upi_mandate") {
    if (f.pa) rows.push({ label: "Pays to", value: f.pa });
    if (f.pn) rows.push({ label: "Name", value: f.pn });
    if (f.am) {
      rows.push({ label: "Amount", value: f.cu ? `${f.cu} ${f.am}` : f.am });
    }
  } else if (item.kind === "emv_merchant") {
    if (f.merchant_name) rows.push({ label: "Name", value: f.merchant_name });
    if (f.amount) rows.push({ label: "Amount", value: f.amount });
    if (f.country) rows.push({ label: "Country", value: f.country });
  } else if (item.kind === "url") {
    if (f.url) rows.push({ label: "Pays to", value: f.url });
  } else if (item.kind === "crypto") {
    if (f.address) rows.push({ label: "Pays to", value: f.address });
    if (f.coin) rows.push({ label: "Name", value: f.coin.toUpperCase() });
    if (f.amount) rows.push({ label: "Amount", value: f.amount });
  } else if (f.text) {
    rows.push({ label: "Content", value: f.text });
  }

  return rows;
}

function getPlainSentence(item: ParsedQr): string {
  const payee =
    item.fields.pa ||
    item.fields.merchant_name ||
    item.fields.address ||
    item.fields.host ||
    "an external recipient";

  if (item.kind === "upi") {
    return `This QR code SENDS money to ${payee}. A payment QR can never receive money.`;
  }
  if (item.kind === "upi_mandate") {
    return `This QR code sets up a recurring debit to ${payee}. A mandate QR can never receive money.`;
  }
  if (item.kind === "emv_merchant") {
    return `This Merchant QR code SENDS money to ${payee}. A payment QR can never receive money.`;
  }
  if (item.kind === "crypto") {
    return `This QR code sends ${(item.fields.coin || "crypto").toUpperCase()} to ${payee}. Crypto payments cannot be reversed.`;
  }
  if (item.kind === "url") {
    return `This QR code opens ${item.fields.url || payee}. Verify the destination before entering any details.`;
  }
  return `This QR code contains text or a device action (${item.raw.slice(0, 80)}).`;
}

export default function QrCard({ qr, onIntentChange, lang = "en" }: QrCardProps) {
  if (!qr || !qr.items || qr.items.length === 0) return null;

  const activeIntent = qr.intent ?? "unsure";

  return (
    <div className="max-w-[360px] mx-auto pt-3">
      <div className="bg-surface-container-lowest rounded-[20px] p-5 shadow-sm border border-slate-200/80 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#4F46E5]">
              qr_code_2
            </span>
            <h3 className="font-headline-sm text-[17px] font-semibold text-on-surface">
              {t("qr.title", lang)}
            </h3>
          </div>
          <span className="font-label-sm text-label-sm text-on-surface-variant font-semibold">
            {qr.items.length}{" "}
            {qr.items.length === 1 ? t("qr.code_one", lang) : t("qr.code_many", lang)}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {qr.items.map((item, idx) => {
            const chip = KIND_META[item.kind] ?? KIND_META.other;
            const rows = getDisplayFields(item);

            return (
              <div
                key={`${item.raw.slice(0, 24)}-${idx}`}
                className="py-3 first:pt-0 last:pb-0 space-y-2.5"
              >
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${chip.badgeClass}`}
                >
                  {chip.label}
                </span>

                <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">
                  {getPlainSentence(item)}
                </p>

                {rows.length > 0 && (
                  <dl className="space-y-1.5 text-xs bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                    {rows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-start justify-between gap-3"
                      >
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

                {item.warnings.length > 0 && (
                  <div className="space-y-1.5">
                    {item.warnings.map((warning, wIdx) => (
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

        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="text-xs font-semibold text-on-surface">
            {t("qr.question", lang)}
          </div>
          <div className="flex flex-col gap-1.5">
            {INTENT_OPTIONS.map((option) => {
              const selected = activeIntent === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onIntentChange(option.value)}
                  className={
                    selected
                      ? "w-full text-left px-3 py-2 rounded-xl border border-[#4F46E5] bg-[#4F46E5] text-white text-xs font-semibold transition-colors"
                      : "w-full text-left px-3 py-2 rounded-xl border border-slate-200 bg-white text-[#0F172A] hover:border-indigo-300 text-xs font-medium transition-colors"
                  }
                >
                  {t(option.labelKey, lang)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
