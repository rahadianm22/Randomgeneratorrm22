"use client";

import { useEffect, useRef, useState } from "react";
import BriefCard, { NO_LOCKS, type LockPart, type Locks } from "@/components/BriefCard";
import PRDPanel from "@/components/PRDPanel";
import HistoryView from "@/components/HistoryView";
import TicketTracker from "@/components/TicketTracker";
import { Tabs, TabsList, TabsTrigger } from "@/components/beui/tabs";
import DrawOptions, {
  activeFilters,
  DEFAULT_OPTIONS,
  restoreOptions,
  type Options,
} from "@/components/DrawOptions";
import PracticeTimer, {
  clock,
  restoreTimer,
  secondsLeft,
  TIMER_KEY,
  type Timer,
} from "@/components/PracticeTimer";
import DailyChallenge from "@/components/DailyChallenge";
import ProgressPanel from "@/components/ProgressPanel";
import { CopyImageButton, CopyPromptButton } from "@/components/CopyButtons";
import LangSwitch from "@/components/LangSwitch";
import ThemeToggle from "@/components/ThemeToggle";
import {
  buildDesignMd,
  decodeBrief,
  drawBrief,
  drawDaily,
  keyOf,
  restoreLog,
  sameBrief,
  todayKey,
  trimLog,
  type Brief,
} from "@/lib/generate";
import {
  addPractice,
  EMPTY_PROGRESS,
  makeBackup,
  mergeBackup,
  PROGRESS_KEY,
  restoreProgress,
  setDone,
  type Progress,
} from "@/lib/progress";
import { ui, type Lang } from "@/lib/i18n";

type Tab = "main" | "history";
type Notice =
  | { kind: "noMatch" }
  | { kind: "sharedBad" }
  | { kind: "sharedOpened"; id: string }
  | null;

const load = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};
const save = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

