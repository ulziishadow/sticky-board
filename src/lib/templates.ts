/** Word хуудасны бэлэн загварууд */

export interface DocTemplate {
  id: string;
  name: string;
  /** Товч тайлбар */
  hint: string;
  orient?: "landscape";
  html: (now: Date) => string;
}

const two = (n: number) => String(n).padStart(2, "0");
/** 2026 оны 12 сарын 12 */
export const mnDate = (d: Date) => `${d.getFullYear()} оны ${two(d.getMonth() + 1)} сарын ${two(d.getDate())}`;
const dot = (d: Date) => `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`;

const table = (head: string[], rows: string[][]) =>
  `<table><tbody><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c || "<br>"}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;

/** Нэр — утга хүснэгт (зүүн багана гарчиг) */
const pairs = (rows: [string, string][]) =>
  `<table><tbody>${rows.map(([k, v]) => `<tr><th style="width: 34%">${k}</th><td>${v || "<br>"}</td></tr>`).join("")}</tbody></table>`;

export const TEMPLATES: DocTemplate[] = [
  {
    id: "letter",
    name: "Албан бичиг",
    hint: "Байгууллагын нэр, огноо, дугаар, хүлээн авагч, гарын үсэг",
    html: (d) =>
      [
        `<p style="text-align: center"><b>БАЙГУУЛЛАГЫН НЭР</b></p>`,
        `<p style="text-align: center"><span style="color: #7f8c8d">Хаяг · Утас · И-мэйл</span></p>`,
        `<hr>`,
        `<p>${mnDate(d)} № ______</p>`,
        `<p>Танай ________-ны № ______-т</p>`,
        `<p style="text-align: right"><b>ХҮЛЭЭН АВАХ БАЙГУУЛЛАГАД</b></p>`,
        `<h3 style="text-align: center">Бичгийн гарчиг</h3>`,
        `<p style="text-align: justify">Энд бичгийн агуулгыг бичнэ. Асуудлын учир, хүсэлт, санал зэргийг тодорхой, товч томъёолно.</p>`,
        `<p><br></p>`,
        `<p>Хүндэтгэсэн,</p>`,
        `<p><br></p>`,
        `<p><b>АЛБАН ТУШААЛ</b>${"\u00a0".repeat(16)}____________ /Овог Нэр/</p>`,
      ].join(""),
  },
  {
    id: "report",
    name: "Тайлан",
    hint: "Товч агуулга, гүйцэтгэлийн хүснэгт, дүгнэлт, төлөвлөгөө",
    html: (d) =>
      [
        `<h1>Тайлангийн гарчиг</h1>`,
        `<p><span style="color: #7f8c8d">Бэлтгэсэн: ____________ · Огноо: ${dot(d)}</span></p>`,
        `<h2>1. Товч агуулга</h2>`,
        `<p style="text-align: justify">Тайлант хугацаанд хийсэн ажлын гол үр дүнг 2–3 өгүүлбэрээр бичнэ.</p>`,
        `<h2>2. Гүйцэтгэл</h2>`,
        table(["Ажил", "Төлөв", "Гүйцэтгэл"], [["", "", ""], ["", "", ""], ["", "", ""]]),
        `<h2>3. Дүгнэлт</h2>`,
        `<ul><li>Амжилт</li><li>Тулгарсан бэрхшээл</li></ul>`,
        `<h2>4. Цаашдын төлөвлөгөө</h2>`,
        `<ol><li>Дараагийн алхам</li></ol>`,
      ].join(""),
  },
  {
    id: "minutes",
    name: "Хурлын тэмдэглэл",
    hint: "Хурлын мэдээлэл, оролцогчид, хэлэлцсэн асуудал, шийдвэр, хийх ажил",
    html: (d) =>
      [
        `<h1>Хурлын тэмдэглэл</h1>`,
        pairs([["Огноо", dot(d)], ["Цаг", ""], ["Байршил", ""], ["Даргалагч", ""], ["Тэмдэглэл хөтөлсөн", ""]]),
        `<h2>Оролцогчид</h2>`,
        `<ul><li><br></li></ul>`,
        `<h2>Хэлэлцсэн асуудал</h2>`,
        `<ol><li><br></li></ol>`,
        `<h2>Шийдвэр</h2>`,
        `<ul><li><br></li></ul>`,
        `<h2>Хийх ажил</h2>`,
        table(["Ажил", "Хариуцагч", "Хугацаа"], [["", "", ""], ["", "", ""]]),
      ].join(""),
  },
];

/* ---------- Хэрэглэгчийн загварууд ---------- */

/**
 * Хэрэглэгчийн хадгалсан загвар. Бэлэн загварын id-тай бол тэр загварыг засварласан (эсвэл нуусан) хувилбар.
 * html дотор {{огноо}} → 2026.12.13, {{огноо бүтэн}} → «2026 оны 12 сарын 13» болж орно.
 */
export interface UserTemplate {
  id: string;
  name: string;
  html: string;
  orient?: "landscape";
  /** Бэлэн загварыг жагсаалтаас нуусан */
  hidden?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type TemplateStore = Record<string, UserTemplate>;

/** Жагсаалтад харагдах загвар (бэлэн эсвэл хэрэглэгчийн) */
export interface TemplateView {
  id: string;
  name: string;
  hint: string;
  orient?: "landscape";
  /** Апп-д анхнаасаа байсан */
  builtin: boolean;
  /** Бэлэн загварыг хэрэглэгч өөрчилсөн */
  edited: boolean;
  /** Засах үеийн эх ({{огноо}} хэвээр) */
  source: string;
}

export const DATE_TOKEN = "{{огноо}}";
export const DATE_LONG_TOKEN = "{{огноо бүтэн}}";

/** Оруулах үед огнооны тэмдэглэгээг тухайн өдрөөр солино */
export const fillDate = (html: string, now: Date) =>
  html.split(DATE_LONG_TOKEN).join(mnDate(now)).split(DATE_TOKEN).join(dot(now));

/** Бэлэн загварын эх: огноог тэмдэглэгээгээр */
const SENTINEL = new Date(1901, 1, 3);
export function builtinSource(t: DocTemplate): string {
  return t.html(SENTINEL).split(mnDate(SENTINEL)).join(DATE_LONG_TOKEN).split(dot(SENTINEL)).join(DATE_TOKEN);
}

const isBuiltin = (id: string) => TEMPLATES.some((t) => t.id === id);

/** Эхний гарчиг / мөрөөс товч тайлбар */
export function templateHint(html: string): string {
  const text = html
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/tr|\/td|\/th|hr)[^>]*>/gi, " · ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/(\s*·\s*)+/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
  return text.length > 90 ? `${text.slice(0, 89)}…` : text;
}

/** Харагдах загварууд: бэлэн (засварласан бол тэр хувилбар), дараа нь хэрэглэгчийнх үүсгэсэн дарааллаар */
export function listTemplates(store: TemplateStore): TemplateView[] {
  const out: TemplateView[] = [];
  for (const t of TEMPLATES) {
    const u = store[t.id];
    if (u?.hidden) continue;
    out.push(
      u
        ? { id: t.id, name: u.name, hint: templateHint(u.html) || t.hint, orient: u.orient, builtin: true, edited: true, source: u.html }
        : { id: t.id, name: t.name, hint: t.hint, orient: t.orient, builtin: true, edited: false, source: builtinSource(t) },
    );
  }
  const own = Object.values(store)
    .filter((u) => !isBuiltin(u.id) && !u.hidden)
    .sort((a, b) => a.createdAt - b.createdAt);
  for (const u of own) out.push({ id: u.id, name: u.name, hint: templateHint(u.html), orient: u.orient, builtin: false, edited: false, source: u.html });
  return out;
}

/** Нуусан бэлэн загварууд */
export const hiddenBuiltins = (store: TemplateStore) => TEMPLATES.filter((t) => store[t.id]?.hidden);

export const newTemplateId = () => `tpl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const cleanName = (name: string, fallback: string) => name.replace(/\s+/g, " ").trim().slice(0, 60) || fallback;

