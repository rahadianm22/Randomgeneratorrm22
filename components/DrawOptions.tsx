"use client";

import type { ReactNode } from "react";
import { CATEGORIES, countMatches, type Level } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";
import { GENTLE_PLATFORMS, pools } from "@/lib/pools";
import { poolsId } from "@/lib/pools.id";
import { NO_SYSTEM, SCOPES, SYSTEMS, type Scope, type SystemChoice } from "@/lib/systems";

export type Options = {
  level: Exclude<Level, "crazy">;
  platforms: number[];
  categories: string[];
  scope: Scope;
  system: SystemChoice;
};

export const DEFAULT_OPTIONS: Options = {
  level: "normal",
  platforms: [],
  categories: [],
  scope: "full",
  system: NO_SYSTEM,
};

export function restoreOptions(raw: unknown): Options {
  const r = (raw ?? {}) as Partial<Options>;
  return {
    level: r.level === "easy" || r.level === "hard" ? r.level : "normal",
    platforms: Array.isArray(r.platforms)
      ? r.platforms.filter((p) => Number.isInteger(p) && p >= 0 && p < pools.platforms.length)
      : [],
    categories: Array.isArray(r.categories)
      ? r.categories.filter((c) => CATEGORIES.includes(c))
      : [],
    scope: r.scope && SCOPES.includes(r.scope) ? r.scope : "full",
    system:
      r.system === "random" ||
      (typeof r.system === "number" && r.system >= 0 && r.system < SYSTEMS.length)
        ? r.system
        : NO_SYSTEM,
  };
}

export const activeFilters = (o: Options) =>
  o.platforms.length +
  o.categories.length +
  (o.level === "normal" ? 0 : 1) +
  (o.scope === "full" ? 0 : 1) +
  (o.system === NO_SYSTEM ? 0 : 1);

// The Indonesian label of a category is the one used by its first task.
const categoryLabel = (name: string, lang: Lang) =>
  lang === "id" ? poolsId.industries[pools.industries.indexOf(name)] : name;

function Chip({
  on,
  onClick,
  children,
  hint,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
        on
          ? "border-ink bg-ink text-white"
          : "border-input bg-paper text-fg hover:bg-wash"
      }`}
    >
      {children}
      {hint && (
        <span className={`text-xs ${on ? "text-white/80" : "text-ember"}`}>{hint}</span>
      )}
    </button>
  );
}

export default function DrawOptions({
  options,
  lang,
  onChange,
}: {
  options: Options;
  lang: Lang;
  onChange: (next: Options) => void;
}) {
  const t = ui[lang];
  const p = lang === "id" ? poolsId : pools;
  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const matches = countMatches(options);
  const categories = [...CATEGORIES].sort((a, b) =>
    categoryLabel(a, lang).localeCompare(categoryLabel(b, lang), lang),
  );

  return (
    <section
      id="draw-options"
      aria-label={t.optionsTitle}
      className="no-print mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold">{t.optionsTitle}</h2>
        {activeFilters(options) > 0 && (
          <button
            type="button"
            onClick={() => onChange(DEFAULT_OPTIONS)}
            className="text-sm text-muted underline underline-offset-4 hover:text-fg"
          >
            {t.resetFilters}
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{t.optionsHint}</p>

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">{t.levelLabel}</legend>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-wash p-1">
          {(["easy", "normal", "hard"] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              aria-pressed={options.level === lv}
              onClick={() => onChange({ ...options, level: lv })}
              className={`flex min-h-11 flex-col items-center justify-center rounded-md px-2 py-1.5 text-center transition-colors ${
                options.level === lv
                  ? "bg-paper text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              <span className="text-sm font-semibold">{t.levels[lv]}</span>
              <span className="text-xs">{t.levelHints[lv]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.scopeLabel}</legend>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-wash p-1">
          {SCOPES.map((sc) => (
            <button
              key={sc}
              type="button"
              aria-pressed={options.scope === sc}
              onClick={() => onChange({ ...options, scope: sc })}
              className={`flex min-h-11 flex-col items-center justify-center rounded-md px-2 py-1.5 text-center transition-colors ${
                options.scope === sc
                  ? "bg-paper text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              <span className="text-sm font-semibold">{t.scopes[sc]}</span>
              <span className="text-xs">{t.scopeHints[sc]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.systemLabel}</legend>
        <p className="mt-1 text-sm text-muted">{t.systemHint}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            on={options.system === NO_SYSTEM}
            onClick={() => onChange({ ...options, system: NO_SYSTEM })}
          >
            {t.noSystem}
          </Chip>
          <Chip
            on={options.system === "random"}
            onClick={() => onChange({ ...options, system: "random" })}
          >
            {t.randomSystem}
          </Chip>
          {SYSTEMS.map((sys, i) => (
            <Chip
              key={sys.name}
              on={options.system === i}
              onClick={() => onChange({ ...options, system: i })}
            >
              {sys.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.platformFilter}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            on={options.platforms.length === 0}
            onClick={() => onChange({ ...options, platforms: [] })}
          >
            {t.any}
          </Chip>
          {p.platforms.map((name, i) => (
            <Chip
              key={name}
              on={options.platforms.includes(i)}
              onClick={() => onChange({ ...options, platforms: toggle(options.platforms, i) })}
              hint={i >= GENTLE_PLATFORMS ? t.crazyOnly : undefined}
            >
              {name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.categoryFilter}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            on={options.categories.length === 0}
            onClick={() => onChange({ ...options, categories: [] })}
          >
            {t.any}
          </Chip>
          {categories.map((name) => (
            <Chip
              key={name}
              on={options.categories.includes(name)}
              onClick={() =>
                onChange({ ...options, categories: toggle(options.categories, name) })
              }
            >
              {categoryLabel(name, lang)}
            </Chip>
          ))}
        </div>
      </fieldset>

      <p
        role="status"
        className={`mt-4 text-sm font-medium ${matches === 0 ? "text-ember" : "text-muted"}`}
      >
        {matches === 0 ? t.noMatch : t.matchCount(matches)}
      </p>
    </section>
  );
}
