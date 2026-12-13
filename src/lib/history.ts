/**
 * Үйлдлийн түүх (сүүлийн 7 хоног).
 *
 * Board өөрчлөгдөх бүрт ямар note/хүснэгт/хүрээ өөрчлөгдсөнийг олж, тэдгээрийн
 * өмнөх байдлыг хадгална. Ижил агуулга нэг л удаа хадгалагдана (hash-аар) —
 * өөрчлөгдөөгүй note-ууд дахин хуулагдахгүй тул файл жижиг хэвээр.
 *
 * «Буцаах» нь зөвхөн тэр үйлдэлд хамаарсан зүйлсийг өмнөх байдалд нь оруулна;
 * бусад note-ууд хөндөгдөхгүй. Буцаалт өөрөө түүхэнд бичигдэх тул дахин буцааж болно.
 */
import { shortDate, weekdayName } from "./date";
import { colName } from "./formula";
import { plainText } from "./richtext";
import { docTitle } from "./html";
import type { BoardData, DayNote, DocPage, FolderItem, Frame, Item, Link, MapItem, PlainNote, StickerItem, TableNote, TagNote, TextItem } from "./types";
import { stickerName } from "./stickers";

export const HISTORY_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Энэ хугацаанд нэг зүйлийг үргэлжлүүлэн засвал нэг мөр болно (үсэг бүрээр биш) */
export const MERGE_MS = 2 * 60 * 1000;
const MAX_ENTRIES = 3000;

type Coll = "days" | "tags" | "tables" | "notes" | "docs" | "texts" | "stickers" | "maps" | "frames" | "folders" | "links";
const COLLS: Coll[] = ["days", "tags", "tables", "notes", "docs", "texts", "stickers", "maps", "frames", "folders", "links"];
type Obj = DayNote | TagNote | TableNote | PlainNote | DocPage | TextItem | StickerItem | MapItem | Frame | FolderItem | Link;

/** Board-ын бүх цуглуулгыг шинэ объект болгож хуулна (дотор нь өөрчлөхөд) */
const cloneColls = (b: BoardData): BoardData => ({
  ...b,
  days: { ...b.days },
  tags: { ...b.tags },
  tables: { ...b.tables },
  notes: { ...b.notes },
  docs: { ...b.docs },
  texts: { ...b.texts },
  stickers: { ...b.stickers },
  maps: { ...b.maps },
  frames: { ...b.frames },
  folders: { ...b.folders },
  links: { ...b.links },
});

export interface HistoryEntry {
  id: string;
  /** Сүүлд өөрчлөгдсөн цаг */
  at: number;
  /** «Талх авах» нэмэгдлээ */
  label: string;
  /** Хаана: «Пүрэв 12/10», «#ажил», «Төсөв» */
  where: string;
  /** "tables/t1" → өмнөх агуулгын hash (null: тэр үед байгаагүй) */
  before: Record<string, string | null>;
  /** Бичиж засах үйлдэл — дараагийн засвартай нийлж болно */
  merge?: boolean;
  /** Түүхээс эсвэл «Буцаах» товчоор сэргээсэн */
  restore?: boolean;
  /** Аль folder-ийн board дээр (байхгүй бол үндсэн board) */
  board?: string;
}

export interface HistoryData {
  version: 1;
  /** Шинэ нь эхэндээ */
  entries: HistoryEntry[];
  /** hash → JSON */
  objects: Record<string, string>;
}

export const emptyHistory = (): HistoryData => ({ version: 1, entries: [], objects: {} });

/* ---------- Агуулга харьцуулах ---------- */

/** Байрлал, хэмжээ, давхарга зэрэг нь «үйлдэл» биш — зөөхөд түүх бичигдэхгүй */
const LAYOUT = new Set(["x", "y", "z", "rot", "w", "h", "updatedAt", "widths"]);
const content = (o: unknown) => JSON.stringify(o, (k, v) => (LAYOUT.has(k) ? undefined : v));

