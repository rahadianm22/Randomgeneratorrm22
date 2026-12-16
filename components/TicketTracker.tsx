"use client";

import { useEffect, useState, type ReactNode } from "react";
import { encodeBrief, NOTE_LIMIT, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function TicketTracker({
  brief,
  lang,
  onChange,
  timer,
}: {
  brief: Brief;
  lang: Lang;
  onChange: (patch: Partial<Brief>) => void;
  timer: ReactNode;
}) {
  const t = ui[lang];
  const [shared, setShared] = useState<"ok" | "fail" | null>(null);
  useEffect(() => {
    if (!shared) return;
    const id = setTimeout(() => setShared(null), 2000);
    return () => clearTimeout(id);
  }, [shared]);

  async function share() {
    const url = `${location.origin}${location.pathname}?t=${encodeBrief(brief)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShared("ok");
    } catch {
      setShared("fail");
    }
  }

  const done = brief.done === true;
  const pinned = brief.pinned === true;
  return (
    <div
      id="ticket-tracker"
      className="no-print mt-6 scroll-mt-28 rounded-2xl border border-line bg-paper p-4 sm:scroll-mt-[190px] sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => onChange({ done: !done })}
          aria-pressed={done}
          className={`btn btn-sm border ${
            done
              ? "border-transparent bg-ok-bg text-ok-fg"
              : "border-input bg-paper text-fg hover:bg-wash"
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          {done ? t.isDone : t.markDone}
        </button>
        <button
          onClick={() => onChange({ pinned: !pinned })}
          aria-pressed={pinned}
          className={`btn btn-sm border ${
            pinned
              ? "border-transparent bg-pin-bg text-pin-fg"
              : "border-input bg-paper text-fg hover:bg-wash"
          }`}
        >
          <svg viewBox="0 0 24 24" fill={pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
          </svg>
          {pinned ? t.isPinned : t.pin}
        </button>
        <button
          onClick={share}
          title={t.shareHint}
          className="btn btn-sm ml-auto border border-input bg-paper text-fg hover:bg-wash"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
            <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
          </svg>
          <span aria-live="polite">
            {shared === "ok" ? t.linkCopied : shared === "fail" ? t.copyFailed : t.share}
          </span>
        </button>
      </div>
      <div className="mt-4">{timer}</div>
      <label className="mt-4 block">
        <span className="text-sm font-semibold">{t.noteLabel}</span>
        <textarea
          value={brief.note ?? ""}
          onChange={(e) => onChange({ note: e.target.value.slice(0, NOTE_LIMIT) })}
          placeholder={t.notePlaceholder}
          rows={3}
          className="mt-2 block w-full resize-y rounded-lg border border-input bg-paper px-3 py-2.5 text-[15px] leading-relaxed placeholder:text-muted"
        />
      </label>
    </div>
  );
}
