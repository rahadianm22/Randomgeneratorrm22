"use client";

import { useRef, useState } from "react";
import { GENTLE_PLATFORMS, pools } from "@/lib/pools";
import { poolsId } from "@/lib/pools.id";
import { computeStats, type Progress } from "@/lib/progress";
import { ui, type Lang } from "@/lib/i18n";

export default function ProgressPanel({
  progress,
  lang,
  onExport,
  onImport,
}: {
  progress: Progress;
  lang: Lang;
  onExport: () => void;
  // Resolves to the number of tickets added, or null when the file is unusable.
  onImport: (raw: unknown) => number | null;
}) {
  const t = ui[lang];
  const names = (lang === "id" ? poolsId : pools).platforms;
  const s = computeStats(progress);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const max = Math.max(1, ...s.byPlatform);
  // Smartwatch and Smart TV only show once they have been practised.
  const shown = names
    .map((name, i) => ({ name, i, n: s.byPlatform[i] }))
    .filter((p) => p.i < GENTLE_PLATFORMS || p.n > 0);
  const least = [...shown]
    .filter((p) => p.i < GENTLE_PLATFORMS)
    .sort((a, b) => a.n - b.n)[0];

  async function readFile(file: File) {
    try {
      const added = onImport(JSON.parse(await file.text()));
      setMessage(
        added === null
          ? { ok: false, text: t.importFailed }
          : { ok: true, text: t.importDone(added) },
      );
    } catch {
      setMessage({ ok: false, text: t.importFailed });
    }
  }

  const tiles: [string, string][] = [
    [t.statWeek, String(s.week)],
    [t.statStreak, String(s.streak)],
    [t.statTotal, String(s.total)],
    [t.statTime, t.hours(Math.floor(s.minutes / 60), s.minutes % 60)],
  ];

  return (
    <section
      aria-labelledby="progress-title"
      className="mb-8 rounded-2xl border border-line bg-paper p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="progress-title" className="text-xl font-bold">
          {t.stats}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onExport}
            title={t.exportHint}
            className="btn btn-outline btn-sm"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
              <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
            </svg>
            {t.exportBtn}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title={t.importHint}
            className="btn btn-outline btn-sm"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
              <path d="M12 15V3m0 0L8 7m4-4 4 4M5 21h14" />
            </svg>
            {t.importBtn}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-2 text-sm font-medium ${message.ok ? "text-ok-fg" : "text-ember"}`}
        >
          {message.text}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-wash px-4 py-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-0.5 text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {s.total === 0 ? (
        <p className="mt-4 text-sm text-muted">{t.statEmpty}</p>
      ) : (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">{t.statByPlatform}</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {shown.map((p) => (
              <li key={p.i} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm">
                <span className="truncate">{p.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-wash">
                  <span
                    className="block h-full rounded-full bg-ink"
                    style={{ width: `${(p.n / max) * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">{p.n}</span>
              </li>
            ))}
          </ul>
          {least && <p className="mt-3 text-sm text-muted">{t.statLeast(least.name)}</p>}
        </div>
      )}
    </section>
  );
}
