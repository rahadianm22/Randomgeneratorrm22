"use client";

import type { ReactNode } from "react";
import { CATEGORIES, countMatches, type Level } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";
import { GENTLE_PLATFORMS, pools } from "@/lib/pools";
import { poolsId } from "@/lib/pools.id";
import {
  HARMONIES,
  PRIMARIES,
  colorName,
  isHex,
  neutralsOf,
  secondaryOf,
  type ColorChoice,
  type HarmonyChoice,
} from "@/lib/colors";
import { Tabs, TabsList, TabsTrigger } from "@/components/beui/tabs";
import { SCOPES, SYSTEMS, type Scope, type SystemChoice } from "@/lib/systems";

export type Options = {
  level: Exclude<Level, "crazy">;
  platforms: number[];
  categories: string[];
  scope: Scope;
  system: SystemChoice;
  primary: ColorChoice;
  harmony: HarmonyChoice;
};

export const DEFAULT_OPTIONS: Options = {
  level: "normal",
  platforms: [],
  categories: [],
  scope: "full",
  system: "random",
  primary: "free",
  harmony: "random",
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
        : "random",
    primary: r.primary === "random" || isHex(r.primary) ? r.primary : "free",
    harmony: r.harmony && HARMONIES.includes(r.harmony as never) ? r.harmony : "random",
  };
}

export const activeFilters = (o: Options) =>
  o.platforms.length +
  o.categories.length +
  (o.level === "normal" ? 0 : 1) +
  (o.scope === "full" ? 0 : 1) +
  (o.system === "random" ? 0 : 1) +
  (o.primary === "free" ? 0 : 1) +
  (o.primary !== "free" && o.harmony !== "random" ? 1 : 0);

function Swatch({ hex }: { hex: string }) {
  return (
    <span
      aria-hidden="true"
      className="swatch h-4 w-4 flex-none rounded-full border border-black/15"
      style={{ background: hex }}
    />
  );
}

// beUI segment tabs stretched to three equal columns. The hint line is
// hidden on phones, where three columns leave no room for it.
const segmentList = "grid w-full grid-cols-3 bg-wash p-1";
const segmentTrigger =
  "flex min-h-11 w-full whitespace-normal px-2 py-1.5 text-center leading-tight";

// The Indonesian label of a category is the one used by its first task.
const categoryLabel = (name: string, lang: Lang) =>
  lang === "id" ? poolsId.industries[pools.industries.indexOf(name)] : name;