/** cyrb53 — богино, тогтвортой hash */
function hash(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const split = (key: string): [Coll, string] => {
  const i = key.indexOf("/");
  return [key.slice(0, i) as Coll, key.slice(i + 1)];
};

const getObj = (b: BoardData, key: string): Obj | undefined => {
  const [c, id] = split(key);
  return (b[c] as Record<string, Obj>)[id];
};

/** Агуулга нь өөрчлөгдсөн зүйлс ("days/2026-12-10", "tables/t1"…) */
export function changedKeys(prev: BoardData, next: BoardData): string[] {
  const keys: string[] = [];
  for (const c of COLLS) {
    const a = prev[c] as Record<string, Obj>;
    const b = next[c] as Record<string, Obj>;
    if (a === b) continue;
    const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const id of ids) {
      if (a[id] === b[id]) continue;
      if (!a[id] || !b[id] || content(a[id]) !== content(b[id])) keys.push(`${c}/${id}`);
    }
  }
  return keys;
}

/* ---------- Үйлдлийг үгээр ---------- */

const short = (s: string, n = 36) => {
  const t = plainText(s).trim() || "хоосон мөр";
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

function whereOf(c: Coll, o: Obj): string {
  if (c === "days") return `${weekdayName(o.id)} ${shortDate(o.id)}`;
  if (c === "tags") return `#${o.id}`;
  if (c === "tables") return (o as TableNote).title || "Хүснэгт";
  if (c === "notes") return "Энгийн note";
  if (c === "docs") return "Word хуудас";
  if (c === "texts") return "Бичвэр";
  if (c === "stickers") return "Sticker";
  if (c === "maps") return (o as MapItem).title || "Газрын зураг";
  if (c === "folders") return (o as FolderItem).name;
  if (c === "links") return "Холбох зураас";
  return (o as Frame).name || "Нэргүй хүрээ";
}

interface Part {
  text: string;
  /** Бичих засвар уу (нийлүүлж болох) */
  edit: boolean;
}

function itemParts(b: Item[], a: Item[]): Part[] {
  const bm = new Map(b.map((i) => [i.id, i]));
  const am = new Map(a.map((i) => [i.id, i]));
  const parts: Part[] = [];
  const many = (list: Item[], one: (i: Item) => string, n: (k: number) => string, edit = false) => {
    if (list.length === 1) parts.push({ text: one(list[0]), edit });
    else if (list.length > 1) parts.push({ text: n(list.length), edit });
  };
  const added = a.filter((i) => !bm.has(i.id));
  many(
    added,
    (i) => `«${short(i.text)}» нэмэгдлээ`,
    (k) => `${k} мөр нэмэгдлээ`,
    // Enter-ээр нэмсэн хоосон мөр: удахгүй бичих тул бичсэн засвартайгаа нэг мөр болно
    added.every((i) => !i.text.trim()),
  );
  many(
    b.filter((i) => !am.has(i.id)),
    (i) => `«${short(i.text)}» устгагдлаа`,
    (k) => `${k} мөр устгагдлаа`,
  );
  many(
    a.filter((i) => bm.get(i.id) && !bm.get(i.id)!.done && i.done),
    (i) => `«${short(i.text)}» хийгдлээ`,
    (k) => `${k} мөр хийгдлээ`,
  );
  many(
    a.filter((i) => bm.get(i.id)?.done && !i.done),
    (i) => `«${short(i.text)}» check-ийг авлаа`,
    (k) => `${k} мөрийн check-ийг авлаа`,
  );
  many(
    a.filter((i) => bm.has(i.id) && bm.get(i.id)!.text !== i.text),
    (i) => `«${short(i.text)}» засагдлаа`,
    (k) => `${k} мөр засагдлаа`,
    true,
  );
  return parts;
}

function flagParts(b: { done: boolean; hidden: boolean }, a: { done: boolean; hidden: boolean }): Part[] {
  const parts: Part[] = [];
  if (!b.done && a.done) parts.push({ text: "Дууссан болголоо", edit: false });
  if (b.done && !a.done) parts.push({ text: "Дууссаныг болиулсан", edit: false });
  if (!b.hidden && a.hidden) parts.push({ text: "Нууглаа", edit: false });
  if (b.hidden && !a.hidden) parts.push({ text: "Board руу гаргалаа", edit: false });
  return parts;
}

function tableParts(b: TableNote, a: TableNote): Part[] {
  const parts: Part[] = [];
  if (b.title !== a.title) parts.push({ text: `Нэр «${short(b.title, 20)}» → «${short(a.title, 20)}»`, edit: true });
  const dr = a.rows.length - b.rows.length;
  const dc = a.cols.length - b.cols.length;
  if (dr > 0) parts.push({ text: `${dr} мөр нэмэгдлээ`, edit: false });
  if (dr < 0) parts.push({ text: `${-dr} мөр устгагдлаа`, edit: false });
  if (dc > 0) parts.push({ text: `${dc} багана нэмэгдлээ`, edit: false });
  if (dc < 0) parts.push({ text: `${-dc} багана устгагдлаа`, edit: false });
  if (!dc) {
    const heads = a.cols.filter((x, i) => x !== b.cols[i]);
    if (heads.length === 1) parts.push({ text: `Багана «${short(heads[0], 20)}» нэр засагдлаа`, edit: true });
    else if (heads.length > 1) parts.push({ text: `${heads.length} баганын нэр засагдлаа`, edit: true });
  }
  if (!dc && !dr) {
    const cells: string[] = [];
    const brow = new Map(b.rows.map((r) => [r.id, r]));
    a.rows.forEach((r, ri) => {
      const old = brow.get(r.id);
      if (!old) return;
      r.cells.forEach((v, ci) => {
        if ((old.cells[ci] ?? "") !== v) cells.push(`${colName(ci)}${ri + 1}`);
      });
    });
    if (cells.length === 1) parts.push({ text: `${cells[0]} нүд засагдлаа`, edit: true });
    else if (cells.length > 1) parts.push({ text: `${cells.length} нүд өөрчлөгдлөө`, edit: false });
  }
  return [...parts, ...flagParts(b, a)];
}

function partsFor(c: Coll, b: Obj | undefined, a: Obj | undefined): Part[] {
  if (!a && b) {
    if (c === "days") return [{ text: "Өдрийн note устгагдлаа", edit: false }];
    if (c === "tags") return [{ text: `#${b.id} устгагдлаа`, edit: false }];
    if (c === "tables") return [{ text: `«${short((b as TableNote).title, 24)}» хүснэгт устгагдлаа`, edit: false }];
    if (c === "notes") return [{ text: `«${short((b as PlainNote).text.split("\n")[0])}» note устгагдлаа`, edit: false }];
    if (c === "folders") return [{ text: `«${short((b as FolderItem).name, 24)}» folder устгагдлаа`, edit: false }];
    if (c === "links") return [{ text: "Холбох зураас устгагдлаа", edit: false }];
    if (c === "docs") return [{ text: `«${short(docTitle((b as DocPage).html))}» хуудас устгагдлаа`, edit: false }];
    if (c === "texts") return [{ text: `«${short((b as TextItem).text.split("\n")[0])}» бичвэр устгагдлаа`, edit: false }];
    if (c === "stickers") return [{ text: `«${stickerName((b as StickerItem).kind)}» sticker устгагдлаа`, edit: false }];
    if (c === "maps") return [{ text: `«${short((b as MapItem).title, 24)}» газрын зураг устгагдлаа`, edit: false }];
    return [{ text: `«${short((b as Frame).name || "Нэргүй", 24)}» хүрээ устгагдлаа`, edit: false }];
  }
  if (!a) return [];
  if (c === "days" || c === "tags") {
    const items = itemParts((b as DayNote | undefined)?.items ?? [], (a as DayNote).items);
    if (c === "days") return items;
    const ta = a as TagNote;
    const tb = b as TagNote | undefined;
    if (!tb) return items.length ? items : [{ text: `#${ta.id} үүслээ`, edit: false }];
    const color = tb.color !== ta.color ? [{ text: "Өнгө солигдлоо", edit: false }] : [];
    return [...items, ...color, ...flagParts(tb, ta)];
  }
  if (c === "docs") {
    const da = a as DocPage;
    const db = b as DocPage | undefined;
    if (!db) return [{ text: "Word хуудас үүслээ", edit: !da.html }];
    const parts: Part[] = [];
    if (db.html !== da.html) parts.push({ text: `«${short(docTitle(da.html))}» засагдлаа`, edit: true });
    if ((db.orient ?? "") !== (da.orient ?? ""))
      parts.push({ text: da.orient === "landscape" ? "Хуудсыг хэвтээ болголоо" : "Хуудсыг босоо болголоо", edit: false });
    return [...parts, ...flagParts(db, da)];
  }
  if (c === "texts") {
    const ta = a as TextItem;
    const tb = b as TextItem | undefined;
    if (!tb) return [{ text: ta.text ? `«${short(ta.text.split("\n")[0])}» бичвэр нэмэгдлээ` : "Бичвэр нэмэгдлээ", edit: !ta.text }];
    const parts: Part[] = [];
    if (tb.text !== ta.text) parts.push({ text: `«${short(ta.text.split("\n")[0])}» засагдлаа`, edit: true });
    if (tb.color !== ta.color) parts.push({ text: "Бичвэрийн өнгө солигдлоо", edit: false });
    if (tb.size !== ta.size) parts.push({ text: `Бичвэрийн хэмжээ ${ta.size}`, edit: false });
    if (!!tb.bold !== !!ta.bold) parts.push({ text: ta.bold ? "Бичвэрийг тод болголоо" : "Тод хэлбэрийг авлаа", edit: false });
    return parts;
  }
  if (c === "maps") {
    const ma = a as MapItem;
    const mb = b as MapItem | undefined;
    if (!mb) return [{ text: `«${short(ma.title, 24)}» газрын зураг нэмэгдлээ`, edit: false }];
    const parts: Part[] = [];
    const unit = ma.kind === "mongolia" ? "аймаг" : "улс";
    const added = ma.visited.filter((r) => !mb.visited.includes(r)).length;
    const gone = mb.visited.filter((r) => !ma.visited.includes(r)).length;
    if (added) parts.push({ text: `Очсон ${unit} +${added} (нийт ${ma.visited.length})`, edit: true });
    if (gone) parts.push({ text: `Очсон ${unit} −${gone} (нийт ${ma.visited.length})`, edit: true });
    const before = new Map(mb.pins.map((p) => [p.id, p]));
    const now = new Set(ma.pins.map((p) => p.id));
    for (const p of ma.pins) {
      const o = before.get(p.id);
      if (!o) parts.push({ text: `«${short(p.name || "Цэг", 24)}» цэг нэмэгдлээ`, edit: true });
      else if (o.name !== p.name) parts.push({ text: `Цэгийн нэр «${short(p.name || "Цэг", 24)}»`, edit: true });
      else if ((o.date ?? "") !== (p.date ?? "")) parts.push({ text: `«${short(p.name || "Цэг", 24)}» огноо ${p.date ?? "—"}`, edit: true });
      else if (!!o.plan !== !!p.plan) parts.push({ text: p.plan ? `«${short(p.name || "Цэг", 24)}» — очих газар` : `«${short(p.name || "Цэг", 24)}» — очсон`, edit: false });
    }
    for (const p of mb.pins) if (!now.has(p.id)) parts.push({ text: `«${short(p.name || "Цэг", 24)}» цэг устгагдлаа`, edit: false });
    if (!parts.length && ma.pins.map((p) => p.id).join() !== mb.pins.map((p) => p.id).join()) parts.push({ text: "Маршрутын дараалал өөрчлөгдлөө", edit: true });
    if (ma.title !== mb.title) parts.push({ text: `Газрын зургийн нэр «${short(ma.title, 24)}»`, edit: true });
    if ((ma.paint ?? true) !== (mb.paint ?? true)) parts.push({ text: ma.paint === false ? "Будалтыг нууллаа" : "Будалт харууллаа", edit: false });
    if (ma.route !== mb.route) parts.push({ text: ma.route ? "Маршрут харууллаа" : "Маршрутыг нууллаа", edit: false });
    return parts;
  }
  if (c === "stickers") {
    const sa = a as StickerItem;
    const sb = b as StickerItem | undefined;
    const name = stickerName(sa.kind);
    if (!sb) return [{ text: `«${name}» sticker нэмэгдлээ`, edit: false }];
    const parts: Part[] = [];
    if (sb.size !== sa.size) parts.push({ text: `«${name}» sticker-ийн хэмжээ ${sa.size}`, edit: true });
    if (!!sb.flip !== !!sa.flip) parts.push({ text: `«${name}» sticker-ийг тусгалаар эргүүллээ`, edit: false });
    return parts;
  }
  if (c === "links") {
    if (!b) return [{ text: "Холбох зураас нэмэгдлээ", edit: false }];
    const la = a as Link;
    const lb = b as Link;
    const parts: Part[] = [];
    if (la.from.id !== lb.from.id || la.from.kind !== lb.from.kind)
      parts.push({ text: "Зураасны чиглэлийг эргүүллээ", edit: false });
    if (la.arrow !== lb.arrow) parts.push({ text: la.arrow ? "Зураасанд сум нэмлээ" : "Зураасны сумыг авлаа", edit: false });
    return parts;
  }
  if (c === "folders") {
    const fa = a as FolderItem;
    if (!b) return [{ text: `«${short(fa.name, 24)}» folder үүслээ`, edit: false }];
    if ((b as FolderItem).name !== fa.name) return [{ text: `Folder-ийн нэр «${short(fa.name, 24)}»`, edit: true }];
    return [];
  }
  if (c === "notes") {
    const na = a as PlainNote;
    const nb = b as PlainNote | undefined;
    const first = short(na.text.split("\n")[0]);
    if (!nb) return [{ text: na.text ? `«${first}» note үүслээ` : "Шинэ note үүслээ", edit: !na.text }];
    const parts: Part[] = [];
    if (nb.text !== na.text) parts.push({ text: `«${first}» засагдлаа`, edit: true });
    if (nb.color !== na.color) parts.push({ text: "Өнгө солигдлоо", edit: false });
    return [...parts, ...flagParts(nb, na)];
  }
  if (c === "tables") {
    if (!b) return [{ text: `«${short((a as TableNote).title, 24)}» хүснэгт үүслээ`, edit: false }];
    return tableParts(b as TableNote, a as TableNote);
  }
  const fa = a as Frame;
  if (!b) return [{ text: `«${short(fa.name || "Нэргүй", 24)}» хүрээ үүслээ`, edit: false }];
  if ((b as Frame).name !== fa.name) return [{ text: `Хүрээний нэр «${short(fa.name, 24)}»`, edit: true }];
  return [];
}

export interface Described {
  label: string;
  where: string;
  merge: boolean;
}

export function describe(prev: BoardData, next: BoardData, keys: string[]): Described {
  const all: Part[] = [];
  const wheres: string[] = [];
  for (const key of keys) {
    const [c] = split(key);
    const b = getObj(prev, key);
    const a = getObj(next, key);
    all.push(...partsFor(c, b, a));
    wheres.push(whereOf(c, (a ?? b)!));
  }
  if (!all.length) all.push({ text: "Өөрчлөгдлөө", edit: false });
  return {
    label: all[0].text + (all.length > 1 ? ` (+${all.length - 1})` : ""),
    where: wheres[0] + (wheres.length > 1 ? ` +${wheres.length - 1}` : ""),
    merge: all.every((p) => p.edit),
  };
}

/* ---------- Бичих ---------- */

/** Хадгалсан агуулгаас board-ын зарим хэсгийг сэргээж «өмнөх board»-ыг гаргана */
function withObjects(board: BoardData, before: Record<string, string | null>, objects: Record<string, string>): BoardData {
  const out = cloneColls(board);
  for (const [key, h] of Object.entries(before)) {
    const [c, id] = split(key);
    const coll = out[c] as Record<string, Obj>;
    if (h === null || !objects[h]) delete coll[id];
    else coll[id] = JSON.parse(objects[h]);
  }
  return out;
}

const sameKeys = (before: Record<string, unknown>, keys: string[]) => {
  const k = Object.keys(before);
  return k.length === keys.length && keys.every((x) => x in before);
};

export interface RecordNote {
  label: string;
  where?: string;
  restore?: boolean;
}

/** Ямар board дээр бичигдэж байгаа вэ (folder бол id, нэр) */
export interface BoardRef {
  id?: string;
  name?: string;
}

/**
 * prev → next өөрчлөлтийг түүхэнд нэмнэ. Зөвхөн зөөсөн, хэмжээ өөрчилсөн бол юу ч нэмэхгүй.
 * Нэг зүйлийг 2 минутын дотор үргэлжлүүлэн бичиж засвал өмнөх мөртэйгөө нийлнэ.
 */
export function record(
  hist: HistoryData,
  prev: BoardData,
  next: BoardData,
  now: number,
  note?: RecordNote,
  at: BoardRef = {},
): HistoryData {
  const keys = changedKeys(prev, next);
  if (!keys.length) return hist;
  const d = describe(prev, next, keys);
  const last = hist.entries[0];
  // Шинээр үүсгээд юу ч бичилгүй арилгасан (хоосон note гэх мэт) — түүхэнд үлдээхгүй
  const sameBoard = last?.board === at.id;
  if (
    !note &&
    sameBoard &&
    last?.merge &&
    now - last.at < MERGE_MS &&
    sameKeys(last.before, keys) &&
    keys.every((k) => last.before[k] === null && !getObj(next, k))
  ) {
    return { ...hist, entries: hist.entries.slice(1) };
  }
  if (!note && sameBoard && d.merge && last?.merge && !last.restore && now - last.at < MERGE_MS && sameKeys(last.before, keys)) {
    const merged = describe(withObjects(next, last.before, hist.objects), next, keys);
    const where = (at.name ? `${at.name} › ` : "") + merged.where;
    const entries = [{ ...last, at: now, label: merged.label, where }, ...hist.entries.slice(1)];
    return { ...hist, entries };
  }
  const objects = { ...hist.objects };
  const before: Record<string, string | null> = {};
  for (const key of keys) {
    const o = getObj(prev, key);
    if (!o) before[key] = null;
    else {
      const s = JSON.stringify(o);
      const h = hash(s);
      objects[h] = s;
      before[key] = h;
    }
  }
  const entry: HistoryEntry = {
    id: `h${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: now,
    label: note?.label ?? d.label,
    // Folder дотор бол «Folder › хаана»
    where: (at.name ? `${at.name} › ` : "") + (note?.where ?? d.where),
    before,
    ...(d.merge && !note ? { merge: true } : {}),
    ...(note?.restore ? { restore: true } : {}),
    ...(at.id ? { board: at.id } : {}),
  };
  return prune({ ...hist, objects, entries: [entry, ...hist.entries] }, now);
}

/** 7 хоногоос хуучин мөрийг хасаж, хэрэггүй болсон агуулгыг цэвэрлэнэ */
export function prune(hist: HistoryData, now: number): HistoryData {
  const from = now - HISTORY_DAYS * DAY_MS;
  const entries = hist.entries.filter((e) => e.at >= from).slice(0, MAX_ENTRIES);
  const used = new Set<string>();
  entries.forEach((e) => Object.values(e.before).forEach((h) => h && used.add(h)));
  const keys = Object.keys(hist.objects);
  if (entries.length === hist.entries.length && keys.length === used.size) return hist;
  const objects: Record<string, string> = {};
  keys.forEach((h) => used.has(h) && (objects[h] = hist.objects[h]));
  return { ...hist, entries, objects };
}

/* ---------- Буцаах ---------- */

/** Энэ үйлдлээс хойш ижил зүйлийг дахин өөрчилсөн үйлдлийн тоо — буцаахад тэд ч буцна */
export function laterTouches(hist: HistoryData, entryId: string): number {
  const i = hist.entries.findIndex((e) => e.id === entryId);
  if (i < 0) return 0;
  const keys = Object.keys(hist.entries[i].before);
  const board = hist.entries[i].board;
  return hist.entries.slice(0, i).filter((e) => e.board === board && keys.some((k) => k in e.before)).length;
}

/**
 * Тухайн үйлдэлд хамаарах note/хүснэгт/хүрээг тэр үйлдлээс өмнөх байдалд нь оруулна.
 * Одоо board дээр байгаа бол байрлалыг нь хөдөлгөхгүй; устсан байсан бол хуучин байрандаа, хамгийн дээр гарна.
 */
export function restoreEntry(board: BoardData, hist: HistoryData, entryId: string, now: number): BoardData | null {
  const e = hist.entries.find((x) => x.id === entryId);
  if (!e) return null;
  let topZ = board.topZ;
  const out = cloneColls(board);
  for (const [key, h] of Object.entries(e.before)) {
    const [c, id] = split(key);
    const coll = out[c] as Record<string, Obj>;
    if (h === null) {
      delete coll[id];
      continue;
    }
    const raw = hist.objects[h];
    if (!raw) continue;
    const old = JSON.parse(raw) as Obj;
    const cur = coll[id];
    if (cur && c === "frames") {
      const f = cur as Frame;
      coll[id] = { ...(old as Frame), x: f.x, y: f.y, w: f.w, h: f.h, updatedAt: now };
    } else if (cur) {
      const p = cur as DayNote;
      coll[id] = { ...old, x: p.x, y: p.y, z: p.z, rot: p.rot, updatedAt: now } as Obj;
    } else if (c === "frames") {
      coll[id] = { ...old, updatedAt: now };
    } else {
      coll[id] = { ...old, z: ++topZ, updatedAt: now } as Obj;
    }
  }
  return { ...out, topZ };
}

/** Буцаахад гаргаж харуулах note (хүрээ биш) */
export function entryTarget(e: HistoryEntry): { kind: "days" | "tags" | "tables" | "notes" | "folders" | "docs" | "texts" | "stickers" | "maps"; id: string } | null {
  for (const key of Object.keys(e.before)) {
    const [c, id] = split(key);
    if (c !== "frames" && c !== "links") return { kind: c, id };
  }
  return null;
}

export function sanitizeHistory(raw: unknown, now: number): HistoryData {
  const h = raw as Partial<HistoryData> | null;
  if (!h || h.version !== 1 || !Array.isArray(h.entries) || typeof h.objects !== "object" || !h.objects) return emptyHistory();
  const entries = h.entries.filter(
    (e): e is HistoryEntry =>
      !!e && typeof e.id === "string" && typeof e.at === "number" && typeof e.label === "string" && !!e.before && typeof e.before === "object",
  );
  return prune({ version: 1, entries: entries.map((e) => ({ ...e, where: e.where ?? "" })), objects: h.objects }, now);
}
