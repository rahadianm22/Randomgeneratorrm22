import { GENTLE_CONSTRAINTS, GENTLE_PLATFORMS, pools } from "./pools";
import { poolsId } from "./pools.id";
import { ui, type Lang } from "./i18n";

// A brief stores indices into the pools, not text, so the same brief can be
// shown in English or Indonesian at any time. task, industry and audience
// always share one index: they describe the same app.
export type Level = "easy" | "normal" | "hard" | "crazy";
export const LEVELS: Level[] = ["easy", "normal", "hard", "crazy"];

export type Brief = {
  id: string;
  task: number;
  industry: number;
  style: number;
  // Rules the design must follow: none (easy), one, or two (hard).
  constraints: number[];
  audience: number;
  platform: number;
  level: Level;
  // Same as level === "crazy"; kept because history groups by it.
  crazy: boolean;
  // Date key (YYYY-MM-DD) when this is a daily challenge.
  daily?: string;
  createdAt: number;
  // Progress the user adds after drawing the ticket.
  done?: boolean;
  doneAt?: number;
  pinned?: boolean;
  note?: string;
};

export type BriefText = {
  task: string;
  industry: string;
  style: string;
  constraints: string[];
  audience: string;
  platform: string;
};

// Lowercase only the first letter, so acronyms like ATM or PIN survive.
const lcFirst = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// Platforms that make sense for each task, in the same order as pools.tasks.
// 0 mobile, 1 website, 2 dashboard, 3 tablet, 4 kiosk, 5 smartwatch, 6 smart TV.
// A task is never drawn on a platform that is not listed for it.
const TASK_PLATFORMS: number[][] = [
  [0, 1, 3, 4, 6], // ordering food
  [0, 1, 3], // booking a weekend trip
  [0, 1, 2, 3, 5], // learning a language
  [0, 1, 2, 3, 4], // seeing a doctor
  [0, 1, 2, 3, 5, 6], // fitness routine
  [0, 1, 5], // getting a ride
  [0, 1, 3, 4], // event tickets
  [0, 1, 2, 3, 6], // online course
  [0, 1, 3], // adopting a pet
  [0, 1, 2, 3], // selling second-hand
  [0, 1, 2, 3], // planning meals
  [0, 1, 3, 5, 6], // meditation
  [0, 1, 2, 3], // finding a job
  [0, 1, 2, 3], // volunteering
  [0, 1, 3, 4], // reserving a table
  [0, 1, 3, 4], // renting a car
  [0, 1, 2, 3], // fixing something at home
  [0, 1, 2, 3, 5], // plant care
  [0, 1, 2, 3, 4], // sending a parcel
  [0, 1, 3, 4, 6], // buying clothes
  [0, 1, 3, 5, 6], // podcast
  [0, 1, 2, 3, 4], // borrowing a book
  [0, 1, 2, 3, 4], // booking a desk
  [0, 1, 2, 3], // small wedding
  [0, 1, 2, 3, 5, 6], // smart home
  [0, 1, 3, 6], // photo book
  [0, 1, 5], // shared bike
  [0, 1, 2, 3], // community group
];

// Constraints that only make sense on some platforms, as
// constraint index -> allowed platform indices. Platforms:
// 0 mobile, 1 website, 2 dashboard, 3 tablet, 4 kiosk, 5 smartwatch, 6 smart TV.
const CONSTRAINT_PLATFORMS: Record<number, number[]> = {
  2: [0, 1], // narrow phone screen
  8: [1, 2], // usable without a mouse: only where a mouse is normal
  12: [0, 1, 2, 3, 4, 5], // swiping or dragging: not with a TV remote
  18: [0, 1, 2, 3, 4, 5], // one thing you can tap: not with a TV remote
};

const fits = (constraint: number, platform: number) =>
  CONSTRAINT_PLATFORMS[constraint]?.includes(platform) ?? true;

let counter = 0;
const nextId = () => String(++counter).padStart(3, "0");

export const HISTORY_LIMIT = 24;
export const NOTE_LIMIT = 2000;

// Pinned tickets always stay; only the newest unpinned ones count to the limit.
export function trimLog(log: Brief[]): Brief[] {
  let unpinned = 0;
  return log.filter((b) => b.pinned || ++unpinned <= HISTORY_LIMIT);
}

export const keyOf = (b: Brief) => `${b.id}-${b.createdAt}`;
export const sameBrief = (a: Brief, b: Brief) => keyOf(a) === keyOf(b);

