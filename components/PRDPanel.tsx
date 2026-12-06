"use client";

import type { Brief } from "@/lib/generate";
import { buildPRD } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function PRDPanel({ brief, lang }: { brief: Brief; lang: Lang }) {
  const prd = buildPRD(brief, lang);
  const t = ui[lang];

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="flex items-center gap-3 border-b border-line px-6 py-4">
        <h2 className="text-lg font-bold">{t.fullBrief}</h2>
        <span
          data-no-capture="true"
          className="ml-auto text-sm whitespace-nowrap text-muted"
        >
          {t.brief} {brief.id}
        </span>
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
