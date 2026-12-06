"use client";

import { useRef, useState } from "react";
import { toBlob } from "html-to-image";
import type { Brief } from "@/lib/generate";
import { buildPRD } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

type Status = "idle" | "copied" | "failed";

export default function PRDPanel({
  brief,
  prompt,
  lang,
}: {
  brief: Brief;
  prompt: string;
  lang: Lang;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [promptCopied, setPromptCopied] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const prd = buildPRD(brief, lang);
  const t = ui[lang];

  async function copy() {
    const node = ref.current;
    if (!node) return;
    try {
      // Promise passed straight to ClipboardItem so Safari keeps the click gesture.
      const blob = toBlob(node, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(node).backgroundColor,
        filter: (n) => !(n instanceof HTMLElement && n.dataset.noCapture),
      }).then((b) => {
        if (!b) throw new Error("render failed");
        return b;
      });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 1600);
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1600);
    } catch {
      setPromptCopied(false);
    }
  }

  return (
    <section ref={ref} className="overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <h2 className="text-lg font-bold">{t.fullBrief}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted">
            {t.brief} {brief.id}
          </span>
          <div data-no-capture="true" className="no-print flex gap-2">
            <button
              onClick={copy}
              title={t.copyImageHint}
              className="btn btn-outline btn-sm"
            >
              {status === "copied"
                ? t.imageCopied
                : status === "failed"
                  ? t.copyFailed
                  : t.copyImage}
            </button>
            <button
              onClick={copyPrompt}
              title={t.copyPromptHint}
              className="btn btn-primary btn-sm"
            >
              {promptCopied ? t.copied : t.copyPrompt}
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-line px-6 py-5">
        <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
          {t.situation}
        </h3>
        <p className="max-w-[70ch] leading-relaxed">{prd.context}</p>
      </div>

      <div className="grid divide-line border-b border-line sm:grid-cols-2 sm:divide-x">
        <div className="px-6 py-5">
          <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
            {t.point}
          </h3>
          <p className="leading-relaxed">{prd.goal}</p>
        </div>
        <div className="px-6 py-5">
          <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
            {t.whoUses}
          </h3>
          <p className="leading-relaxed">{prd.users}</p>
        </div>
      </div>

      <div className="border-b border-line px-6 py-5">
        <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
          {t.whatToDo}
        </h3>
        <ul className="list-disc space-y-1.5 pl-5">
          {prd.requirements.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>

      <div className="grid divide-line sm:grid-cols-2 sm:divide-x">
        <div className="px-6 py-5">
          <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
            {t.rightIf}
          </h3>
          <p className="leading-relaxed">{prd.success}</p>
        </div>
        <div className="px-6 py-5">
          <h3 className="mb-2 text-sm font-semibold text-natuna-deep">
            {t.skip}
          </h3>
          <ul className="list-disc space-y-1.5 pl-5">
            {prd.outOfScope.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
