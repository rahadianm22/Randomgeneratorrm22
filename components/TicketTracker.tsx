"use client";

import { NOTE_LIMIT, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function TicketTracker({
  brief,
  lang,
  onChange,
}: {
  brief: Brief;
  lang: Lang;
  onChange: (patch: Partial<Brief>) => void;
}) {
  const t = ui[lang];
  const done = brief.done === true;
  const pinned = brief.pinned === true;
  return (
    <div className="no-print mt-6 rounded-2xl border border-line bg-paper p-4 sm:p-5">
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
      </div>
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
