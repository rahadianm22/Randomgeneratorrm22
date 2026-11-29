"use client";

import { LANGS, ui, type Lang } from "@/lib/i18n";

export default function LangSwitch({
  lang,
  onChange,
}: {
  lang: Lang;
  onChange: (lang: Lang) => void;
}) {
  return (
    <div
      role="group"
      aria-label={ui[lang].langLabel}
      className="no-print inline-flex items-stretch rounded-lg border border-input p-0.5"
    >
      {LANGS.map(({ code, label }) => (
        <button
          key={code}
          onClick={() => onChange(code)}
          aria-pressed={lang === code}
          className={`flex min-h-9 items-center rounded-md px-3 text-sm font-semibold transition-colors ${
            lang === code ? "bg-ink text-white" : "text-muted hover:text-fg"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