/** Загвар хадгалах (шинэ эсвэл байгааг солих) */
export function saveTemplate(
  store: TemplateStore,
  id: string,
  data: { name: string; html: string; orient?: "landscape" },
  now: number,
): TemplateStore {
  const prev = store[id];
  const t: UserTemplate = {
    id,
    name: cleanName(data.name, prev?.name ?? TEMPLATES.find((b) => b.id === id)?.name ?? "Миний загвар"),
    html: data.html,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
  if (data.orient === "landscape") t.orient = "landscape";
  return { ...store, [id]: t };
}

export function renameTemplate(store: TemplateStore, id: string, name: string, now: number): TemplateStore {
  const prev = store[id];
  const base = TEMPLATES.find((t) => t.id === id);
  const n = cleanName(name, prev?.name ?? base?.name ?? "Миний загвар");
  if (prev) return prev.name === n ? store : { ...store, [id]: { ...prev, name: n, updatedAt: now } };
  if (!base || base.name === n) return store;
  // Бэлэн загварын нэрийг солиход эхээр нь хадгална
  return saveTemplate(store, id, { name: n, html: builtinSource(base), orient: base.orient }, now);
}

/** Хуулбар: «Нэр (хуулбар)» нэртэй шинэ загвар */
export function duplicateTemplate(store: TemplateStore, view: TemplateView, newId: string, now: number): TemplateStore {
  return saveTemplate(store, newId, { name: `${view.name} (хуулбар)`, html: view.source, orient: view.orient }, now);
}

/** Устгах: хэрэглэгчийнх бол бүр мөсөн, бэлэн бол нууна */
export function removeTemplate(store: TemplateStore, id: string, now: number): TemplateStore {
  const next = { ...store };
  const base = TEMPLATES.find((t) => t.id === id);
  if (!base) {
    delete next[id];
    return next;
  }
  next[id] = { id, name: base.name, html: "", hidden: true, createdAt: store[id]?.createdAt ?? now, updatedAt: now };
  return next;
}

/** Бэлэн загварыг анхны хэлбэрт (засвар, нуусныг цуцална) */
export function resetTemplate(store: TemplateStore, id: string): TemplateStore {
  if (!store[id] || !isBuiltin(id)) return store;
  const next = { ...store };
  delete next[id];
  return next;
}

/** Хадгалсан файлаас уншихад */
export function sanitizeTemplates(raw: unknown): TemplateStore {
  const out: TemplateStore = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== "object" || !/^[\w-]{1,60}$/.test(key)) continue;
    const d = v as Record<string, unknown>;
    if (typeof d.html !== "string" || typeof d.name !== "string") continue;
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
    const t: UserTemplate = {
      id: key,
      name: cleanName(d.name, "Миний загвар"),
      html: d.html,
      createdAt: num(d.createdAt),
      updatedAt: num(d.updatedAt),
    };
    if (d.orient === "landscape") t.orient = "landscape";
    if (d.hidden === true && isBuiltin(key)) t.hidden = true;
    out[key] = t;
  }
  return out;
}

/** Хуудасны агуулгаас загварын нэр санал болгох */
export function suggestName(html: string, store: TemplateStore): string {
  const first = templateHint(html).split(" · ")[0]?.trim() ?? "";
  const base = first && first.length <= 40 ? first : "Миний загвар";
  const names = new Set(listTemplates(store).map((t) => t.name));
  if (!names.has(base)) return base;
  let i = 2;
  while (names.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}
