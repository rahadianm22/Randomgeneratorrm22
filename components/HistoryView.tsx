"use client";

import { useState } from "react";
import { briefText, buildDesignMd, dailyTag, keyOf, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function HistoryView({
  briefs,
  lang,
  onSelect,
  onClear,
  onDelete,
  onUpdate,
  onDrawFirst,
}: {
  briefs: Brief[];
  lang: Lang;
  onSelect: (brief: Brief) => void;
  onClear: () => void;
  onDelete: (briefs: Brief[]) => void;
  onUpdate: (brief: Brief, patch: Partial<Brief>) => void;
  onDrawFirst: () => void;
}) {
  const t = ui[lang];
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyPrompt(b: Brief) {
    try {
      await navigator.clipboard.writeText(buildDesignMd(b, lang));
      setCopiedKey(keyOf(b));
      setTimeout(() => setCopiedKey((k) => (k === keyOf(b) ? null : k)), 1600);
    } catch {
      setCopiedKey(null);
    }
  }
  // Pinned tickets first; the sort is stable so the rest keep newest-first.
  const byPin = (list: Brief[]) =>
    [...list].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  // Ignore picks of tickets that no longer exist.
  const chosen = briefs.filter((b) => picked.has(keyOf(b)));
  const allChosen = briefs.length > 0 && chosen.length === briefs.length;

  function toggle(b: Brief) {
    setPicked((prev) => {
      const next = new Set(prev);
      const k = keyOf(b);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  function deleteChosen() {
    onDelete(chosen);
    setPicked(new Set());
  }

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{t.todays}</h2>
          {briefs.length > 0 && (
            <p className="mt-0.5 text-sm text-muted">
              {t.pulledSoFar(briefs.length)}
            </p>
          )}
        </div>
        {briefs.length > 0 && (
          <button
            onClick={onClear}
            title={briefs.some((b) => b.pinned) ? t.clearKeepsPinned : undefined}
            className="text-sm text-muted underline underline-offset-4 hover:text-fg"
          >
            {t.clearAll}
          </button>
        )}
      </div>

      {briefs.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-paper px-4 py-2.5">
          <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={allChosen}
              ref={(el) => {
                if (el) el.indeterminate = chosen.length > 0 && !allChosen;
              }}
              onChange={() =>
                setPicked(allChosen ? new Set() : new Set(briefs.map(keyOf)))
              }
              className="h-[18px] w-[18px] cursor-pointer accent-natuna"
            />
            {chosen.length > 0 ? t.selectedCount(chosen.length) : t.selectAll}
          </label>
          {chosen.length > 0 && (
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => setPicked(new Set())}
                className="btn btn-outline btn-sm"
              >
                {t.unselect}
              </button>
              <button
                onClick={deleteChosen}
                className="btn btn-sm border border-ember bg-ember/10 text-ember hover:bg-ember/20"
              >
                {t.deleteSelected}
              </button>
            </div>
          )}
        </div>
      )}

      {briefs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-14 text-center text-muted">
          <p className="mb-5">{t.emptyHistory}</p>
          <button
            onClick={onDrawFirst}
            className="btn btn-primary"
          >
            {t.pullFirst}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {(
            [
              [false, t.normalMode, byPin(briefs.filter((b) => !b.crazy))],
              [true, t.crazy, byPin(briefs.filter((b) => b.crazy))],
            ] as const
          ).map(([crazy, label, group]) =>
            group.length === 0 ? null : (
              <div key={label}>
                <h3
                  className={`mb-3 flex items-center gap-2 text-base font-bold ${
                    crazy ? "text-ember" : ""
                  }`}
                >
                  {crazy && (
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="h-4 w-4 flex-none"
                      aria-hidden="true"
                    >
                      <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
                    </svg>
                  )}
                  {label}
                  <span
                    className={`rounded-full px-2 text-xs font-semibold ${
                      crazy ? "bg-ember/15 text-ember" : "bg-paper text-muted"
                    }`}
                  >
                    {group.length}
                  </span>
                </h3>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {group.map((brief) => {
                    const text = briefText(brief, lang);
                    return (
                      <div
                        key={keyOf(brief)}
                        className={`flex items-stretch rounded-xl border bg-paper transition-colors ${
                          picked.has(keyOf(brief))
                            ? "border-natuna ring-1 ring-natuna"
                            : crazy
                              ? "border-ember/40 border-l-4 border-l-ember hover:border-ember"
                              : "border-line hover:border-input"
                        }`}
                      >
                        <label className="flex w-11 flex-none cursor-pointer items-start justify-center pt-[18px]">
                          <input
                            type="checkbox"
                            checked={picked.has(keyOf(brief))}
                            onChange={() => toggle(brief)}
                            aria-label={t.pickTicket(brief.id)}
                            className="h-[18px] w-[18px] cursor-pointer accent-natuna"
                          />
                        </label>
                        <button
                          onClick={() => onSelect(brief)}
                          className="flex min-w-0 flex-1 gap-3.5 py-4 pr-2 text-left"
                        >
                          <span
                            className={`h-fit flex-none rounded px-2 py-0.5 text-sm font-semibold ${
                              crazy ? "bg-ember text-paper" : "bg-wash text-muted"
                            }`}
                          >
                            {brief.id}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-base font-medium">
                              {text.task}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                              <span>
                                <b className="font-medium text-fg">{text.industry}</b>,{" "}
                                {text.platform}
                              </span>
                              {!crazy && brief.level !== "normal" && (
                                <span className="rounded-full bg-wash px-2 py-0.5 text-xs font-semibold text-fg">
                                  {t.levels[brief.level]}
                                </span>
                              )}
                              {brief.scope !== "full" && (
                                <span className="rounded-full bg-wash px-2 py-0.5 text-xs font-semibold text-fg">
                                  {t.scopes[brief.scope]}
                                </span>
                              )}
                              {brief.daily && (
                                <span className="rounded-full bg-natuna-soft px-2 py-0.5 text-xs font-semibold text-natuna-deep">
                                  {dailyTag(brief.daily)}
                                </span>
                              )}
                              {brief.done && (
                                <span className="rounded-full bg-ok-bg px-2 py-0.5 text-xs font-semibold text-ok-fg">
                                  {t.isDone}
                                </span>
                              )}
                              {brief.note && (
                                <span
                                  title={t.hasNote}
                                  aria-label={t.hasNote}
                                  className="inline-flex"
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                                    <path d="M14 3v6h6M8 13h8M8 17h5" />
                                  </svg>
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                        <div className="flex flex-none flex-col gap-1 py-2.5 pr-2.5">
                          <button
                            onClick={() => onUpdate(brief, { pinned: !brief.pinned })}
                            aria-pressed={!!brief.pinned}
                            aria-label={brief.pinned ? t.isPinned : t.pin}
                            title={brief.pinned ? t.isPinned : t.pin}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                              brief.pinned
                                ? "bg-pin-bg text-pin-fg"
                                : "text-muted hover:bg-wash hover:text-fg"
                            }`}
                          >
                            <svg viewBox="0 0 24 24" fill={brief.pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                              <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => copyPrompt(brief)}
                            aria-label={t.copyTicketPrompt(brief.id)}
                            title={copiedKey === keyOf(brief) ? t.copied : t.copyTicketPrompt(brief.id)}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                              copiedKey === keyOf(brief)
                                ? "bg-ok-bg text-ok-fg"
                                : "text-muted hover:bg-wash hover:text-fg"
                            }`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                              <rect x="9" y="9" width="12" height="12" rx="2" />
                              <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
                            </svg>
                          </button>
                          <button
                            onClick={() => onUpdate(brief, { done: !brief.done })}
                            aria-pressed={!!brief.done}
                            aria-label={brief.done ? t.isDone : t.markDone}
                            title={brief.done ? t.isDone : t.markDone}
                            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                              brief.done
                                ? "bg-ok-bg text-ok-fg"
                                : "text-muted hover:bg-wash hover:text-fg"
                            }`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </section>
  );
}