function Chip({
  on,
  onClick,
  children,
  hint,
  blocked,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  hint?: string;
  // Picking this would leave no ticket that fits.
  blocked?: string | false;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={!!blocked && !on}
      title={blocked && !on ? blocked : undefined}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-paper ${
        on
          ? "border-ink bg-ink text-white [&_.swatch]:ring-2 [&_.swatch]:ring-white"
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
  const fixedPrimary = isHex(options.primary) ? options.primary : null;
  const customPrimary = !!fixedPrimary && !PRIMARIES.some((c) => c.hex === fixedPrimary);
  const categories = [...CATEGORIES].sort((a, b) =>
    categoryLabel(a, lang).localeCompare(categoryLabel(b, lang), lang),
  );

  return (
    <section
      id="draw-options"
      aria-label={t.optionsTitle}
      className="no-print mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold">{t.optionsTitle}</h2>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_OPTIONS)}
          disabled={activeFilters(options) === 0}
          className="inline-flex min-h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full border border-input px-3.5 text-sm font-medium text-fg transition-colors hover:bg-wash disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 flex-none" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          {t.resetFilters}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{t.optionsHint}</p>

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">{t.levelLabel}</legend>
        <Tabs
          variant="segment"
          value={options.level}
          onValueChange={(lv) => onChange({ ...options, level: lv as Options["level"] })}
          className="mt-2"
        >
          <TabsList aria-label={t.levelLabel} className={segmentList}>
            {(["easy", "normal", "hard"] as const).map((lv) => (
              <TabsTrigger key={lv} value={lv} className={segmentTrigger}>
                <span className="flex flex-col items-center">
                  <span className="text-sm font-semibold">{t.levels[lv]}</span>
                  <span className="hidden text-xs font-normal sm:block">{t.levelHints[lv]}</span>
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.scopeLabel}</legend>
        <Tabs
          variant="segment"
          value={options.scope}
          onValueChange={(sc) => onChange({ ...options, scope: sc as Scope })}
          className="mt-2"
        >
          <TabsList aria-label={t.scopeLabel} className={segmentList}>
            {SCOPES.map((sc) => (
              <TabsTrigger key={sc} value={sc} className={segmentTrigger}>
                <span className="flex flex-col items-center">
                  <span className="text-sm font-semibold">{t.scopes[sc]}</span>
                  <span className="hidden text-xs font-normal sm:block">{t.scopeHints[sc]}</span>
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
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
              blocked={
                countMatches({ ...options, platforms: toggle(options.platforms, i) }) === 0 &&
                t.chipBlocked
              }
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
              blocked={
                countMatches({ ...options, categories: toggle(options.categories, name) }) === 0 &&
                t.chipBlocked
              }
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

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.systemLabel}</legend>
        <p className="mt-1 text-sm text-muted">{t.systemHint}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            on={options.system === "random"}
            onClick={() => onChange({ ...options, system: "random" })}
          >
            {t.randomSystem}
          </Chip>
          {SYSTEMS.map((sys, i) => (
            <Chip
              key={sys.name}
              blocked={countMatches({ ...options, system: i }) === 0 && t.chipBlocked}
              on={options.system === i}
              onClick={() => onChange({ ...options, system: i })}
            >
              {sys.name}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">{t.colorLabel}</legend>
        <p className="mt-1 text-sm text-muted">{t.colorHint}</p>

        <p className="mt-3 text-sm font-medium">{t.primaryLabel}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            on={options.primary === "free"}
            onClick={() => onChange({ ...options, primary: "free" })}
          >
            {t.freeColor}
          </Chip>
          <Chip
            on={options.primary === "random"}
            onClick={() => onChange({ ...options, primary: "random" })}
          >
            {t.randomColor}
          </Chip>
          {PRIMARIES.map((c) => (
            <Chip
              key={c.hex}
              on={options.primary === c.hex}
              onClick={() => onChange({ ...options, primary: c.hex })}
            >
              <Swatch hex={c.hex} />
              {c[lang]}
            </Chip>
          ))}
          <label
            className={`relative inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-natuna ${
              customPrimary
                ? "border-ink bg-ink text-white [&_.swatch]:ring-2 [&_.swatch]:ring-white"
                : "border-input bg-paper text-fg hover:bg-wash"
            }`}
          >
            <Swatch
              hex={customPrimary ? (options.primary as string) : "#ffffff"}
            />
            {customPrimary ? (options.primary as string).toUpperCase() : t.customColor}
            <input
              type="color"
              value={fixedPrimary ?? "#1d6fe8"}
              onChange={(e) => onChange({ ...options, primary: e.target.value.toLowerCase() })}
              aria-label={t.customColor}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>

        {options.primary !== "free" && (
          <>
            <p className="mt-4 text-sm font-medium">{t.secondaryLabel}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip
                on={options.harmony === "random"}
                onClick={() => onChange({ ...options, harmony: "random" })}
              >
                {t.randomColor}
              </Chip>
              {HARMONIES.map((h) => {
                const hex = fixedPrimary ? secondaryOf(fixedPrimary, h) : null;
                return (
                  <Chip
                    key={h}
                    on={options.harmony === h}
                    onClick={() => onChange({ ...options, harmony: h })}
                  >
                    {hex && <Swatch hex={hex} />}
                    {t.harmonies[h]}
                    {hex && (
                      <span className="sr-only">{`, ${colorName(hex, lang)} ${hex}`}</span>
                    )}
                  </Chip>
                );
              })}
            </div>

            <p className="mt-4 text-sm font-medium">{t.tertiaryLabel}</p>
            <div className="mt-2 flex items-center gap-2 text-sm text-muted">
              {fixedPrimary && (
                <>
                  <Swatch hex={neutralsOf(fixedPrimary).light} />
                  <Swatch hex={neutralsOf(fixedPrimary).dark} />
                </>
              )}
              {t.tertiaryNote}
            </div>
          </>
        )}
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
