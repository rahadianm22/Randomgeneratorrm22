"use client";

import { useEffect, useState } from "react";
import BriefCard from "@/components/BriefCard";
import PRDPanel from "@/components/PRDPanel";
import HistoryView from "@/components/HistoryView";
import PdfButton from "@/components/PdfButton";
import TicketTracker from "@/components/TicketTracker";
import DesignMdButton from "@/components/DesignMdButton";
import LangSwitch from "@/components/LangSwitch";
import ThemeToggle from "@/components/ThemeToggle";
import {
  buildPrompt,
  generateBrief,
  restoreLog,
  sameBrief,
  trimLog,
  type Brief,
} from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

type Tab = "main" | "history";

export default function Home() {
  const [brief, setBrief] = useState<Brief | null>(null);
  const [log, setLog] = useState<Brief[]>([]);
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

  function draw(crazy: boolean) {
    const next = generateBrief(crazy);
    setBrief(next);
    setLog((prev) => trimLog([next, ...prev]));
  }

  function updateBrief(target: Brief, patch: Partial<Brief>) {
    const next = { ...target, ...patch };
    setLog((prev) =>
      trimLog(prev.map((b) => (sameBrief(b, target) ? next : b))),
    );
    setBrief((cur) => (cur && sameBrief(cur, target) ? next : cur));
  }

  // Restore the saved history on load and show the latest ticket again.
  // Only a first-time visit draws a fresh one.
  useEffect(() => {
    let saved: Brief[] = [];
    try {
      saved = restoreLog(JSON.parse(localStorage.getItem("history") ?? "[]"));
    } catch {}
    if (saved.length > 0) {
      setLog(saved);
      setBrief(saved[0]);
    } else {
      draw(false);
    }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem("history", JSON.stringify(log));
    } catch {}
  }, [log, loaded]);

  function selectFromHistory(b: Brief) {
    setBrief(b);
    setTab("main");
  }

  return (
    <>
      <header className="no-print border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[880px] items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <span className="text-base font-bold">{t.credit}</span>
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

        <div
          role="tablist"
          className="no-print mt-8 flex gap-6 border-b border-line sm:mt-10"
        >
          {(["main", "history"] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`-mb-px flex min-h-11 items-center gap-2 border-b-2 text-[15px] font-semibold transition-colors ${
                tab === k
                  ? "border-ink text-fg"
                  : "border-transparent text-muted hover:text-fg"
              }`}
            >
              {k === "main" ? t.main : t.history}
              {k === "history" && (
                <span className="rounded-full bg-wash px-2 text-xs font-semibold text-muted">
                  {log.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === "main" ? (
          <div className="mt-8">
            <div className="no-print flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
                <button onClick={() => draw(false)} className="btn btn-primary">
                  {t.pull}
                </button>
                <button
                  onClick={() => draw(true)}
                  className="btn btn-outline border-ember text-ember"
                >
                  {t.crazy}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
                <DesignMdButton brief={brief} lang={lang} />
                <PdfButton brief={brief} lang={lang} />
              </div>
            </div>

            {brief && (
              <TicketTracker
                brief={brief}
                lang={lang}
                onChange={(patch) => updateBrief(brief, patch)}
              />
            )}

            {brief && (
              <div id="brief-export" className="mt-6 flex flex-col gap-5">
                <div className="print-avoid-break">
                  <BriefCard brief={brief} lang={lang} />
                </div>
                <div className="print-avoid-break">
                  <PRDPanel
                    brief={brief}
                    prompt={buildPrompt(brief, lang)}
                    lang={lang}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-8 no-print">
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
