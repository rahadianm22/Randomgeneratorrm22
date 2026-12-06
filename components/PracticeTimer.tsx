"use client";

import { ui, type Lang } from "@/lib/i18n";

// One timer for the whole app, tied to the ticket it was started on.
// endsAt is set while running; left (seconds) holds the time while paused.
export type Timer = {
  key: string;
  id: string;
  total: number;
  endsAt: number | null;
  left: number;
  finished: boolean;
};

export const TIMER_KEY = "timer";
export const TIMER_CHOICES = [30, 60, 90];

export function restoreTimer(raw: unknown): Timer | null {
  const r = raw as Timer | null;
  if (
    !r ||
    typeof r.key !== "string" ||
    typeof r.id !== "string" ||
    typeof r.total !== "number" ||
    typeof r.left !== "number"
  )
    return null;
  return {
    key: r.key,
    id: r.id,
    total: r.total,
    endsAt: typeof r.endsAt === "number" ? r.endsAt : null,
    left: r.left,
    finished: r.finished === true,
  };
}

export const secondsLeft = (timer: Timer, now: number) =>
  timer.endsAt === null ? timer.left : Math.max(0, Math.ceil((timer.endsAt - now) / 1000));

export const clock = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

export default function PracticeTimer({
  timer,
  now,
  ticketKey,
  lang,
  onStart,
  onPause,
  onResume,
  onStop,
  onOpen,
  onAnswer,
}: {
  timer: Timer | null;
  now: number;
  ticketKey: string;
  lang: Lang;
  onStart: (minutes: number) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onOpen: () => void;
  onAnswer: (done: boolean) => void;
}) {
  const t = ui[lang];
  const mine = timer?.key === ticketKey;

  if (timer?.finished && mine) {
    return (
      <div role="alert" className="rounded-lg bg-natuna-soft px-4 py-3 text-natuna-deep">
        <p className="text-[15px] font-semibold">{t.timeUp}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => onAnswer(true)} className="btn btn-primary btn-sm">
            {t.yesDone}
          </button>
          <button onClick={() => onAnswer(false)} className="btn btn-outline btn-sm">
            {t.notYet}
          </button>
        </div>
      </div>
    );
  }

  if (timer && !timer.finished) {
    const left = secondsLeft(timer, now);
    const running = timer.endsAt !== null;
    const progress = 1 - left / timer.total;
    return (
      <div className="rounded-lg bg-wash px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="mr-auto">
            <span className="block text-sm text-muted">
              {mine ? t.timer : t.timerFor(timer.id)}
            </span>
            <span
              className="block text-2xl font-bold tabular-nums"
              aria-live="off"
            >
              {clock(left)}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {!mine && (
              <button onClick={onOpen} className="btn btn-outline btn-sm">
                {t.openTicket}
              </button>
            )}
            <button
              onClick={running ? onPause : onResume}
              className="btn btn-outline btn-sm"
            >
              {running ? t.pause : t.resume}
            </button>
            <button onClick={onStop} className="btn btn-outline btn-sm">
              {t.stop}
            </button>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-ink transition-[width] duration-1000 ease-linear"
            style={{ width: `${Math.min(100, progress * 100)}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold">{t.timer}</span>
      {TIMER_CHOICES.map((m) => (
        <button key={m} onClick={() => onStart(m)} className="btn btn-outline btn-sm">
          {t.minutes(m)}
        </button>
      ))}
    </div>
  );
}
