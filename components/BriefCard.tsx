import { briefText, type Brief } from "@/lib/generate";
import { ui, type Lang } from "@/lib/i18n";

export default function BriefCard({ brief, lang }: { brief: Brief; lang: Lang }) {
  const t = ui[lang];
  const text = briefText(brief, lang);
  const rows: [string, string][] = [
    [t.whoFor, text.audience],
    [t.look, text.style],
    [t.lives, text.industry],
    [t.builtFor, text.platform],
  ];
  return (
    <article className="rounded-2xl border border-line bg-paper p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {t.ticket} {brief.id}
        </span>
        {brief.crazy && (
          <span className="rounded-full bg-ember/10 px-2.5 py-0.5 font-semibold text-ember">
            {t.crazy}
          </span>
        )}
      </div>

      <h2 className="mt-3 text-2xl leading-tight font-bold break-words text-balance sm:text-3xl">
        {text.task}
      </h2>

      <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 rounded-lg bg-wash px-5 py-4">
        <span className="block text-sm text-muted">{t.rule}</span>
        <span className="mt-1 block text-lg font-semibold">{text.constraint}</span>
      </div>
    </article>
  );
}
