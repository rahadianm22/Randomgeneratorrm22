import type { ReactNode } from "react";
import { briefText, dailyTag, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";
import { NO_SYSTEM, SYSTEMS } from "@/lib/systems";
import { paletteOf } from "@/lib/colors";

function ColorDot({ hex, label }: { hex: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-base font-semibold">
      <span
        aria-hidden="true"
        className="h-5 w-5 flex-none rounded-full border border-black/15"
        style={{ background: hex }}
      />
      <span className="sr-only">{label} </span>
      {hex.toUpperCase()}
    </span>
  );
}

export type LockPart = "task" | "platform" | "rules";
export type Locks = Record<LockPart, boolean>;
export const NO_LOCKS: Locks = { task: false, platform: false, rules: false };

function LockButton({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-no-capture="true"
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`flex h-9 w-9 flex-none items-center justify-center rounded-lg transition-colors ${
        on ? "bg-ink text-white" : "text-muted hover:bg-wash hover:text-fg"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d={on ? "M8 11V7a4 4 0 0 1 8 0v4" : "M8 11V7a4 4 0 0 1 7.5-1.9"} />
      </svg>
    </button>
  );
}

export default function BriefCard({
  brief,
  lang,
  locks,
  onToggleLock,
}: {
  brief: Brief;
  lang: Lang;
  locks?: Locks;
  onToggleLock?: (part: LockPart) => void;
}) {
  const t = ui[lang];
  const text = briefText(brief, lang);
  const lock = (part: LockPart, name: string) =>
    locks && onToggleLock ? (
      <LockButton
        on={locks[part]}
        label={locks[part] ? t.unlockPart(name) : t.lockPart(name)}
        onClick={() => onToggleLock(part)}
      />
    ) : null;
  const rows: [string, string, ReactNode][] = [
    [t.whoFor, text.audience, null],
    [t.look, text.style, null],
    [t.lives, text.industry, null],
    [t.builtFor, text.platform, lock("platform", t.lockPlatform)],
    [t.scopeLabel, t.scopes[brief.scope], null],
    [t.systemLabel, brief.system === NO_SYSTEM ? t.noSystem : SYSTEMS[brief.system].name, null],
  ];
  const pal = brief.primary && brief.harmony ? paletteOf(brief.primary, brief.harmony) : null;
  const rules = text.constraints;

  return (
    <article className="rounded-2xl border border-line bg-paper p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="mr-auto">
          {t.ticket} {brief.id}
        </span>
        {brief.daily && (
          <span className="rounded-full bg-natuna-soft px-2.5 py-0.5 font-semibold text-natuna-deep">
            {dailyTag(brief.daily)}
          </span>
        )}
        {brief.crazy ? (
          <span className="rounded-full bg-ember/10 px-2.5 py-0.5 font-semibold text-ember">
            {t.crazy}
          </span>
        ) : (
          <span className="rounded-full bg-wash px-2.5 py-0.5 font-semibold text-fg">
            {t.levels[brief.level]}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-start gap-2">
        <h2 className="min-w-0 flex-1 text-2xl leading-tight font-bold break-words text-balance sm:text-3xl">
          {text.task}
        </h2>
        {lock("task", t.lockTask)}
      </div>

      <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
        {rows.map(([label, value, action]) => (
          <div key={label} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 text-lg font-semibold">{value}</dd>
            </div>
            {action}
          </div>
        ))}
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">{t.colorLabel}</dt>
          <dd className="mt-1 text-lg font-semibold">
            {pal ? (
              <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <ColorDot hex={pal.primary} label={t.primaryLabel} />
                <ColorDot hex={pal.secondary} label={t.secondaryLabel} />
                <span className="text-sm font-normal text-muted">
                  {t.harmonies[pal.harmony]}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-normal text-muted">
                  <span aria-hidden="true" className="h-5 w-5 rounded-full border border-black/15" style={{ background: pal.light }} />
                  <span aria-hidden="true" className="h-5 w-5 rounded-full border border-black/15" style={{ background: pal.dark }} />
                  {t.tertiaryNote}
                </span>
              </span>
            ) : (
              t.freeColor
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-8 flex items-start gap-2 rounded-lg bg-wash px-5 py-4">
        <div className="min-w-0 flex-1">
          <span className="block text-sm text-muted">
            {rules.length > 1 ? t.rules : t.rule}
          </span>
          {rules.length === 0 ? (
            <span className="mt-1 block text-lg font-semibold">{t.noRule}</span>
          ) : rules.length === 1 ? (
            <span className="mt-1 block text-lg font-semibold">{rules[0]}</span>
          ) : (
            <ol className="mt-1 flex list-decimal flex-col gap-1 pl-6 text-lg font-semibold">
              {rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          )}
        </div>
        {rules.length > 0 && lock("rules", t.lockRules)}
      </div>
    </article>
  );
}