const inRange = (v: unknown, len: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v < len;

// Rebuilds a saved history from storage. Anything that no longer fits the
// pools (edited or old data) is dropped, and the ticket counter carries on
// from the highest saved number so ids never repeat after a refresh.
// Older saves had one `constraint` number and no level; they are upgraded.
export function restoreLog(raw: unknown): Brief[] {
  if (!Array.isArray(raw)) return [];
  const out: Brief[] = [];
  for (const b of raw) {
    if (!b || typeof b !== "object") continue;
    const rules: unknown = Array.isArray(b.constraints)
      ? b.constraints
      : typeof b.constraint === "number"
        ? [b.constraint]
        : null;
    if (
      typeof b.id !== "string" ||
      typeof b.createdAt !== "number" ||
      !inRange(b.task, pools.tasks.length) ||
      !inRange(b.style, pools.styles.length) ||
      !inRange(b.platform, pools.platforms.length) ||
      !Array.isArray(rules) ||
      rules.length > 2 ||
      !rules.every((c) => inRange(c, pools.constraints.length))
    )
      continue;
    const level: Level = LEVELS.includes(b.level)
      ? b.level
      : b.crazy === true
        ? "crazy"
        : "normal";
    out.push({
      id: b.id,
      task: b.task,
      industry: b.task,
      audience: b.task,
      style: b.style,
      constraints: rules as number[],
      platform: b.platform,
      level,
      crazy: level === "crazy",
      daily: typeof b.daily === "string" ? b.daily : undefined,
      createdAt: b.createdAt,
      done: b.done === true,
      doneAt: typeof b.doneAt === "number" ? b.doneAt : undefined,
      pinned: b.pinned === true,
      note: typeof b.note === "string" ? b.note.slice(0, NOTE_LIMIT) : "",
    });
  }
  counter = Math.max(counter, ...out.map((b) => Number(b.id) || 0));
  return out;
}

// ---------- drawing ----------

const RULE_COUNT: Record<Level, number> = { easy: 0, normal: 1, hard: 2, crazy: 1 };

// Categories repeat across tasks, so the filter works on unique names. The
// English name is the key; the label comes from the chosen language.
export const CATEGORIES: string[] = [...new Set(pools.industries)];

export type DrawRequest = {
  level: Level;
  // Empty or missing means "any".
  platforms?: number[];
  categories?: string[];
  // Parts kept from the current ticket. Locks win over the filters.
  lock?: { task?: number; platform?: number; constraints?: number[] };
  // Seeded random for the daily challenge; Math.random otherwise.
  random?: () => number;
  // Build without using up a ticket number (for previews).
  preview?: boolean;
};

// Returns null when no ticket fits the request (filters too narrow).
export function drawBrief(req: DrawRequest): Brief | null {
  const rand = req.random ?? Math.random;
  const pick = <T,>(list: T[]): T => list[Math.floor(rand() * list.length)];
  const crazy = req.level === "crazy";
  const lock = req.lock ?? {};
  const lockedRules = lock.constraints;
  const every = range(pools.platforms.length);
  const levelPlatforms = crazy ? every : range(GENTLE_PLATFORMS);
  const wanted = req.platforms?.length
    ? levelPlatforms.filter((p) => req.platforms!.includes(p))
    : levelPlatforms;
  const rulesFit = (p: number) => !lockedRules || lockedRules.every((c) => fits(c, p));
  const taskPlatforms = (task: number) => TASK_PLATFORMS[task] ?? every;
  const platformsFor = (task: number) =>
    lock.platform !== undefined
      ? taskPlatforms(task).includes(lock.platform)
        ? [lock.platform]
        : []
      : taskPlatforms(task).filter((p) => wanted.includes(p) && rulesFit(p));
  const categoryOk = (task: number) =>
    !req.categories?.length || req.categories.includes(pools.industries[task]);

  const tasks =
    lock.task !== undefined
      ? [lock.task]
      : range(pools.tasks.length).filter(
          (task) => categoryOk(task) && platformsFor(task).length > 0,
        );
  if (tasks.length === 0) return null;
  const task = pick(tasks);

  let platformChoices = platformsFor(task);
  if (platformChoices.length === 0) {
    // Only reachable with a locked task: keep the lock, loosen the filter.
    platformChoices =
      lock.platform !== undefined
        ? [lock.platform]
        : taskPlatforms(task).filter((p) => levelPlatforms.includes(p) && rulesFit(p));
    if (platformChoices.length === 0) platformChoices = taskPlatforms(task);
  }
  const platform = pick(platformChoices);

  let constraints: number[];
  if (lockedRules) {
    constraints = [...lockedRules];
  } else {
    const pool = range(crazy ? pools.constraints.length : GENTLE_CONSTRAINTS).filter(
      (c) => fits(c, platform),
    );
    constraints = [];
    for (let n = 0; n < RULE_COUNT[req.level] && pool.length > 0; n++) {
      const c = pick(pool);
      constraints.push(c);
      pool.splice(pool.indexOf(c), 1);
    }
  }

  return {
    id: req.preview ? "000" : nextId(),
    task,
    industry: task,
    audience: task,
    style: pick(range(pools.styles.length)),
    constraints,
    platform,
    level: req.level,
    crazy,
    createdAt: Date.now(),
  };
}

// Counts the tickets a set of filters can still produce (0 = nothing fits).
export function countMatches(req: Omit<DrawRequest, "lock" | "random">): number {
  const crazy = req.level === "crazy";
  const levelPlatforms = crazy ? range(pools.platforms.length) : range(GENTLE_PLATFORMS);
  const wanted = req.platforms?.length
    ? levelPlatforms.filter((p) => req.platforms!.includes(p))
    : levelPlatforms;
  return range(pools.tasks.length).filter(
    (task) =>
      (!req.categories?.length || req.categories.includes(pools.industries[task])) &&
      (TASK_PLATFORMS[task] ?? []).some((p) => wanted.includes(p)),
  ).length;
}

// ---------- daily challenge ----------

// Day 1 of the daily challenge. Days are counted in Jakarta time so everyone
// in Indonesia flips to the new ticket at the same midnight.
const DAILY_START = "2026-12-01";

export function todayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function dailyNumber(key: string): number {
  const day = (k: string) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  return Math.round((day(key) - day(DAILY_START)) / 86_400_000) + 1;
}

// Small seeded generator (mulberry32) so the same date gives the same ticket.
function seeded(text: string): () => number {
  let a = 0;
  for (const ch of text) a = (Math.imul(a ^ ch.charCodeAt(0), 2654435761) + 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawDaily(key: string, numbered = true): Brief {
  const brief = drawBrief({
    level: "normal",
    random: seeded(`daily-${key}`),
    preview: !numbered,
  })!;
  return { ...brief, daily: key };
}

// ---------- share links ----------

const LEVEL_CODE: Record<Level, string> = { easy: "e", normal: "n", hard: "h", crazy: "c" };

// task.platform.rules.level.style[.daily], e.g. "12.3.0-5.h.0"
export function encodeBrief(b: Brief): string {
  const parts = [
    b.task,
    b.platform,
    b.constraints.length ? b.constraints.join("-") : "x",
    LEVEL_CODE[b.level],
    b.style,
  ].map(String);
  if (b.daily) parts.push(b.daily.replaceAll("-", ""));
  return parts.join(".");
}

export function decodeBrief(code: string): Brief | null {
  const [task, platform, rules, level, style, daily] = code.split(".");
  const lvl = LEVELS.find((l) => LEVEL_CODE[l] === level);
  const constraints = rules === "x" ? [] : (rules ?? "").split("-").map(Number);
  const dailyKey =
    daily && /^\d{8}$/.test(daily)
      ? `${daily.slice(0, 4)}-${daily.slice(4, 6)}-${daily.slice(6, 8)}`
      : undefined;
  const restored = restoreLog([
    {
      id: "000",
      createdAt: 0,
      task: Number(task),
      platform: Number(platform),
      style: Number(style),
      constraints,
      level: lvl,
      daily: dailyKey,
    },
  ])[0];
  if (!restored || !lvl) return null;
  return { ...restored, id: nextId(), createdAt: Date.now(), done: false, pinned: false, note: "" };
}

export const dailyTag = (key: string) => `#RandomGeneratorDay${dailyNumber(key)}`;

export function briefText(b: Brief, lang: Lang): BriefText {
  const p = lang === "id" ? poolsId : pools;
  return {
    task: p.tasks[b.task],
    industry: p.industries[b.industry],
    style: p.styles[b.style],
    constraints: b.constraints.map((c) => p.constraints[c]),
    audience: p.audiences[b.audience],
    platform: p.platforms[b.platform],
  };
}

// "a" / "a dan b" for sentences.
const joinRules = (rules: string[], lang: Lang) =>
  rules.map(lcFirst).join(lang === "id" ? " dan " : " and ");

function ruleLine(b: Brief, t: BriefText, lang: Lang): string {
  const id = lang === "id";
  const n = t.constraints.length;
  const label = id
    ? "Aturan yang tidak boleh dilanggar"
    : n > 1
      ? "Rules you cannot break"
      : "The rule you cannot break";
  const rules =
    n === 0
      ? id
        ? "Tidak ada. Fokus ke alur yang rapi dan mudah dipakai"
        : "None. Focus on a clean flow that is easy to use"
      : n === 1
        ? t.constraints[0]
        : "\n" + t.constraints.map((r, i) => `${i + 1}. ${r}`).join("\n");
  const mode = !b.crazy
    ? ""
    : id
      ? "\n**Mode:** Mode gila. Dorong lebih jauh dari batas nyamanmu"
      : "\n**Mode:** Go Crazy. Push it further than feels comfortable";
  return `**${label}:** ${rules}${mode}`;
}

export function buildPrompt(b: Brief, lang: Lang): string {
  const t = briefText(b, lang);
  const rule = ruleLine(b, t, lang);
  const hasRule = t.constraints.length > 0;
  if (lang === "id") {
    return `# Brief desain

**Yang perlu didesain:** Seluruh alur dari awal sampai akhir: ${t.task}
**Kategori dan platform:** ${t.industry}, ${t.platform}
**Pengguna:** ${t.audience}
**Tampilan:** ${t.style}
${rule}

## Yang perlu diserahkan

1. Semua layar dalam alur, berurutan dari pertama kali dibuka sampai langkah terakhir. Sertakan tampilan untuk saat layar sedang memuat, ada yang gagal, masih kosong, atau sudah berhasil, di bagian yang memang membutuhkannya.
2. Penjelasan singkat: apa yang ingin dicapai pengguna di tiap tahap, apa yang didahulukan, dan apa yang sengaja dihilangkan.
3. Daftar warna, ukuran teks, dan jarak yang dipakai, supaya orang lain bisa membangunnya kembali.

## Ketentuan

${hasRule ? "- Patuhi aturan di atas pada setiap layar. Kalau bertentangan dengan kebiasaan umum, tinggalkan kebiasaan itu.\n" : ""}- Alurnya harus utuh: pengguna bisa pindah dari satu layar ke layar berikutnya tanpa ada langkah yang loncat.
- Pakai teks yang sungguhan, bukan teks pengisi atau label sementara.
- Semua elemen yang bisa diklik harus jelas terlihat saat sedang dipilih.
- Beri nama sesuai bahasa yang dipakai pengguna sehari-hari, bukan istilah teknis pembuatnya.`;
  }
  return `# Design brief

**What to design:** The whole flow, start to finish: ${t.task}
**Category and platform:** ${t.industry}, ${t.platform}
**Who uses it:** ${t.audience}
**How it should look:** ${t.style}
${rule}

## What to hand back

1. Every screen of the flow, in order, from the first time it is opened to the last step. Include what the screen looks like while loading, when something goes wrong, when it is empty, and when it is done, wherever the flow needs them.
2. A short explanation: what the person is trying to do at each stage, what each screen puts first, and what you chose to leave out.
3. A list of the colours, text sizes, and spacing you used, so someone else could rebuild it.

## Rules

${hasRule ? "- Follow the rules above on every screen. If they clash with the usual way of doing things, break the usual way.\n" : ""}- The flow must hold together: a person can move from each screen to the next with no missing step.
- Write real words. No filler text, no placeholder labels.
- Anything a person can click must clearly show when it is selected.
- Name things the way the person using it would say them, not the way it was built.`;
}

export type PRD = {
  context: string;
  goal: string;
  users: string;
  requirements: string[];
  success: string;
  outOfScope: string[];
};

export function buildPRD(b: Brief, lang: Lang): PRD {
  const t = briefText(b, lang);
  if (lang === "id") {
    return {
      context: `Rancang seluruh alur ${lcFirst(t.task)}, untuk ${lcFirst(t.platform)} di kategori ${lcFirst(t.industry)}. Ini hanya latihan, tetapi anggap aturan dan penggunanya nyata. Tantangannya: mendesain dengan baik di dalam batasan yang tidak kamu pilih sendiri.`,
      goal: `Membantu ${lcFirst(t.audience)} berjalan dari awal sampai akhir tanpa perlu meminta bantuan atau mengulang dari awal.`,
      users: `${t.audience}. Rancang sesuai apa yang benar-benar mereka ketahui. Jangan berasumsi mereka sudah terbiasa dengan aplikasi seperti ini.`,
      requirements: [
        "Rancang alur lengkap, layar demi layar dan berurutan, dari pertama kali dibuka sampai langkah terakhir.",
        "Tampilkan juga saat layar sedang memuat, ada yang gagal, masih kosong, atau sudah berhasil, di bagian yang memang membutuhkannya.",
        `Tampilan harus seperti ini: ${lcFirst(t.style)}.`,
        t.constraints.length
          ? `Patuhi ${t.constraints.length > 1 ? "kedua aturan" : "aturan"} berikut di setiap layar, walaupun bertentangan dengan kebiasaan umum: ${joinRules(t.constraints, lang)}.`
          : "Tidak ada aturan khusus. Fokus ke alur yang rapi, jelas, dan mudah dipakai.",
      ],
      success:
        "Orang yang melihatnya bisa mengikuti alur dari layar pertama sampai terakhir tanpa penjelasan, dan jelas terlihat bahwa aturannya dipatuhi di setiap layar.",
      outOfScope: [
        "Layar lain di luar alur ini",
        "Cara kerja di balik layar dan asal datanya",
        b.crazy
          ? "Bermain aman: aturan di atas memang sengaja dibuat tidak nyaman"
          : "Kejadian langka di luar keadaan yang diminta di atas",
      ],
    };
  }
  return {
    context: `Design the whole flow of ${lcFirst(t.task)}, as a ${lcFirst(t.platform)} in the ${lcFirst(t.industry)} category. This is practice, but treat the rule and the people using it as real. The point is designing well inside a limit you did not choose.`,
    goal: `Let ${lcFirst(t.audience)} get from the first screen to the last without asking for help or having to start over.`,
    users: `${t.audience}. Design for what this group actually knows. Do not assume they have used anything like it before.`,
    requirements: [
      "Design the complete flow, screen by screen and in order, from the first time it is opened to the final step.",
      "Also show what the screen looks like while loading, when something goes wrong, when it is empty, and when it is done, wherever the flow needs them.",
      `Make it look like this: ${lcFirst(t.style)}.`,
      t.constraints.length
        ? `Follow ${t.constraints.length > 1 ? "both rules" : "the rule"} on every screen, even where it clashes with the usual way: ${joinRules(t.constraints, lang)}.`
        : "No special rule. Focus on a flow that is clean, clear, and easy to use.",
    ],
    success:
      "Someone looking at it can follow the flow from the first screen to the last without any explanation, and can see the rule was really followed on every screen.",
    outOfScope: [
      "Any screen that is not part of this flow",
      "How it works behind the scenes, and where the data comes from",
      b.crazy
        ? "Playing it safe: the rule above is meant to be uncomfortable"
        : "Rare situations beyond the ones asked for above",
    ],
  };
}

// One markdown file: the ticket, the full brief, then the ready-to-paste prompt.
export function buildDesignMd(b: Brief, lang: Lang): string {
  const t = ui[lang];
  const x = briefText(b, lang);
  const prd = buildPRD(b, lang);
  const bullets = (items: string[]) => items.map((r) => `- ${r}`).join("\n");
  const ticket = [
    `- **${t.whatDesign}:** ${x.task}`,
    `- **${t.lives}:** ${x.industry}`,
    `- **${t.builtFor}:** ${x.platform}`,
    `- **${t.whoFor}:** ${x.audience}`,
    `- **${t.look}:** ${x.style}`,
    x.constraints.length > 1
      ? `- **${t.rules}:**\n${x.constraints.map((r, i) => `  ${i + 1}. ${r}`).join("\n")}`
      : `- **${t.rule}:** ${x.constraints[0] ?? t.noRule}`,
    `- **${t.levelLabel}:** ${t.levels[b.level]}`,
    ...(b.daily ? [`- **${t.dailyTitle}:** ${dailyTag(b.daily)}`] : []),
  ].join("\n");
  // Push the prompt's own headings two levels down so it nests under section 3.
  const prompt = buildPrompt(b, lang).replace(/^(#+) /gm, "##$1 ");

  return `# Design ${t.brief} ${b.id}

## 1. ${t.mdTicket}

${ticket}

## 2. ${t.fullBrief}

### ${t.situation}
${prd.context}

### ${t.point}
${prd.goal}

### ${t.whoUses}
${prd.users}

### ${t.whatToDo}
${bullets(prd.requirements)}

### ${t.rightIf}
${prd.success}

### ${t.skip}
${bullets(prd.outOfScope)}

## 3. ${t.mdPrompt}

${prompt}
`;
}
