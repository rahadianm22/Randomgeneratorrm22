import { GENTLE_CONSTRAINTS, GENTLE_PLATFORMS, pools } from "./pools";
import { poolsId } from "./pools.id";
import { ui, type Lang } from "./i18n";
import {
  NO_SYSTEM,
  SCOPES,
  SYSTEMS,
  systemFits,
  type Scope,
  type SystemChoice,
} from "./systems";
import {
  HARMONIES,
  HARMONY_CODE,
  PRIMARIES,
  colorName,
  isHex,
  paletteOf,
  type ColorChoice,
  type Harmony,
  type HarmonyChoice,
} from "./colors";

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
  // How much to design: one hero screen, a short flow, or the full flow.
  scope: Scope;
  // Index into SYSTEMS, or NO_SYSTEM (-1) to design your own.
  system: number;
  // Primary colour (hex) and the harmony rule for the secondary. No primary
  // means the designer chooses the colours.
  primary?: string;
  harmony?: Harmony;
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
  [0, 1, 3], // opening a digital wedding invitation
  [0, 1, 2, 3], // making a digital wedding invitation
  [0, 1, 3], // digital wedding gift
  [0, 3, 4], // guest check-in at the venue
  [1, 2, 3], // running a wedding as an organiser
  [0, 1, 3, 6], // watching a wedding from far away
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
    const system =
      typeof b.system === "number" && (b.system === NO_SYSTEM || inRange(b.system, SYSTEMS.length))
        ? b.system
        : NO_SYSTEM;
    out.push({
      id: b.id,
      task: b.task,
      industry: b.task,
      audience: b.task,
      style: b.style,
      constraints: rules as number[],
      platform: b.platform,
      level,
      scope: SCOPES.includes(b.scope) ? b.scope : "full",
      system,
      ...(isHex(b.primary)
        ? { primary: b.primary, harmony: HARMONIES.includes(b.harmony) ? b.harmony : "complementary" }
        : {}),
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
  scope?: Scope;
  // Missing means no system.
  system?: SystemChoice;
  // Missing means the designer picks the colours.
  primary?: ColorChoice;
  harmony?: HarmonyChoice;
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
  const choice = req.system ?? NO_SYSTEM;
  // A fixed system narrows the platforms. "random" allows every platform and
  // falls back to no system where none fits (smartwatch, smart TV).
  const systemOk = (p: number) => choice === "random" || systemFits(choice, p);
  const rulesFit = (p: number) =>
    systemOk(p) && (!lockedRules || lockedRules.every((c) => fits(c, p)));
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

  const fitting = SYSTEMS.map((_, i) => i).filter((i) => systemFits(i, platform));
  const system =
    choice === "random"
      ? fitting.length
        ? pick(fitting)
        : NO_SYSTEM
      : systemFits(choice, platform)
        ? choice
        : NO_SYSTEM;

  const primaryChoice = req.primary ?? "free";
  const primary =
    primaryChoice === "random"
      ? pick(PRIMARIES).hex
      : isHex(primaryChoice)
        ? primaryChoice
        : undefined;
  const harmony: Harmony | undefined = primary
    ? !req.harmony || req.harmony === "random"
      ? pick(HARMONIES)
      : req.harmony
    : undefined;

  return {
    id: req.preview ? "000" : nextId(),
    task,
    industry: task,
    audience: task,
    style: pick(range(pools.styles.length)),
    constraints,
    platform,
    level: req.level,
    scope: req.scope ?? "full",
    system,
    ...(primary ? { primary, harmony } : {}),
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
  const choice = req.system ?? NO_SYSTEM;
  const usable = wanted.filter((p) => choice === "random" || systemFits(choice, p));
  return range(pools.tasks.length).filter(
    (task) =>
      (!req.categories?.length || req.categories.includes(pools.industries[task])) &&
      (TASK_PLATFORMS[task] ?? []).some((p) => usable.includes(p)),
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

const SCOPE_CODE: Record<Scope, string> = { shot: "s", key: "k", full: "f" };

// task.platform.rules.level.style.scope.system.colour[.daily], e.g.
// "12.3.0-5.h.0.k.2.015099c". Colour is "x" or the primary hex plus a harmony
// letter. Older links end at style or at system, optionally followed by daily.
export function encodeBrief(b: Brief): string {
  const parts = [
    b.task,
    b.platform,
    b.constraints.length ? b.constraints.join("-") : "x",
    LEVEL_CODE[b.level],
    b.style,
    SCOPE_CODE[b.scope],
    b.system === NO_SYSTEM ? "x" : b.system,
    b.primary && b.harmony ? b.primary.slice(1) + HARMONY_CODE[b.harmony] : "x",
  ].map(String);
  if (b.daily) parts.push(b.daily.replaceAll("-", ""));
  return parts.join(".");
}

export function decodeBrief(code: string): Brief | null {
  const all = code.split(".");
  const [task, platform, rules, level, style] = all;
  const old = all.length <= 6;
  const isDaily = (v?: string) => !!v && /^\d{8}$/.test(v);
  // Without the colour part, the 8th part (if any) is the daily date.
  const hasColor = !old && all.length > 7 && !isDaily(all[7]);
  const daily = old ? all[5] : all[hasColor ? 8 : 7];
  const colorCode = hasColor ? all[7] : "x";
  const colorMatch = /^([0-9a-f]{6})([a-z])$/.exec(colorCode);
  const harmony = colorMatch
    ? HARMONIES.find((h) => HARMONY_CODE[h] === colorMatch[2])
    : undefined;
  if (colorCode !== "x" && !harmony) return null;
  const scope = old ? "full" : SCOPES.find((x) => SCOPE_CODE[x] === all[5]);
  const system = old || all[6] === "x" ? NO_SYSTEM : Number(all[6]);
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
      scope,
      system,
      primary: colorMatch ? `#${colorMatch[1]}` : undefined,
      harmony,
      daily: dailyKey,
    },
  ])[0];
  if (!restored || !lvl || !scope || restored.system !== system) return null;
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

// Colour lines for the brief. Empty when the designer picks the colours.
export function colorWords(b: Brief, lang: Lang): { line: string; rule: string } {
  if (!b.primary || !b.harmony) return { line: "", rule: "" };
  const t = ui[lang];
  const pal = paletteOf(b.primary, b.harmony);
  const sys = b.system === NO_SYSTEM ? null : SYSTEMS[b.system];
  const rule = t.harmonies[b.harmony].toLowerCase();
  if (lang === "id") {
    return {
      line: [
        "**Warna:**",
        `- Utama: ${colorName(pal.primary, lang)} ${pal.primary}`,
        `- Kedua: ${colorName(pal.secondary, lang)} ${pal.secondary} (${rule} dari warna utama)`,
        `- Ketiga: terang ${pal.light} untuk latar, gelap ${pal.dark} untuk teks`,
      ].join("\n"),
      rule: `Pakai warna utama untuk aksi dan bagian terpenting, warna kedua sebagai aksen secukupnya, dan warna terang/gelap untuk latar dan teks. Boleh memakai versi yang lebih muda atau lebih tua dari warna-warna ini, tetapi jangan menambah warna lain kecuali untuk pesan gagal atau berhasil. Teks harus tetap mudah dibaca di atas setiap warna.${sys ? ` Ganti warna bawaan ${sys.name} dengan palet ini.` : ""}`,
    };
  }
  return {
    line: [
      "**Colours:**",
      `- Primary: ${colorName(pal.primary, lang)} ${pal.primary}`,
      `- Secondary: ${colorName(pal.secondary, lang)} ${pal.secondary} (${rule} to the primary)`,
      `- Tertiary: light ${pal.light} for backgrounds, dark ${pal.dark} for text`,
    ].join("\n"),
    rule: `Use the primary for actions and the most important parts, the secondary as a sparing accent, and the light and dark for backgrounds and text. Lighter or darker versions of these are fine, but add no other colour except for error and success messages. Text must stay easy to read on every colour.${sys ? ` Replace the default ${sys.name} colours with this palette.` : ""}`,
  };
}

// Wording that changes with the scope and design system, in both languages.
function scopeWords(b: Brief, t: BriefText, lang: Lang) {
  const sys = b.system === NO_SYSTEM ? null : SYSTEMS[b.system];
  const task = lcFirst(t.task);
  // "Mobile" alone reads badly inside a sentence.
  const platform =
    b.platform === 0 ? (lang === "id" ? "aplikasi mobile" : "mobile app") : lcFirst(t.platform);
  if (lang === "id") {
    const what = {
      shot: `Satu layar terpenting dari: ${t.task}`,
      key: `Layar-layar utama dari: ${t.task}`,
      full: `Seluruh alur dari awal sampai akhir: ${t.task}`,
    }[b.scope];
    const deliver = {
      shot: [
        "Satu layar yang paling mewakili alur ini, dipoles sampai siap dipamerkan di portofolio. Pilih sendiri momen terpentingnya. Boleh ditampilkan di dalam mockup perangkat.",
        "Penjelasan singkat: kenapa layar ini yang dipilih, dan apa yang paling didahulukan di layar itu.",
      ],
      key: [
        "3 sampai 5 layar terpenting, berurutan, cukup untuk menunjukkan perjalanan pengguna dari awal sampai tujuannya tercapai. Layar pendukung lain tidak perlu.",
        "Penjelasan singkat: apa yang ingin dicapai pengguna di tiap layar, dan kenapa layar-layar ini yang dipilih.",
      ],
      full: [
        "Semua layar dalam alur, berurutan dari pertama kali dibuka sampai langkah terakhir. Sertakan tampilan untuk saat layar sedang memuat, ada yang gagal, masih kosong, atau sudah berhasil, di bagian yang memang membutuhkannya.",
        "Elemen yang dipakai berulang (tombol, kolom isian, kartu, daftar, dan sejenisnya) tampil seragam di semua layar, lengkap dengan keadaannya: biasa, disorot, ditekan, nonaktif, dan gagal.",
        "Satu bagian gaya dasar: warna, ukuran teks, jarak, dan sudut yang dipakai, dengan tampilan terang dan gelap.",
        "Penjelasan singkat: apa yang ingin dicapai pengguna di tiap tahap, apa yang didahulukan, dan apa yang sengaja dihilangkan.",
      ],
    }[b.scope];
    return {
      what,
      deliver: [
        ...deliver,
        ...(sys
          ? [`Daftar komponen ${sys.name} yang dipakai, dan apa saja yang kamu sesuaikan (misalnya warna utama).`]
          : b.scope === "full"
            ? []
            : ["Daftar warna, ukuran teks, dan jarak yang dipakai, supaya orang lain bisa membangunnya kembali."]),
      ],
      flowRule:
        b.scope === "shot"
          ? "Layarnya harus terasa nyata: isi dengan data dan keadaan yang masuk akal, bukan layar kosong yang terlalu rapi."
          : b.scope === "full"
            ? "Alurnya harus utuh: pengguna bisa pindah dari satu layar ke layar berikutnya tanpa ada langkah yang loncat. Pakai hanya font, ikon, dan gambar yang lisensinya boleh dipakai untuk produk komersial."
            : "Alurnya harus utuh: pengguna bisa pindah dari satu layar ke layar berikutnya tanpa ada langkah yang loncat.",
      systemLine: sys
        ? [
            `**Sistem desain / library:** ${sys.name} (${sys.url})`,
            sys.llms ? `**Baca dulu daftar komponennya:** ${sys.llms}` : "",
            sys.mcp
              ? `**Kalau AI-mu bisa memakai MCP:** sambungkan ke ${sys.mcp} supaya komponennya bisa diambil langsung`
              : "",
          ]
            .filter(Boolean)
            .join("\n")
        : "",
      systemRule: sys
        ? `Pakai komponen dan gaya dari ${sys.name} sebanyak mungkin. Kalau komponen yang dibutuhkan tidak ada, buat sendiri dengan gaya yang sama, dan jangan dicampur dengan library lain.`
        : "",
      context: {
        shot: `Rancang satu layar terpenting dari ${task}, untuk ${platform} di kategori ${lcFirst(t.industry)}. Layar ini untuk dipamerkan, jadi buat sebagus mungkin, tetapi tetap anggap aturan dan penggunanya nyata.`,
        key: `Rancang layar-layar utama dari ${task}, untuk ${platform} di kategori ${lcFirst(t.industry)}. Ini hanya latihan, tetapi anggap aturan dan penggunanya nyata. Tantangannya: memilih layar yang paling penting dan mendesainnya dengan baik.`,
        full: `Rancang seluruh alur ${task}, untuk ${platform} di kategori ${lcFirst(t.industry)}, dengan standar UI kit komersial: lengkap, konsisten, dan bisa dipakai ulang. Anggap aturan dan penggunanya nyata. Tantangannya: mendesain dengan baik di dalam batasan yang tidak kamu pilih sendiri.`,
      }[b.scope],
      steps: {
        shot: [
          "Pilih satu momen terpenting dari alur ini, lalu rancang layarnya sampai detail.",
          "Isi layar dengan data dan teks yang masuk akal, seolah sedang dipakai sungguhan.",
        ],
        key: [
          "Pilih 3 sampai 5 layar terpenting, lalu rancang berurutan dari awal sampai tujuan pengguna tercapai.",
          "Pastikan perpindahan antar layar jelas, walaupun layar pendukung lain tidak ikut dirancang.",
        ],
        full: [
          "Rancang alur lengkap, layar demi layar dan berurutan, dari pertama kali dibuka sampai langkah terakhir.",
          "Tampilkan juga saat layar sedang memuat, ada yang gagal, masih kosong, atau sudah berhasil, di bagian yang memang membutuhkannya.",
          "Jaga standar UI kit komersial: elemen yang sama tampil seragam di semua layar, dengan gaya dasar yang jelas dan tampilan terang dan gelap.",
        ],
      }[b.scope],
      success: {
        shot: "Orang yang melihat layarnya langsung paham apa yang sedang terjadi dan apa yang harus dilakukan, dan jelas terlihat bahwa aturannya dipatuhi.",
        key: "Orang yang melihatnya bisa mengikuti perjalanan dari layar pertama sampai tujuan tercapai tanpa penjelasan, dan jelas terlihat bahwa aturannya dipatuhi di setiap layar.",
        full: "Orang yang melihatnya bisa mengikuti alur dari layar pertama sampai terakhir tanpa penjelasan, aturannya jelas dipatuhi di setiap layar, dan elemen-elemennya cukup konsisten untuk dipakai ulang di proyek lain tanpa dirapikan lagi.",
      }[b.scope],
      skipFirst: {
        shot: "Layar lain selain layar yang dipilih",
        key: "Layar pendukung dan keadaan seperti memuat atau gagal",
        full: "Layar lain di luar alur ini, dan kode untuk membangunnya: cukup file desainnya",
      }[b.scope],
    };
  }
  const what = {
    shot: `The single most important screen of: ${t.task}`,
    key: `The key screens of: ${t.task}`,
    full: `The whole flow, start to finish: ${t.task}`,
  }[b.scope];
  const deliver = {
    shot: [
      "One screen that best represents this flow, polished until it is ready for a portfolio. Choose the key moment yourself. A device mockup is fine.",
      "A short explanation: why you chose this screen, and what it puts first.",
    ],
    key: [
      "The 3 to 5 most important screens, in order, enough to show the journey from the start until the goal is reached. No other supporting screens.",
      "A short explanation: what the person is trying to do on each screen, and why you chose these screens.",
    ],
    full: [
      "Every screen of the flow, in order, from the first time it is opened to the last step. Include what the screen looks like while loading, when something goes wrong, when it is empty, and when it is done, wherever the flow needs them.",
      "Elements used more than once (buttons, inputs, cards, lists, and the like) look the same on every screen, with their states: default, hover, pressed, disabled, and error.",
      "One foundations section: the colours, text sizes, spacing, and corner radius used, with a light and a dark look.",
      "A short explanation: what the person is trying to do at each stage, what each screen puts first, and what you chose to leave out.",
    ],
  }[b.scope];
  return {
    what,
    deliver: [
      ...deliver,
      ...(sys
        ? [`A list of the ${sys.name} components you used, and what you adjusted (for example the main colour).`]
        : b.scope === "full"
          ? []
          : ["A list of the colours, text sizes, and spacing you used, so someone else could rebuild it."]),
    ],
    flowRule:
      b.scope === "shot"
        ? "The screen must feel real: fill it with believable data and states, not a too-tidy empty screen."
        : b.scope === "full"
          ? "The flow must hold together: a person can move from each screen to the next with no missing step. Use only fonts, icons, and images whose licence allows commercial products."
          : "The flow must hold together: a person can move from each screen to the next with no missing step.",
    systemLine: sys
      ? [
          `**Design system / library:** ${sys.name} (${sys.url})`,
          sys.llms ? `**Read its component list first:** ${sys.llms}` : "",
          sys.mcp
            ? `**If your AI can use MCP:** connect to ${sys.mcp} to pull the components directly`
            : "",
        ]
          .filter(Boolean)
          .join("\n")
      : "",
    systemRule: sys
      ? `Use components and styling from ${sys.name} as much as you can. If a component you need is missing, build it in the same style, and do not mix in another library.`
      : "",
    context: {
      shot: `Design the single most important screen of ${task}, as a ${platform} in the ${lcFirst(t.industry)} category. It is meant to be shown off, so make it as good as you can, but still treat the rule and the people using it as real.`,
      key: `Design the key screens of ${task}, as a ${platform} in the ${lcFirst(t.industry)} category. This is practice, but treat the rule and the people using it as real. The point is choosing the screens that matter and designing them well.`,
      full: `Design the whole flow of ${task}, as a ${platform} in the ${lcFirst(t.industry)} category, to the standard of a commercial UI kit: complete, consistent, and reusable. Treat the rule and the people using it as real. The point is designing well inside a limit you did not choose.`,
    }[b.scope],
    steps: {
      shot: [
        "Pick the single most important moment of this flow and design that screen in detail.",
        "Fill the screen with believable data and words, as if it were being used for real.",
      ],
      key: [
        "Pick the 3 to 5 most important screens and design them in order, from the start until the person reaches their goal.",
        "Make the step from one screen to the next clear, even though supporting screens are left out.",
      ],
      full: [
        "Design the complete flow, screen by screen and in order, from the first time it is opened to the final step.",
        "Also show what the screen looks like while loading, when something goes wrong, when it is empty, and when it is done, wherever the flow needs them.",
        "Hold it to the standard of a commercial UI kit: the same element looks the same on every screen, with clear foundations and a light and a dark look.",
      ],
    }[b.scope],
    success: {
      shot: "Someone looking at the screen understands at once what is happening and what to do next, and can see the rule was really followed.",
      key: "Someone looking at it can follow the journey from the first screen to the goal without any explanation, and can see the rule was really followed on every screen.",
      full: "Someone looking at it can follow the flow from the first screen to the last without any explanation, the rule is clearly followed on every screen, and the elements are consistent enough to reuse in another project without tidying them first.",
    }[b.scope],
    skipFirst: {
      shot: "Any screen other than the one you chose",
      key: "Supporting screens, and states like loading or errors",
      full: "Any screen that is not part of this flow, and the code to build it: the design file is enough",
    }[b.scope],
  };
}

export function buildPrompt(b: Brief, lang: Lang): string {
  const t = briefText(b, lang);
  const w = scopeWords(b, t, lang);
  const rule = ruleLine(b, t, lang);
  const c = colorWords(b, lang);
  const hasRule = t.constraints.length > 0;
  const lines = (items: string[]) => items.filter(Boolean).join("\n");
  const numbered = w.deliver.map((d, i) => `${i + 1}. ${d}`).join("\n");
  if (lang === "id") {
    return `# Brief desain

Kerjakan langsung sekarang dan hasilkan desainnya sampai selesai. Jangan bertanya balik, jangan menawarkan pilihan alat, dan jangan menunggu konfirmasi. Kalau ada yang belum jelas, ambil keputusan terbaikmu sendiri, lalu tulis asumsinya dalam beberapa baris di akhir. Buat desainnya langsung di sini, di platform tempat kamu membaca prompt ini, sebagai satu kanvas desain (misalnya artifact) yang bisa dilihat sekaligus. Susun seperti ini:
- Paling kiri: satu halaman Spesifikasi yang merangkum brief, warna, aturan, dan ketentuan.
- Di sebelahnya: layar-layar berdampingan dari kiri ke kanan. Kalau layarnya banyak, kelompokkan per tahap alur dengan judul bernomor (misalnya "1 · Buat akun dan lengkapi profil", "2 · Cari lowongan dan kirim lamaran"), satu baris per tahap.
- Setiap layar diberi nomor urut dan nama singkat (01, 02, 03, dan seterusnya).

Jangan pindah dulu ke platform lain, dan jangan memakai connector seperti Figma atau Paper kecuali nanti diminta.

${lines([

  `**Yang perlu didesain:** ${w.what}`,
  `**Kategori dan platform:** ${t.industry}, ${t.platform}`,
  `**Pengguna:** ${t.audience}`,
  `**Tampilan:** ${t.style}`,
  w.systemLine,
  c.line,
  rule,
])}

## Yang perlu diserahkan

${numbered}

## Ketentuan

${lines([
  hasRule
    ? `- Patuhi aturan di atas ${b.scope === "shot" ? "di layar ini" : "pada setiap layar"}. Kalau bertentangan dengan kebiasaan umum, tinggalkan kebiasaan itu.`
    : "",
  w.systemRule ? `- ${w.systemRule}` : "",
  c.rule ? `- ${c.rule}` : "",
  `- ${w.flowRule}`,
  "- Pakai teks yang sungguhan, bukan teks pengisi atau label sementara.",
  "- Semua elemen yang bisa diklik harus jelas terlihat saat sedang dipilih.",
  "- Beri nama sesuai bahasa yang dipakai pengguna sehari-hari, bukan istilah teknis pembuatnya.",
])}`;
  }
  return `# Design brief

Start now and produce the finished design. Do not ask questions back, do not offer a choice of tools, and do not wait for confirmation. If anything is unclear, make the best decision yourself and write your assumptions in a few lines at the end. Build the design right here, in the platform where you are reading this prompt, as one design canvas (for example an artifact) that can be seen all at once. Lay it out like this:
- Far left: one Specification page that sums up the brief, colours, rules, and requirements.
- Next to it: the screens side by side from left to right. If there are many screens, group them by stage of the flow with numbered headings (for example "1 · Create an account and finish your profile", "2 · Find jobs and apply"), one row per stage.
- Give every screen a running number and a short name (01, 02, 03, and so on).

Do not move to another platform yet, and do not use connectors such as Figma or Paper unless asked later.

${lines([
  `**What to design:** ${w.what}`,
  `**Category and platform:** ${t.industry}, ${t.platform}`,
  `**Who uses it:** ${t.audience}`,
  `**How it should look:** ${t.style}`,
  w.systemLine,
  c.line,
  rule,
])}

## What to hand back

${numbered}

## Rules

${lines([
  hasRule
    ? `- Follow the rules above ${b.scope === "shot" ? "on this screen" : "on every screen"}. If they clash with the usual way of doing things, break the usual way.`
    : "",
  w.systemRule ? `- ${w.systemRule}` : "",
  c.rule ? `- ${c.rule}` : "",
  `- ${w.flowRule}`,
  "- Write real words. No filler text, no placeholder labels.",
  "- Anything a person can click must clearly show when it is selected.",
  "- Name things the way the person using it would say them, not the way it was built.",
])}`;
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
  const w = scopeWords(b, t, lang);
  const c = colorWords(b, lang);
  if (lang === "id") {
    return {
      context: w.context,
      goal: `Membantu ${lcFirst(t.audience)} berjalan dari awal sampai akhir tanpa perlu meminta bantuan atau mengulang dari awal.`,
      users: `${t.audience}. Rancang sesuai apa yang benar-benar mereka ketahui. Jangan berasumsi mereka sudah terbiasa dengan aplikasi seperti ini.`,
      requirements: [
        ...w.steps,
        `Tampilan harus seperti ini: ${lcFirst(t.style)}.`,
        ...(w.systemRule ? [w.systemRule] : []),
        ...(c.line ? [`Palet warna: utama ${b.primary}, kedua ${paletteOf(b.primary!, b.harmony!).secondary}, terang dan gelap untuk latar dan teks. ${c.rule}`] : []),
        t.constraints.length
          ? `Patuhi ${t.constraints.length > 1 ? "kedua aturan" : "aturan"} berikut ${b.scope === "shot" ? "di layar ini" : "di setiap layar"}, walaupun bertentangan dengan kebiasaan umum: ${joinRules(t.constraints, lang)}.`
          : "Tidak ada aturan khusus. Fokus ke alur yang rapi, jelas, dan mudah dipakai.",
      ],
      success: w.success,
      outOfScope: [
        w.skipFirst,
        "Cara kerja di balik layar dan asal datanya",
        b.crazy
          ? "Bermain aman: aturan di atas memang sengaja dibuat tidak nyaman"
          : "Kejadian langka di luar keadaan yang diminta di atas",
      ],
    };
  }
  return {
    context: w.context,
    goal: `Let ${lcFirst(t.audience)} get from the first screen to the last without asking for help or having to start over.`,
    users: `${t.audience}. Design for what this group actually knows. Do not assume they have used anything like it before.`,
    requirements: [
      ...w.steps,
      `Make it look like this: ${lcFirst(t.style)}.`,
      ...(w.systemRule ? [w.systemRule] : []),
      ...(c.line ? [`Colour palette: primary ${b.primary}, secondary ${paletteOf(b.primary!, b.harmony!).secondary}, light and dark for backgrounds and text. ${c.rule}`] : []),
      t.constraints.length
        ? `Follow ${t.constraints.length > 1 ? "both rules" : "the rule"} ${b.scope === "shot" ? "on this screen" : "on every screen"}, even where it clashes with the usual way: ${joinRules(t.constraints, lang)}.`
        : "No special rule. Focus on a flow that is clean, clear, and easy to use.",
    ],
    success: w.success,
    outOfScope: [
      w.skipFirst,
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
    `- **${t.scopeLabel}:** ${t.scopes[b.scope]}`,
    `- **${t.systemLabel}:** ${b.system === NO_SYSTEM ? t.noSystem : SYSTEMS[b.system].name}`,
    `- **${t.colorLabel}:** ${b.primary && b.harmony ? `${b.primary} + ${paletteOf(b.primary, b.harmony).secondary} (${t.harmonies[b.harmony]})` : t.freeColor}`,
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
