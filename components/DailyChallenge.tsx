"use client";

import { briefText, dailyTag, drawDaily, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function DailyChallenge({
  today,
  existing,
  lang,
  onOpen,
}: {
  today: string;
  existing: Brief | undefined;
  lang: Lang;
  onOpen: () => void;
}) {
  const t = ui[lang];
  // Preview only: the real ticket gets its number when it is opened.
  const preview = existing ?? drawDaily(today, false);
  const text = briefText(preview, lang);
  const date = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${today}T00:00:00Z`));

  return (
    <section
      aria-label={t.dailyTitle}
      className="no-print mt-6 flex flex-col gap-3 rounded-2xl border border-natuna/40 bg-natuna-soft/40 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5"
    >
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <span className="font-semibold text-natuna-deep">{t.dailyTitle}</span>
          <span aria-hidden="true">·</span>
          <span>{date}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-fg">{dailyTag(today)}</span>
          {existing?.done && (
            <span className="rounded-full bg-ok-bg px-2 py-0.5 text-xs font-semibold text-ok-fg">
              {t.isDone}
            </span>
          )}
        </p>
        <p className="mt-1 truncate text-base font-semibold">{text.task}</p>
        <p className="mt-0.5 text-sm text-muted">{t.dailyIntro}</p>
      </div>
      <button
        onClick={onOpen}
        className={`btn flex-none ${existing ? "btn-outline" : "btn-primary"}`}
      >
        {existing ? t.dailyAgain : t.dailyOpen}
      </button>
    </section>
  );
}
