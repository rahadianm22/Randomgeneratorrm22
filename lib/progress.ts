import { keyOf, restoreLog, todayKey, type Brief } from "./generate";
import { pools } from "./pools";

// Progress lives apart from the history, so deleting or clearing old tickets
// never erases what you already finished or how long you practised.
export type DoneEntry = { key: string; at: number; platform: number };
export type PracticeEntry = { at: number; minutes: number };
export type Progress = { done: DoneEntry[]; practice: PracticeEntry[] };

export const EMPTY_PROGRESS: Progress = { done: [], practice: [] };
export const PROGRESS_KEY = "progress";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function restoreProgress(raw: unknown): Progress {
  const r = (raw ?? {}) as { done?: unknown; practice?: unknown };
  const done = Array.isArray(r.done)
    ? r.done.filter(
        (d): d is DoneEntry =>
          !!d &&
          typeof d.key === "string" &&
          isNum(d.at) &&
          isNum(d.platform) &&
          d.platform >= 0 &&
          d.platform < pools.platforms.length,
      )
    : [];
  const practice = Array.isArray(r.practice)
    ? r.practice.filter(
        (p): p is PracticeEntry => !!p && isNum(p.at) && isNum(p.minutes) && p.minutes > 0,
      )
    : [];
  return { done, practice };
}

// Marks or unmarks a ticket in the progress log.
export function setDone(progress: Progress, b: Brief, done: boolean): Progress {
  const key = keyOf(b);
  const rest = progress.done.filter((d) => d.key !== key);
  return {
    ...progress,
    done: done ? [...rest, { key, at: b.doneAt ?? Date.now(), platform: b.platform }] : rest,
  };
}

export function addPractice(progress: Progress, minutes: number): Progress {
  if (minutes < 1) return progress;
  return { ...progress, practice: [...progress.practice, { at: Date.now(), minutes }] };
}

// Days run on Jakarta time, the same as the daily challenge.
const dayOf = (at: number) => todayKey(new Date(at));
const shift = (key: string, days: number) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export type Stats = {
  week: number;
  streak: number;
  total: number;
  minutes: number;
  byPlatform: number[];
};

export function computeStats(progress: Progress, now = Date.now()): Stats {
  const today = todayKey(new Date(now));
  const days = new Set(progress.done.map((d) => dayOf(d.at)));

  // Week starts on Monday.
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = shift(today, -weekday);
  const week = progress.done.filter((d) => dayOf(d.at) >= monday).length;

  // A streak still counts if today has nothing yet but yesterday does.
  let cursor = days.has(today) ? today : shift(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = shift(cursor, -1);
  }

  const byPlatform = pools.platforms.map(() => 0);
  for (const d of progress.done) byPlatform[d.platform]++;

  return {
    week,
    streak,
    total: progress.done.length,
    minutes: progress.practice.reduce((sum, p) => sum + p.minutes, 0),
    byPlatform,
  };
}

// ---------- export / import ----------

export type Backup = { app: "random-generator"; version: 1; history: Brief[]; progress: Progress };

export function makeBackup(history: Brief[], progress: Progress): Backup {
  return { app: "random-generator", version: 1, history, progress };
}

// Merges a backup into what is already saved. Tickets already present (same
// number and time) are kept as they are; new ones are added.
export function mergeBackup(
  raw: unknown,
  history: Brief[],
  progress: Progress,
): { history: Brief[]; progress: Progress; added: number } | null {
  if (!raw || typeof raw !== "object" || (raw as Backup).app !== "random-generator") return null;
  const b = raw as Backup;
  const incoming = restoreLog(b.history);
  const have = new Set(history.map(keyOf));
  const fresh = incoming.filter((x) => !have.has(keyOf(x)));
  const merged = [...history, ...fresh].sort((x, y) => y.createdAt - x.createdAt);

  const p = restoreProgress(b.progress);
  const doneKeys = new Set(progress.done.map((d) => d.key));
  const practiceKeys = new Set(progress.practice.map((x) => `${x.at}-${x.minutes}`));
  return {
    history: merged,
    progress: {
      done: [...progress.done, ...p.done.filter((d) => !doneKeys.has(d.key))],
      practice: [
        ...progress.practice,
        ...p.practice.filter((x) => !practiceKeys.has(`${x.at}-${x.minutes}`)),
      ],
    },
    added: fresh.length,
  };
}