export default function Home() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [log, setLog] = useState<Brief[]>([]);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [options, setOptions] = useState<Options>(DEFAULT_OPTIONS);
  const [showOptions, setShowOptions] = useState(false);
  const [locks, setLocks] = useState<Locks>(NO_LOCKS);
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [today, setToday] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  // The ticket just pulled: flashes the card and, if it is out of view,
  // shows a toast with a button that scrolls down to it.
  const [fresh, setFresh] = useState<{ key: string; id: string; offscreen: boolean } | null>(
    null,
  );
  // Set by a pull: once the new ticket is on screen, jump to its tracker.
  const jumpToTracker = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("main");
  const [lang, setLang] = useState<Lang>("en");
  const t = ui[lang];

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lang");
      if (saved === "en" || saved === "id") setLang(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function changeLang(next: Lang) {
    setLang(next);
    try {
      localStorage.setItem("lang", next);
    } catch {}
  }

  function addTicket(next: Brief) {
    setBrief(next);
    setLog((prev) => trimLog([next, ...prev]));
  }

  function draw(crazy: boolean) {
    const lock = brief
      ? {
          task: locks.task ? brief.task : undefined,
          platform: locks.platform ? brief.platform : undefined,
          constraints: locks.rules ? brief.constraints : undefined,
        }
      : undefined;
    const next = drawBrief({
      level: crazy ? "crazy" : options.level,
      platforms: options.platforms,
      categories: options.categories,
      scope: options.scope,
      system: options.system,
      primary: options.primary,
      harmony: options.harmony,
      lock,
    });
    if (!next) {
      setNotice({ kind: "noMatch" });
      return;
    }
    setNotice(null);
    addTicket(next);
    announce(next);
    // The choices were for this pull only: put them back, close the panel
    // and take the person to the new ticket.
    setOptions(DEFAULT_OPTIONS);
    setShowOptions(false);
    jumpToTracker.current = true;
  }

  function announce(next: Brief) {
    setFresh({ key: keyOf(next), id: next.id, offscreen: false });
  }

  function scrollToTicket() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById("brief-export")
      ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    setFresh((f) => (f ? { ...f, offscreen: false } : f));
  }

  // Every change to a ticket goes through here, so marking it done also
  // updates the progress log, which outlives the history.
  function updateBrief(target: Brief, patch: Partial<Brief>) {
    const next = { ...target, ...patch };
    if ("done" in patch) {
      next.doneAt = patch.done ? Date.now() : undefined;
      setProgress((p) => setDone(p, next, !!patch.done));
    }
    setLog((prev) => prev.map((b) => (sameBrief(b, target) ? next : b)));
    setBrief((cur) => (cur && sameBrief(cur, target) ? next : cur));
  }

  // Restore everything on load. A shared link (?t=...) opens that ticket;
  // otherwise the latest saved ticket shows again, and only a first-time
  // visit draws a fresh one.
  useEffect(() => {
    const saved = restoreLog(load("history"));
    const savedProgress = load(PROGRESS_KEY);
    // First run with this version: seed progress from tickets already done.
    setProgress(
      savedProgress
        ? restoreProgress(savedProgress)
        : saved
            .filter((b) => b.done)
            .reduce((p, b) => setDone(p, { ...b, doneAt: b.createdAt }, true), EMPTY_PROGRESS),
    );
    setOptions(restoreOptions(load("drawOptions")));
    setTimer(restoreTimer(load(TIMER_KEY)));
    setToday(todayKey());
    setLog(saved);

    const code = new URLSearchParams(location.search).get("t");
    if (code !== null) {
      history.replaceState(null, "", location.pathname);
      const shared = decodeBrief(code);
      if (shared) {
        // A daily challenge already in the history opens as it is.
        const same = shared.daily && saved.find((b) => b.daily === shared.daily);
        if (same) setBrief(same);
        else {
          addTicket(shared);
          setNotice({ kind: "sharedOpened", id: shared.id });
        }
        setLoaded(true);
        return;
      }
      setNotice({ kind: "sharedBad" });
    }
    if (saved.length > 0 && code === null) setBrief(saved[0]);
    else addTicket(drawBrief({ level: "normal" })!);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    save("history", log);
  }, [log, loaded]);
  useEffect(() => {
    if (loaded) save(PROGRESS_KEY, progress);
  }, [progress, loaded]);
  useEffect(() => {
    if (loaded) save("drawOptions", options);
  }, [options, loaded]);
  useEffect(() => {
    if (loaded) save(TIMER_KEY, timer);
  }, [timer, loaded]);

  // Tick once a second while the timer runs; also notice the day changing.
  const running = !!timer && timer.endsAt !== null && !timer.finished;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    const id = setInterval(() => setToday(todayKey()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Time is up: count the minutes and ask whether the ticket is finished.
  useEffect(() => {
    if (!timer || timer.finished || timer.endsAt === null) return;
    if (secondsLeft(timer, now) > 0) return;
    setProgress((p) => addPractice(p, Math.round(timer.total / 60)));
    setTimer({ ...timer, endsAt: null, left: 0, finished: true });
  }, [timer, now]);

  const timerLeft = timer ? secondsLeft(timer, now) : 0;
  useEffect(() => {
    const base = "Random Generator";
    document.title = running ? `${clock(timerLeft)} · ${base}` : base;
  }, [running, timerLeft]);

  function startTimer(minutes: number) {
    if (!brief) return;
    const at = Date.now();
    setNow(at);
    setTimer({
      key: keyOf(brief),
      id: brief.id,
      total: minutes * 60,
      endsAt: at + minutes * 60_000,
      left: minutes * 60,
      finished: false,
    });
  }
  function pauseTimer() {
    if (timer) setTimer({ ...timer, left: secondsLeft(timer, Date.now()), endsAt: null });
  }
  function resumeTimer() {
    if (!timer) return;
    const at = Date.now();
    setNow(at);
    setTimer({ ...timer, endsAt: at + timer.left * 1000 });
  }
  function stopTimer() {
    if (!timer) return;
    const used = timer.total - secondsLeft(timer, Date.now());
    setProgress((p) => addPractice(p, Math.floor(used / 60)));
    setTimer(null);
  }
  function answerTimer(done: boolean) {
    const target = timer && log.find((b) => keyOf(b) === timer.key);
    if (done && target) updateBrief(target, { done: true });
    setTimer(null);
  }
  function openTimerTicket() {
    const target = timer && log.find((b) => keyOf(b) === timer.key);
    if (target) setBrief(target);
  }

  function toggleLock(part: LockPart) {
    setLocks((l) => ({ ...l, [part]: !l[part] }));
  }

  const daily = today ? log.find((b) => b.daily === today) : undefined;
  function openDaily() {
    if (!today) return;
    if (daily) setBrief(daily);
    else {
      const next = drawDaily(today);
      addTicket(next);
      announce(next);
      return;
    }
    setNotice(null);
  }

  function exportFile() {
    const blob = new Blob([JSON.stringify(makeBackup(log, progress), null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `random-generator-${todayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function importFile(raw: unknown): number | null {
    const merged = mergeBackup(raw, log, progress);
    if (!merged) return null;
    setLog(merged.history);
    setProgress(merged.progress);
    if (!brief && merged.history[0]) setBrief(merged.history[0]);
    return merged.added;
  }

  function selectFromHistory(b: Brief) {
    setBrief(b);
    setTab("main");
  }

  // After a pull, check whether the new card can be seen; the options panel
  // often pushes it below the fold. Clear everything after a few seconds.
  useEffect(() => {
    if (!fresh) return;
    if (jumpToTracker.current) {
      jumpToTracker.current = false;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() =>
        document
          .getElementById("ticket-tracker")
          ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }),
      );
      const id = setTimeout(() => setFresh(null), 5000);
      return () => clearTimeout(id);
    }
    const card = document.getElementById("brief-export");
    if (card && card.getBoundingClientRect().top > window.innerHeight - 120) {
      setFresh((f) => (f && !f.offscreen ? { ...f, offscreen: true } : f));
    }
    const id = setTimeout(() => setFresh(null), 5000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh?.key]);

  const anyLock = locks.task || locks.platform || locks.rules;
  const filters = activeFilters(options);
  const noticeText =
    notice?.kind === "noMatch"
      ? t.noMatch
      : notice?.kind === "sharedBad"
        ? t.sharedBad
        : notice?.kind === "sharedOpened"
          ? t.sharedOpened(notice.id)
          : null;

  return (
    <>
      <header className="no-print sticky top-0 z-40 h-16 border-b border-line bg-paper">
        <div className="mx-auto flex h-full max-w-[880px] items-center justify-between gap-4 px-4 sm:px-8">
          <span className="flex items-center gap-2.5 text-base font-bold">
            <svg viewBox="0 0 64 64" className="h-8 w-8 flex-none" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#1d6fe8" />
              <g transform="rotate(-12 32 32)">
                <path fill="#fff" d="M17 19h30a4 4 0 0 1 4 4v5a4 4 0 0 0 0 8v5a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4v-5a4 4 0 0 0 0-8v-5a4 4 0 0 1 4-4z" />
                <path stroke="#1d6fe8" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 5" d="M40 23.5v17" />
                <path fill="#1d6fe8" d="M26 25.5c.7 4.3 2.2 5.8 6.5 6.5-4.3.7-5.8 2.2-6.5 6.5-.7-4.3-2.2-5.8-6.5-6.5 4.3-.7 5.8-2.2 6.5-6.5z" />
              </g>
            </svg>
            {t.credit}
          </span>
          <div className="flex items-center gap-2">
            <LangSwitch lang={lang} onChange={changeLang} />
            <ThemeToggle lang={lang} />
          </div>
        </div>
      </header>

      <main className="print-area mx-auto max-w-[880px] px-4 pt-8 pb-16 sm:px-8 sm:pt-14 sm:pb-20 lg:pt-16">
        <div className="no-print sm:w-fit">
          <h1 className="text-[clamp(1.75rem,0.9rem+3vw,2.75rem)] leading-[1.15] font-bold tracking-tight text-balance sm:whitespace-nowrap sm:text-pretty">
            {t.title}
          </h1>
          <p className="mt-3 text-[clamp(0.9375rem,0.85rem+0.4vw,1.125rem)] leading-relaxed text-pretty text-muted sm:mt-4 sm:w-0 sm:min-w-full">
            {t.intro}
          </p>
        </div>

        <Tabs
          variant="underline"
          value={tab}
          onValueChange={(k) => setTab(k as Tab)}
          className="no-print sticky top-16 z-30 mt-8 bg-wash sm:mt-10"
        >
          <TabsList className="w-full gap-6 border-line">
          {(["main", "history"] as const).map((k) => (
            <TabsTrigger
              key={k}
              value={k}
              indicatorClassName="h-0.5"
              className="gap-2 px-0 text-[15px] font-semibold"
            >
              {k === "main" ? t.main : t.history}
              {k === "main" && running && (
                <span className="rounded-full bg-ink px-2 text-xs font-semibold text-white tabular-nums">
                  {clock(timerLeft)}
                </span>
              )}
              {k === "history" && (
                <span className="rounded-full bg-wash px-2 text-xs font-semibold text-muted">
                  {log.length}
                </span>
              )}
            </TabsTrigger>
          ))}
          </TabsList>
        </Tabs>

        {tab === "main" ? (
          <div>
            {today && (
              <DailyChallenge today={today} existing={daily} lang={lang} onOpen={openDaily} />
            )}

            <div className="no-print mt-2 flex flex-col gap-2 bg-wash py-4 sm:sticky sm:top-[108px] sm:z-20 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 sm:border-b sm:border-line sm:py-3">
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:flex sm:gap-3">
                <button onClick={() => draw(false)} className="btn btn-primary">
                  {t.pull}
                  {options.level !== "normal" && (
                    <span className="rounded-full bg-white/20 px-2 text-xs font-semibold max-[400px]:hidden">
                      {t.levels[options.level]}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => draw(true)}
                  className="btn btn-accent"
                >
                  {t.crazy}
                </button>
                <button
                  onClick={() => setShowOptions((v) => !v)}
                  aria-expanded={showOptions}
                  aria-controls="draw-options"
                  className={`btn btn-outline ${showOptions ? "bg-paper" : ""}`}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
                    <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
                    <circle cx="16" cy="6" r="2" />
                    <circle cx="10" cy="12" r="2" />
                    <circle cx="18" cy="18" r="2" />
                  </svg>
                  <span className="max-[400px]:sr-only">{t.options}</span>
                  {filters > 0 && (
                    <span className="rounded-full bg-ink px-1.5 text-xs font-semibold text-white">
                      {filters}
                    </span>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
                <CopyImageButton lang={lang} disabled={!brief} />
                <CopyPromptButton
                  prompt={brief ? buildDesignMd(brief, lang) : ""}
                  lang={lang}
                />
              </div>
            </div>

            {showOptions && (
              <DrawOptions options={options} lang={lang} onChange={setOptions} />
            )}

            {noticeText && !(showOptions && notice?.kind === "noMatch") && (
              <div
                role="status"
                className={`no-print mt-4 flex items-start gap-3 rounded-lg px-4 py-3 text-[15px] ${
                  notice?.kind === "sharedOpened"
                    ? "bg-natuna-soft text-natuna-deep"
                    : "bg-ember/10 text-ember"
                }`}
              >
                <span className="flex-1">{noticeText}</span>
                <button
                  onClick={() => setNotice(null)}
                  aria-label="OK"
                  className="-my-1 flex h-8 w-8 flex-none items-center justify-center rounded-md hover:bg-paper/60"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            )}

            {anyLock && (
              <p className="no-print mt-4 flex items-center gap-2 text-sm text-muted">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
                  <rect x="4" y="11" width="16" height="10" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                {t.lockedNote}
              </p>
            )}

            {brief && (
              <TicketTracker
                brief={brief}
                lang={lang}
                onChange={(patch) => updateBrief(brief, patch)}
                timer={
                  <PracticeTimer
                    timer={timer}
                    now={now}
                    ticketKey={keyOf(brief)}
                    lang={lang}
                    onStart={startTimer}
                    onPause={pauseTimer}
                    onResume={resumeTimer}
                    onStop={stopTimer}
                    onOpen={openTimerTicket}
                    onAnswer={answerTimer}
                  />
                }
              />
            )}

            {brief && (
              <div
                id="brief-export"
                className="mt-6 flex scroll-mt-28 flex-col gap-5 sm:scroll-mt-[190px]"
              >
                <div
                  className={`print-avoid-break rounded-2xl transition-shadow duration-700 ${
                    fresh?.key === keyOf(brief) ? "ring-2 ring-natuna" : "ring-0"
                  }`}
                >
                  <BriefCard
                    brief={brief}
                    lang={lang}
                    locks={locks}
                    onToggleLock={toggleLock}
                  />
                </div>
                <div className="print-avoid-break">
                  <PRDPanel brief={brief} lang={lang} />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-8 no-print">
            <ProgressPanel
              progress={progress}
              lang={lang}
              onExport={exportFile}
              onImport={importFile}
            />
            <HistoryView
              briefs={log}
              lang={lang}
              onSelect={selectFromHistory}
              onClear={() => setLog((prev) => prev.filter((b) => b.pinned))}
              onUpdate={updateBrief}
              onDelete={(gone) =>
                setLog((prev) => prev.filter((b) => !gone.includes(b)))
              }
              onDrawFirst={() => {
                draw(false);
                setTab("main");
              }}
            />
          </div>
        )}
      </main>

      <div aria-live="polite" className="no-print">
        {fresh?.offscreen && tab === "main" && (
          <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
            <div className="flex max-w-full items-center gap-3 rounded-xl bg-fg py-2 pr-2 pl-4 text-[15px] text-paper shadow-lg">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span className="min-w-0">{t.newTicket(fresh.id)}</span>
              <button
                onClick={scrollToTicket}
                className="btn btn-sm flex-none bg-paper text-fg hover:bg-wash"
              >
                {t.seeTicket}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
                  <path d="M12 5v14m0 0-6-6m6 6 6-6" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      <footer className="no-print border-t border-line bg-paper">
        <div className="mx-auto flex max-w-[880px] flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-8">
          <span className="text-sm text-muted">{t.footerBy}</span>
          <a
            href="https://rahadianm22.my.id"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
          >
            {t.visitSite}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 flex-none"
              aria-hidden="true"
            >
              <path d="M7 17 17 7M8 7h9v9" />
            </svg>
          </a>
        </div>
      </footer>
    </>
  );
}
