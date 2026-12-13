import type {
  BoardData,
  CardPos,
  DayNote,
  DocPage,
  ExtraKind,
  FolderItem,
  Frame,
  Item,
  Link,
  LinkEnd,
  ListKind,
  PlainNote,
  Removed,
  Theme,
  TableNote,
  TableRow,
  TagNote,
  TextItem,
  StickerItem,
  MapItem,
  MapKind,
  MapPin,
  Viewport,
} from "./types";
import { isFormula, offsetFormula, shiftFormula, type Shift } from "./formula";
import { docTitle } from "./html";
import { isStickerKind, STICKER_DEFAULT, STICKER_MAX, STICKER_MIN, stickerName } from "./stickers";
import { clampMapWidth, MAP_DEFAULT_W, MAP_DIM, mapKindInfo, mapSize } from "./maps";

/* ---------- Тогтмолууд ---------- */

export const NOTE_WIDTH = 280;
export const TAG_WIDTH = 264;
export const CARD_WIDTH = 236;
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;

/** Tag-ийн автомат өнгөнүүд. Ногоон нь «Done»-д зориулагдсан тул энд байхгүй. */
export const TAG_COLORS = [
  { bg: "#CFE3FF", dark: "#22344D", dot: "#3B7BE0" },
  { bg: "#FFD6E4", dark: "#4A2638", dot: "#D6457A" },
  { bg: "#E6DCFF", dark: "#34294F", dot: "#7A56D6" },
  { bg: "#FFE0C2", dark: "#4A3220", dot: "#D9822B" },
  { bg: "#CDEFEA", dark: "#1D3D39", dot: "#2B9C8C" },
];
export const DONE_COLOR = { bg: "#CDEFC4", dark: "#24402A", dot: "#3F9A45" };

export const tagColor = (t: { done: boolean; color: number }) =>
  t.done ? DONE_COLOR : TAG_COLORS[((t.color % TAG_COLORS.length) + TAG_COLORS.length) % TAG_COLORS.length];

const FIRST_SPOT = { x: 72, y: 52 };
const CASCADE = { x: 36, y: 30 };

export function emptyBoard(): BoardData {
  return {
    version: 2,
    days: {},
    tags: {},
    tables: {},
    notes: {},
    docs: {},
    texts: {},
    stickers: {},
    maps: {},
    frames: {},
    folders: {},
    links: {},
    // x = -1: картыг анх board-ын баруун талд автоматаар байрлуулна
    pendingCard: { x: -1, y: 52, z: 1 },
    viewport: { zoom: 1, panX: 0, panY: 0 },
    topZ: 1,
  };
}

/* ---------- Асуулгууд ---------- */

type WithItems = { items: Item[] };

export const isComplete = (n: WithItems) => n.items.length > 0 && n.items.every((i) => i.done);
export const hasPending = (n: WithItems) => n.items.some((i) => !i.done);

/** Шинэ өдрүүд эхэндээ: 12/10, 12/09, ... */
export function sortedDays(board: BoardData): DayNote[] {
  return Object.values(board.days).sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/** Tag-ууд үүссэн дарааллаар */
export function sortedTags(board: BoardData): TagNote[] {
  return Object.values(board.tags).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
}

export function sortedTables(board: BoardData): TableNote[] {
  return Object.values(board.tables).sort((a, b) => a.createdAt - b.createdAt);
}

export function pendingCount(board: BoardData): number {
  const open = (n: WithItems) => n.items.filter((i) => !i.done).length;
  let count = 0;
  for (const d of Object.values(board.days)) count += open(d);
  for (const t of Object.values(board.tags)) if (!t.hidden) count += open(t);
  return count;
}

/** Note-ийн боломжит хазайлт (градус). 0 байхгүй — бүгд бага зэрэг хазайна */
export const ROTATIONS = [-1, -0.5, 0.5, 1];

/** Өдрийн түлхүүр / tag-ийн нэрээс тогтмол хазайлт: -1°, -0.5°, 0.5°, 1°-ийн нэг */
export function rotationFor(key: string): number {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ROTATIONS[h % ROTATIONS.length];
}

/* ---------- Чат талбарын бичвэрийг задлах ---------- */

export type ParsedInput =
  | { type: "none" }
  | { type: "day"; text: string }
  | { type: "tag"; tag: string; text: string }
  | { type: "table"; title: string; cols: string[] }
  | { type: "plain"; text: string }
  | { type: "doc"; text: string }
  | { type: "text"; text: string };

export const normalizeTag = (tag: string) => tag.trim().replace(/^#+/, "").toLowerCase();

export function parseInput(raw: string): ParsedInput {
  const text = raw.trim();
  if (!text) return { type: "none" };
  const table = /^#table(?:\s+([\s\S]*))?$/i.exec(text);
  if (table) {
    const rest = (table[1] ?? "").trim();
    if (rest.includes("|")) {
      const cols = rest.split("|").map((c) => c.trim()).filter(Boolean);
      return { type: "table", title: "Хүснэгт", cols: cols.length ? cols : ["Багана 1", "Багана 2"] };
    }
    return { type: "table", title: rest || "Хүснэгт", cols: ["Багана 1", "Багана 2"] };
  }
  // #note / #тэмдэглэл — check-гүй энгийн note
  const plain = /^#(?:note|тэмдэглэл)(?:\s+([\s\S]*))?$/i.exec(text);
  if (plain) return { type: "plain", text: (plain[1] ?? "").trim() };
  // #doc / #хуудас — A4 Word хуудас
  const docm = /^#(?:doc|хуудас)(?:\s+([\s\S]*))?$/i.exec(text);
  if (docm) return { type: "doc", text: (docm[1] ?? "").trim() };
  // #text / #текст — дан бичвэр
  const textm = /^#(?:text|текст)(?:\s+([\s\S]*))?$/i.exec(text);
  if (textm) return { type: "text", text: (textm[1] ?? "").trim() };
  const tag = /^#([^\s#]+)\s+([\s\S]+)$/.exec(text);
  if (tag) return { type: "tag", tag: normalizeTag(tag[1]), text: tag[2].trim() };
  // Ганц "#ажил" — контентгүй тул юу ч үүсгэхгүй (чат талбар үүнийг бүрэн бичнэ)
  if (/^#[^\s#]*$/.test(text)) return { type: "none" };
  return { type: "day", text };
}

/** "#аж" гэж бичиж байхад таарах tag-ууд (бичиж дуусаагүй үед л) */
export function tagSuggestions(board: BoardData, draft: string): string[] {
  const m = /^#([^\s#]*)$/.exec(draft);
  if (!m) return [];
  const q = m[1].toLowerCase();
  const names = sortedTags(board)
    .map((t) => t.id)
    .filter((id) => id.startsWith(q));
  if ("table".startsWith(q)) names.push("table");
  if ("note".startsWith(q)) names.push("note");
  if ("doc".startsWith(q)) names.push("doc");
  if ("text".startsWith(q)) names.push("text");
  return names;
}

/* ---------- Байрлал ---------- */

export interface Point {
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Board дээр харагдаж буй note-уудын ойролцоо хэмжээ */
function occupied(board: BoardData): Box[] {
  const list = (n: Point & { items: Item[] }, w: number) => ({ x: n.x, y: n.y, w, h: 60 + n.items.length * 34 });
  return [
    ...Object.values(board.days).filter(hasPending).map((d) => list(d, NOTE_WIDTH)),
    ...Object.values(board.tags).filter((t) => !t.hidden).map((t) => list(t, TAG_WIDTH)),
    ...Object.values(board.tables)
      .filter((t) => !t.hidden)
      .map((t) => ({ x: t.x, y: t.y, w: tableWidth(t), h: 100 + t.rows.length * 33 })),
    ...Object.values(board.notes)
      .filter((n) => !n.hidden)
      .map((n) => ({ x: n.x, y: n.y, w: PLAIN_WIDTH, h: plainHeight(n.text) })),
    ...Object.values(board.folders).map((f) => ({ x: f.x, y: f.y, ...FOLDER_SIZE })),
    ...Object.values(board.docs)
      .filter((d) => !d.hidden)
      .map((d) => ({ x: d.x, y: d.y, ...docSize(d) })),
    ...Object.values(board.texts).map((t) => ({ x: t.x, y: t.y, ...textSize(t) })),
    ...Object.values(board.stickers).map((s) => ({ x: s.x, y: s.y, w: s.size, h: s.size })),
    ...Object.values(board.maps).map((m) => ({ x: m.x, y: m.y, ...mapSize(m) })),
  ];
}

const overlaps = (a: Box, b: Box, gap = 16) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** `start`-аас эхлэн ойр орчмоос бусад note-той давхцахгүй сул газар олно */
export function freeSpot(
  board: BoardData,
  start: Point = FIRST_SPOT,
  size: { w: number; h: number } = { w: NOTE_WIDTH, h: 150 },
): Point {
  const taken = occupied(board);
  const steps = [
    [0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [-1, 1], [2, 0], [2, 1],
    [0, -1], [1, -1], [-1, -1], [0, 2], [1, 2], [-1, 2], [2, -1], [2, 2],
  ];
  for (const [cx, cy] of steps) {
    const x = Math.round(start.x + cx * (Math.max(size.w, NOTE_WIDTH) + 24));
    const y = Math.round(start.y + cy * (size.h + 40));
    if (!taken.some((t) => overlaps({ x, y, ...size }, t))) return { x, y };
  }
  // Бүх ойр газар дүүрсэн бол бага зэрэг шилжүүлж давхарлана
  for (let i = 1; i < 14; i++) {
    const x = Math.round(start.x + CASCADE.x * i);
    const y = Math.round(start.y + CASCADE.y * i);
    if (!taken.some((n) => Math.abs(n.x - x) < 24 && Math.abs(n.y - y) < 24)) return { x, y };
  }
  return { x: Math.round(start.x), y: Math.round(start.y) };
}

function nextColor(board: BoardData): number {
  const used = new Set(Object.values(board.tags).map((t) => t.color));
  for (let i = 0; i < TAG_COLORS.length; i++) if (!used.has(i)) return i;
  return Object.keys(board.tags).length % TAG_COLORS.length;
}

/* ---------- Дотоод туслахууд ---------- */

const newItem = (id: string, text: string, now: number): Item => ({
  id,
  text,
  done: false,
  createdAt: now,
  updatedAt: now,
});

type NoteOf<K extends ListKind> = K extends "days" ? DayNote : TagNote;

function getList<K extends ListKind>(board: BoardData, kind: K, id: string): NoteOf<K> | undefined {
  return (board[kind] as Record<string, NoteOf<K>>)[id];
}

function putList<K extends ListKind>(board: BoardData, kind: K, note: NoteOf<K>): BoardData {
  if (kind === "tags") {
    // Бүх мөр check болмогц автоматаар Done (ногоон, ✓); дахин хийгдээгүй мөр гарвал болиулна
    const prev = board.tags[note.id];
    const was = !!prev && isComplete(prev);
    const now = isComplete(note);
    if (now && !was) note = { ...note, done: true };
    else if (!now && was) note = { ...note, done: false };
  }
  return { ...board, [kind]: { ...board[kind], [note.id]: note } };
}

function updateItems(
  board: BoardData,
  kind: ListKind,
  id: string,
  fn: (items: Item[]) => Item[],
  now: number,
): BoardData {
  const note = getList(board, kind, id);
  if (!note) return board;
  return putList(board, kind, { ...note, items: fn(note.items), updatedAt: now });
}

function putTable(board: BoardData, t: TableNote): BoardData {
  return { ...board, tables: { ...board.tables, [t.id]: t } };
}

function updateTable(board: BoardData, id: string, fn: (t: TableNote) => TableNote, now: number) {
  const t = board.tables[id];
  if (!t) return board;
  return putTable(board, { ...fn(t), updatedAt: now });
}

function without<T>(rec: Record<string, T>, id: string): Record<string, T> {
  const next = { ...rec };
  delete next[id];
  return next;
}

/* ---------- Мөр нэмэх ---------- */

/**
 * Чат талбараас ирсэн энгийн мөрийг ӨНӨӨДРИЙН note-д нэмнэ.
 * Өнгөрсөн өдрүүдэд шинэ мөр хэзээ ч нэмэгдэхгүй.
 */
/**
 * Шинэ өдрийн note-ийг өмнөх өдрийнхийн хажууд тавих эхлэх цэг.
 * Board дээр харагдаж буй хамгийн сүүлийн өдрийг сонгоно; тийм байхгүй бол
 * дууссан ч гэсэн хамгийн сүүлийн өдрийн байрлалыг (тэр газар одоо хоосон).
 */
export function previousDaySpot(board: BoardData, todayKey: string): Point | null {
  const before = Object.values(board.days)
    .filter((d) => d.id < todayKey)
    .sort((a, b) => (a.id < b.id ? 1 : -1));
  const prev = before.find(hasPending) ?? before[0];
  return prev ? { x: prev.x, y: prev.y } : null;
}

export function addItem(
  board: BoardData,
  text: string,
  todayKey: string,
  now: number,
  id: string,
  spot?: Point,
): BoardData {
  const clean = text.trim();
  if (!clean) return board;
  const topZ = board.topZ + 1;
  const existing = board.days[todayKey];
  if (existing) {
    return {
      ...putList(board, "days", { ...existing, items: [...existing.items, newItem(id, clean, now)], z: topZ, updatedAt: now }),
      topZ,
    };
  }
  const p = freeSpot(board, previousDaySpot(board, todayKey) ?? spot);
  const day: DayNote = {
    id: todayKey,
    x: p.x,
    y: p.y,
    rot: rotationFor(todayKey),
    z: topZ,
    items: [newItem(id, clean, now)],
    createdAt: now,
    updatedAt: now,
  };
  return { ...putList(board, "days", day), topZ };
}

/** "#ажил Тайлан бичих" → #ажил note-д нэмнэ. Байхгүй бол шинэ өнгөтэй note үүснэ. */
export function addTagItem(
  board: BoardData,
  tagName: string,
  text: string,
  now: number,
  id: string,
  spot?: Point,
): BoardData {
  const tag = normalizeTag(tagName);
  const clean = text.trim();
  if (!tag || !clean) return board;
  const topZ = board.topZ + 1;
  const existing = board.tags[tag];
  if (existing) {
    return {
      ...putList(board, "tags", {
        ...existing,
        items: [...existing.items, newItem(id, clean, now)],
        hidden: false,
        z: topZ,
        updatedAt: now,
      }),
      topZ,
    };
  }
  const p = freeSpot(board, spot);
  const note: TagNote = {
    id: tag,
    color: nextColor(board),
    done: false,
    hidden: false,
    x: p.x,
    y: p.y,
    rot: rotationFor(tag),
    z: topZ,
    items: [newItem(id, clean, now)],
    createdAt: now,
    updatedAt: now,
  };
  return { ...putList(board, "tags", note), topZ };
}

export function addTable(
  board: BoardData,
  title: string,
  cols: string[],
  now: number,
  id: string,
  rowId: string,
  spot?: Point,
  /** Хэдэн мөртэй болохыг урьдчилан мэдвэл (paste) сул газрыг зөв олно */
  rowsHint = 1,
): BoardData {
  const columns = cols.length ? cols : ["Багана 1", "Багана 2"];
  // Хүснэгтийн бодит хэмжээгээр сул газар хайна — өргөн хүснэгт хөршөө дарахгүй
  const p = freeSpot(board, spot, { w: tableWidth({ cols: columns }), h: 100 + rowsHint * 33 });
  const topZ = board.topZ + 1;
  const table: TableNote = {
    id,
    title: title.trim() || "Хүснэгт",
    cols: columns,
    rows: [{ id: rowId, cells: columns.map(() => "") }],
    done: false,
    hidden: false,
    x: p.x,
    y: p.y,
    rot: 0, // хүснэгт хазайлтгүй
    z: topZ,
    createdAt: now,
    updatedAt: now,
  };
  return { ...putTable(board, table), topZ };
}

/** Note-ийн сүүлийн мөрийн ард Enter дарахад хоосон мөр нэмнэ */
export function insertBlankItem(
  board: BoardData,
  kind: ListKind,
  noteId: string,
  afterItemId: string,
  id: string,
  now: number,
): BoardData {
  return updateItems(
    board,
    kind,
    noteId,
    (items) => {
      const at = items.findIndex((i) => i.id === afterItemId);
      const next = [...items];
      next.splice(at < 0 ? items.length : at + 1, 0, newItem(id, "", now));
      return next;
    },
    now,
  );
}

/** Өнгөрсөн өдөрт шинэ мөр нэмэхгүй; өнөөдөр болон tag note-д нэмнэ */
export const canAddItems = (kind: ListKind, noteId: string, todayKey: string) =>
  kind === "tags" || noteId === todayKey;

/* ---------- Мөр засах ---------- */

export function toggleItem(board: BoardData, kind: ListKind, noteId: string, itemId: string, now: number) {
  return updateItems(
    board,
    kind,
    noteId,
    (items) => items.map((i) => (i.id === itemId ? { ...i, done: !i.done, updatedAt: now } : i)),
    now,
  );
}

/** Өнгөрсөн өдрийн мөрийг ч засаж болно — зөвхөн шинээр нэмэхгүй */
export function editItem(board: BoardData, kind: ListKind, noteId: string, itemId: string, text: string, now: number) {
  return updateItems(
    board,
    kind,
    noteId,
    (items) => items.map((i) => (i.id === itemId ? { ...i, text, updatedAt: now } : i)),
    now,
  );
}

export function removeItem(
  board: BoardData,
  kind: ListKind,
  noteId: string,
  itemId: string,
  now: number,
): { board: BoardData; removed: Removed | null } {
  const note = getList(board, kind, noteId);
  if (!note) return { board, removed: null };
  const index = note.items.findIndex((i) => i.id === itemId);
  if (index < 0) return { board, removed: null };
  const item = note.items[index];
  const items = note.items.filter((i) => i.id !== itemId);
  if (kind === "days" && items.length === 0) {
    // Хоосон өдөр үлдээхгүй
    return {
      board: { ...board, days: without(board.days, noteId) },
      removed: { kind: "item", noteKind: kind, noteId, index, item, note },
    };
  }
  return {
    board: putList(board, kind, { ...note, items, updatedAt: now }),
    removed: { kind: "item", noteKind: kind, noteId, index, item },
  };
}

/** Хэзээ ч бичээгүй хоосон мөрийг чимээгүй хасна (буцаах шаардлагагүй) */
export function dropBlankItem(board: BoardData, kind: ListKind, noteId: string, itemId: string): BoardData {
  const note = getList(board, kind, noteId);
  const item = note?.items.find((i) => i.id === itemId);
  if (!note || !item || item.text.trim()) return board;
  const items = note.items.filter((i) => i.id !== itemId);
  if (kind === "days" && items.length === 0) return { ...board, days: without(board.days, noteId) };
  return putList(board, kind, { ...note, items });
}

/* ---------- Note: байрлал, цэс ---------- */

export type PlacedKind = "days" | "tags" | "tables" | "notes" | "folders" | "docs" | "texts" | "stickers" | "maps";

export function moveNote(board: BoardData, kind: PlacedKind, id: string, x: number, y: number): BoardData {
  const n = board[kind][id];
  if (!n) return board;
  return { ...board, [kind]: { ...board[kind], [id]: { ...n, x: Math.round(x), y: Math.round(y) } } };
}

export function bringToFront(board: BoardData, kind: PlacedKind, id: string): BoardData {
  const n = board[kind][id];
  if (!n || n.z === board.topZ) return board;
  const topZ = board.topZ + 1;
  return { ...board, [kind]: { ...board[kind], [id]: { ...n, z: topZ } }, topZ };
}

export function moveCard(board: BoardData, x: number, y: number): BoardData {
  return { ...board, pendingCard: { ...board.pendingCard, x: Math.round(x), y: Math.round(y) } };
}

export const CARD_MIN = { w: 200, h: 140 };
export const CARD_MAX = { w: 520, h: 1200 };

/** «Хийгдээгүй» картын өргөн, өндрийг баруун доод булангаас тааруулна */
export function resizeCard(board: BoardData, w: number, h: number): BoardData {
  const cw = Math.round(Math.min(CARD_MAX.w, Math.max(CARD_MIN.w, w)));
  const ch = Math.round(Math.min(CARD_MAX.h, Math.max(CARD_MIN.h, h)));
  return { ...board, pendingCard: { ...board.pendingCard, w: cw, h: ch } };
}

/** «Хийгдээгүй» картыг эвхэх / дэлгэх */
export function setCardCollapsed(board: BoardData, collapsed: boolean): BoardData {
  return { ...board, pendingCard: { ...board.pendingCard, collapsed } };
}

export function bringCardToFront(board: BoardData): BoardData {
  if (board.pendingCard.z === board.topZ) return board;
  const topZ = board.topZ + 1;
  return { ...board, pendingCard: { ...board.pendingCard, z: topZ }, topZ };
}

function updateExtra(board: BoardData, kind: ExtraKind, id: string, patch: Partial<TagNote & TableNote>, now: number) {
  const n = board[kind][id];
  if (!n) return board;
  return { ...board, [kind]: { ...board[kind], [id]: { ...n, ...patch, updatedAt: now } } };
}

export const setHidden = (board: BoardData, kind: ExtraKind, id: string, hidden: boolean, now: number) =>
  updateExtra(board, kind, id, { hidden }, now);

export function toggleNoteDone(board: BoardData, kind: ExtraKind, id: string, now: number) {
  const n = board[kind][id];
  return n ? updateExtra(board, kind, id, { done: !n.done }, now) : board;
}

/** Дараагийн өнгө рүү шилжүүлнэ. «Done» байсан бол түүнийг болиулна. */
export function cycleTagColor(board: BoardData, id: string, now: number, kind: "tags" | "notes" = "tags") {
  const t = board[kind][id];
  if (!t) return board;
  // Note хүрээ дотор байвал тэр хүрээний бусад note-уудын өнгийг алгасна
  const taken = new Set<number>();
  for (const f of Object.values(board.frames)) {
    const members = frameMembers(board, f.id);
    if (!members.some((m) => m.kind === kind && m.id === id)) continue;
    for (const m of members) {
      if ((m.kind !== "tags" && m.kind !== "notes") || (m.kind === kind && m.id === id)) continue;
      const o = board[m.kind][m.id];
      if (o && !o.done) taken.add(o.color);
    }
  }
  const n = TAG_COLORS.length;
  let color = (t.color + 1) % n;
  for (let i = 1; i <= n; i++) {
    const c = (t.color + i) % n;
    if (!taken.has(c)) {
      color = c;
      break;
    }
  }
  return updateExtra(board, kind, id, { color, done: false }, now);
}

/* ---------- Энгийн note (check-гүй) ---------- */

export const PLAIN_WIDTH = 240;
/** Ойролцоо өндөр — сул газар хайхад */
const plainHeight = (text: string) => 56 + Math.max(1, text.split("\n").length) * 22;

export function sortedPlain(board: BoardData): PlainNote[] {
  return Object.values(board.notes).sort((a, b) => a.createdAt - b.createdAt);
}

export function addPlainNote(board: BoardData, text: string, now: number, id: string, spot: Point = FIRST_SPOT): BoardData {
  const used = Object.values(board.notes).map((n) => n.color);
  const color = Array.from({ length: TAG_COLORS.length }, (_, i) => i).find((i) => !used.includes(i)) ?? used.length % TAG_COLORS.length;
  const topZ = board.topZ + 1;
  const pos = freeSpot(board, spot, { w: PLAIN_WIDTH, h: plainHeight(text) });
  const note: PlainNote = {
    id,
    ...pos,
    rot: rotationFor(id),
    z: topZ,
    text,
    color,
    done: false,
    hidden: false,
    createdAt: now,
    updatedAt: now,
  };
  return { ...board, notes: { ...board.notes, [id]: note }, topZ };
}

export function editPlainNote(board: BoardData, id: string, text: string, now: number): BoardData {
  const n = board.notes[id];
  if (!n || n.text === text) return board;
  return { ...board, notes: { ...board.notes, [id]: { ...n, text, updatedAt: now } } };
}

export function removeNote(board: BoardData, kind: ExtraKind, id: string): { board: BoardData; removed: Removed | null } {
  const note = board[kind][id];
  if (!note) return { board, removed: null };
  return {
    board: { ...board, [kind]: without(board[kind] as Record<string, TagNote | TableNote | PlainNote>, id) },
    removed: { kind: "note", noteKind: kind, note },
  };
}

/* ---------- Хүснэгт ---------- */

export const COL_WIDTH = 108;
export const COL_MIN = 48;
export const COL_MAX = 600;
const clampCol = (w: number) => Math.round(Math.min(COL_MAX, Math.max(COL_MIN, w)));

/** Багана бүрийн өргөн (хадгалаагүй бол анхны өргөн) */
export const columnWidths = (t: Pick<TableNote, "cols" | "widths">) =>
  t.cols.map((_, i) => t.widths?.[i] ?? COL_WIDTH);

/** Хүснэгт note-ийн нийт өргөн */
export const tableWidth = (t: Pick<TableNote, "cols" | "widths">) =>
  Math.max(240, columnWidths(t).reduce((a, b) => a + b, 0) + 32);

/** Багана нэмэх/хасахад өргөнийг дагуулж засна */
function widthsFor(t: TableNote, n: number): number[] | undefined {
  if (!t.widths) return undefined;
  const w = t.widths.slice(0, n);
  while (w.length < n) w.push(COL_WIDTH);
  return w;
}

export function setColumnWidth(board: BoardData, id: string, ci: number, width: number, now: number) {
  return updateTable(
    board,
    id,
    (t) => {
      const w = columnWidths(t);
      if (ci < 0 || ci >= w.length) return t;
      w[ci] = clampCol(width);
      return { ...t, widths: w };
    },
    now,
  );
}

export const renameTable = (board: BoardData, id: string, title: string, now: number) =>
  updateTable(board, id, (t) => ({ ...t, title: title.trim() || "Хүснэгт" }), now);

export const setColumn = (board: BoardData, id: string, ci: number, name: string, now: number) =>
  updateTable(board, id, (t) => ({ ...t, cols: t.cols.map((c, i) => (i === ci ? name : c)) }), now);

export const setCell = (board: BoardData, id: string, rowId: string, ci: number, value: string, now: number) =>
  updateTable(
    board,
    id,
    (t) => ({
      ...t,
      rows: t.rows.map((r) => (r.id === rowId ? { ...r, cells: r.cells.map((c, i) => (i === ci ? value : c)) } : r)),
    }),
    now,
  );

/** Мөр/багана нэмэх, устгахад томьёонуудын холбоосыг Excel шиг шилжүүлнэ */
function shiftCells(rows: TableRow[], s: Shift): TableRow[] {
  return rows.map((r) => (r.cells.some((c) => c.trimStart().startsWith("=")) ? { ...r, cells: r.cells.map((c) => shiftFormula(c, s)) } : r));
}

export const addRow = (board: BoardData, id: string, afterIndex: number, rowId: string, now: number) =>
  updateTable(
    board,
    id,
    (t) => {
      const at = Math.min(afterIndex + 1, t.rows.length);
      const rows = shiftCells(t.rows, { axis: "row", at, delta: 1 });
      rows.splice(at, 0, { id: rowId, cells: t.cols.map(() => "") });
      return { ...t, rows };
    },
    now,
  );

export const addColumn = (board: BoardData, id: string, now: number) =>
  updateTable(
    board,
    id,
    (t) => ({
      ...t,
      cols: [...t.cols, `Багана ${t.cols.length + 1}`],
      widths: widthsFor(t, t.cols.length + 1),
      rows: t.rows.map((r) => ({ ...r, cells: [...r.cells, ""] })),
    }),
    now,
  );

const isDefaultColumn = (name: string) => !name.trim() || /^Багана \d+$/.test(name.trim());

/**
 * Хүснэгтийг хамгийн багадаа хэдэн багана/мөртэй байлгах вэ:
 * бичигдсэн нүд, өөрөө нэр өгсөн баганыг хэзээ ч хасахгүй.
 */
export function tableMinSize(t: TableNote): { cols: number; rows: number } {
  let cols = 1;
  t.cols.forEach((c, ci) => {
    if (!isDefaultColumn(c) || t.rows.some((r) => (r.cells[ci] ?? "").trim())) cols = ci + 1;
  });
  let rows = 1;
  t.rows.forEach((r, ri) => {
    if (r.cells.some((c) => c.trim())) rows = ri + 1;
  });
  return { cols, rows };
}

/** Баруун доод булангаас татахад: багана, мөрийн тоог өөрчилнө (хоосон хэсгийг л хасна) */
export function resizeTable(
  board: BoardData,
  id: string,
  cols: number,
  rows: number,
  now: number,
  makeId: () => string,
): BoardData {
  const t = board.tables[id];
  if (!t) return board;
  const min = tableMinSize(t);
  const nc = Math.max(min.cols, Math.round(cols));
  const nr = Math.max(min.rows, Math.round(rows));
  if (nc === t.cols.length && nr === t.rows.length) return board;
  return updateTable(
    board,
    id,
    (x) => {
      const names = x.cols.slice(0, nc);
      while (names.length < nc) names.push(`Багана ${names.length + 1}`);
      const list = x.rows.slice(0, nr).map((r) => ({ ...r, cells: names.map((_, i) => r.cells[i] ?? "") }));
      while (list.length < nr) list.push({ id: makeId(), cells: names.map(() => "") });
      return { ...x, cols: names, widths: widthsFor(x, nc), rows: list };
    },
    now,
  );
}

export function removeRow(board: BoardData, id: string, rowId: string, now: number) {
  const t = board.tables[id];
  const index = t ? t.rows.findIndex((r) => r.id === rowId) : -1;
  if (!t || index < 0) return { board, removed: null };
  const row = t.rows[index];
  return {
    board: updateTable(
      board,
      id,
      (x) => ({ ...x, rows: shiftCells(x.rows.filter((r) => r.id !== rowId), { axis: "row", at: index, delta: -1 }) }),
      now,
    ),
    removed: { kind: "row", tableId: id, index, row, table: t } as Removed,
  };
}

/** Сүүлийн нэг баганыг устгахгүй */
export function removeColumn(board: BoardData, id: string, ci: number, now: number) {
  const t = board.tables[id];
  if (!t || t.cols.length <= 1 || ci < 0 || ci >= t.cols.length) return { board, removed: null };
  const removed: Removed = {
    kind: "column",
    tableId: id,
    index: ci,
    name: t.cols[ci],
    cells: t.rows.map((r) => r.cells[ci] ?? ""),
    table: t,
  };
  return {
    board: updateTable(
      board,
      id,
      (x) => ({
        ...x,
        cols: x.cols.filter((_, i) => i !== ci),
        widths: x.widths?.filter((_, i) => i !== ci),
        rows: shiftCells(
          x.rows.map((r) => ({ ...r, cells: r.cells.filter((_, i) => i !== ci) })),
          { axis: "col", at: ci, delta: -1 },
        ),
      }),
      now,
    ),
    removed,
  };
}

/**
 * Excel / Numbers-оос хуулсан хүснэгтийг (таб, мөрөөр тусгаарласан) задлана.
 * `"..."` хашилттай нүд дотор мөр шилжилт, таб байж болно.
 */
export function parseClipboardGrid(text: string): string[][] {
  const src = text.replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let i = 0;
  let quoted = false;
  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 2;
        continue;
      }
      if (ch === '"') quoted = false;
      else cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === "\t") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
    i++;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.slice(0, 500).map((r) => r.slice(0, 26).map((c) => c.trim()));
}

/** Олон нүдтэй paste мөн эсэх (нэг утга бол энгийн paste) */
export const isGridPaste = (text: string) => /[\t\n]/.test(text.replace(/[\r\n]+$/, ""));

/**
 * Хуулсан нүднүүдийг (startRow, startCol)-оос эхлэн бөглөнө; хүрэлцэхгүй бол мөр, багана нэмнэ.
 * startRow = -1: толгой мөрөнд — эхний мөр нь баганын нэр болно.
 */
export function pasteGrid(
  board: BoardData,
  id: string,
  startRow: number,
  startCol: number,
  grid: string[][],
  now: number,
  makeId: () => string,
): { board: BoardData; removed: Removed | null } {
  const t = board.tables[id];
  if (!t || !grid.length) return { board, removed: null };
  const width = Math.max(...grid.map((r) => r.length));
  const header = startRow < 0 ? grid[0] : null;
  const body = startRow < 0 ? grid.slice(1) : grid;
  const r0 = Math.max(0, startRow);
  const nc = Math.max(t.cols.length, startCol + width);
  const nr = Math.max(t.rows.length, r0 + body.length);

  const cols = [...t.cols];
  while (cols.length < nc) cols.push(`Багана ${cols.length + 1}`);
  if (header) header.forEach((v, i) => (cols[startCol + i] = v || cols[startCol + i]));
  const rows = t.rows.map((r) => ({ ...r, cells: cols.map((_, i) => r.cells[i] ?? "") }));
  while (rows.length < nr) rows.push({ id: makeId(), cells: cols.map(() => "") });
  body.forEach((line, ri) =>
    line.forEach((v, ci) => {
      rows[r0 + ri].cells[startCol + ci] = v;
    }),
  );
  return {
    board: updateTable(board, id, (x) => ({ ...x, cols, widths: widthsFor(x, nc), rows }), now),
    removed: { kind: "paste", tableId: id, table: t, rows: grid.length, cols: width },
  };
}

/**
 * Excel-ийн fill handle: (ri, ci) нүдийг доош эсвэл баруун тийш `count` нүдэнд хуулна.
 * Томьёоны холбоос мөр/багана бүрт тохирно (=B1*C1 → =B2*C2). Доош хүснэгтээс хэтэрвэл мөр нэмнэ.
 */
export function fillCells(
  board: BoardData,
  id: string,
  ri: number,
  ci: number,
  dir: "down" | "right",
  count: number,
  now: number,
  makeId: () => string,
): { board: BoardData; removed: Removed | null } {
  const t = board.tables[id];
  const src = t?.rows[ri]?.cells[ci];
  if (!t || src === undefined || count <= 0) return { board, removed: null };
  const n = dir === "right" ? Math.min(count, t.cols.length - 1 - ci) : Math.min(count, 200);
  if (n <= 0) return { board, removed: null };
  const rows = t.rows.map((r) => ({ ...r, cells: [...r.cells] }));
  while (dir === "down" && rows.length < ri + 1 + n) rows.push({ id: makeId(), cells: t.cols.map(() => "") });
  for (let k = 1; k <= n; k++) {
    const value = isFormula(src) ? offsetFormula(src, dir === "down" ? k : 0, dir === "right" ? k : 0) : src;
    if (dir === "down") rows[ri + k].cells[ci] = value;
    else rows[ri].cells[ci + k] = value;
  }
  return {
    board: updateTable(board, id, (x) => ({ ...x, rows }), now),
    removed: { kind: "fill", tableId: id, table: t, count: n },
  };
}

/**
 * Сонгосон мужийн (r1..r2, c1..c2) нүднүүдийг хоосолно (Delete эсвэл ⌘X).
 * Хоосон нүд л байсан бол юу ч өөрчлөхгүй.
 */
export function clearCells(
  board: BoardData,
  id: string,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  now: number,
  cut = false,
): { board: BoardData; removed: Removed | null } {
  const t = board.tables[id];
  if (!t) return { board, removed: null };
  let count = 0;
  const rows = t.rows.map((r, ri) => {
    if (ri < Math.min(r1, r2) || ri > Math.max(r1, r2)) return r;
    const cells = r.cells.map((v, ci) => {
      if (ci < Math.min(c1, c2) || ci > Math.max(c1, c2) || v === "") return v;
      count++;
      return "";
    });
    return { ...r, cells };
  });
  if (!count) return { board, removed: null };
  return {
    board: updateTable(board, id, (x) => ({ ...x, rows }), now),
    removed: { kind: "clear", tableId: id, table: t, count, cut },
  };
}

/** Чат талбарт хүснэгт paste хийхэд: эхний мөр нь баганын нэр */
export function tableFromGrid(
  board: BoardData,
  grid: string[][],
  now: number,
  id: string,
  makeId: () => string,
  spot?: Point,
): BoardData {
  const width = Math.max(...grid.map((r) => r.length));
  const cols = Array.from({ length: width }, (_, i) => grid[0]?.[i] || `Багана ${i + 1}`);
  let b = addTable(board, "Хүснэгт", cols, now, id, makeId(), spot, Math.max(1, grid.length - 1));
  const body = grid.slice(1);
  if (!body.length) return b;
  b = pasteGrid(b, id, 0, 0, body, now, makeId).board;
  return b;
}

/* ---------- Хүрээ ---------- */

export function addFrame(board: BoardData, rect: { x: number; y: number; w: number; h: number }, id: string, now: number) {
  const frame: Frame = {
    id,
    name: "",
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    w: Math.max(120, Math.round(rect.w)),
    h: Math.max(80, Math.round(rect.h)),
    createdAt: now,
    updatedAt: now,
  };
  return { ...board, frames: { ...board.frames, [id]: frame } };
}

export function renameFrame(board: BoardData, id: string, name: string, now: number) {
  const f = board.frames[id];
  if (!f) return board;
  return { ...board, frames: { ...board.frames, [id]: { ...f, name: name.trim() || "Нэргүй хүрээ", updatedAt: now } } };
}

export function resizeFrame(board: BoardData, id: string, w: number, h: number) {
  const f = board.frames[id];
  if (!f) return board;
  return {
    ...board,
    frames: { ...board.frames, [id]: { ...f, w: Math.max(180, Math.round(w)), h: Math.max(120, Math.round(h)) } },
  };
}

export interface Member {
  kind: ExtraKind | "folders" | "texts" | "stickers" | "maps";
  id: string;
  x: number;
  y: number;
}

/** Зүүн дээд булан нь хүрээн дотор байгаа tag/table note-ууд (өдрийн note орохгүй) */
export function frameMembers(board: BoardData, frameId: string): Member[] {
  const f = board.frames[frameId];
  if (!f) return [];
  const inside = (n: { x: number; y: number }) => n.x >= f.x && n.x <= f.x + f.w && n.y >= f.y && n.y <= f.y + f.h;
  const out: Member[] = [];
  for (const t of Object.values(board.tags)) if (!t.hidden && inside(t)) out.push({ kind: "tags", id: t.id, x: t.x, y: t.y });
  for (const t of Object.values(board.tables)) if (!t.hidden && inside(t)) out.push({ kind: "tables", id: t.id, x: t.x, y: t.y });
  for (const n of Object.values(board.notes)) if (!n.hidden && inside(n)) out.push({ kind: "notes", id: n.id, x: n.x, y: n.y });
  for (const n of Object.values(board.folders)) if (inside(n)) out.push({ kind: "folders", id: n.id, x: n.x, y: n.y });
  for (const n of Object.values(board.docs)) if (!n.hidden && inside(n)) out.push({ kind: "docs", id: n.id, x: n.x, y: n.y });
  for (const n of Object.values(board.texts)) if (inside(n)) out.push({ kind: "texts", id: n.id, x: n.x, y: n.y });
  for (const n of Object.values(board.stickers)) if (inside(n)) out.push({ kind: "stickers", id: n.id, x: n.x, y: n.y });
  for (const n of Object.values(board.maps)) if (inside(n)) out.push({ kind: "maps", id: n.id, x: n.x, y: n.y });
  return out;
}

/** Хүрээг чирэхэд: хүрээ болон эхэнд нь бүртгэсэн гишүүдийг хамт зөөнө */
export function placeFrame(
  board: BoardData,
  frameId: string,
  origin: Point,
  members: Member[],
  dx: number,
  dy: number,
): BoardData {
  const f = board.frames[frameId];
  if (!f) return board;
  let next: BoardData = {
    ...board,
    frames: { ...board.frames, [frameId]: { ...f, x: Math.round(origin.x + dx), y: Math.round(origin.y + dy) } },
  };
  for (const m of members) next = moveNote(next, m.kind, m.id, m.x + dx, m.y + dy);
  return next;
}

export function removeFrame(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const frame = board.frames[id];
  if (!frame) return { board, removed: null };
  return { board: { ...board, frames: without(board.frames, id) }, removed: { kind: "frame", frame } };
}

/* ---------- Холбох зураас ---------- */

const sameEnd = (a: LinkEnd, b: LinkEnd) => a.kind === b.kind && a.id === b.id;

/** Хоёр note-ийг зураасаар холбоно. Өөртэйгөө эсвэл аль хэдийн холбогдсон бол өөрчлөхгүй. */
export function addLink(board: BoardData, from: LinkEnd, to: LinkEnd, id: string, now: number): BoardData {
  if (sameEnd(from, to)) return board;
  const dup = Object.values(board.links).some(
    (l) => (sameEnd(l.from, from) && sameEnd(l.to, to)) || (sameEnd(l.from, to) && sameEnd(l.to, from)),
  );
  if (dup) return board;
  const link: Link = { id, from, to, arrow: true, createdAt: now, updatedAt: now };
  return { ...board, links: { ...board.links, [id]: link } };
}

export function toggleLinkArrow(board: BoardData, id: string, now: number): BoardData {
  const l = board.links[id];
  if (!l) return board;
  return { ...board, links: { ...board.links, [id]: { ...l, arrow: !l.arrow, updatedAt: now } } };
}

/** Зураасны чиглэлийг эргүүлнэ (сум нөгөө талд шилжинэ) */
export function reverseLink(board: BoardData, id: string, now: number): BoardData {
  const l = board.links[id];
  if (!l) return board;
  return { ...board, links: { ...board.links, [id]: { ...l, from: l.to, to: l.from, updatedAt: now } } };
}

export function removeLink(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const link = board.links[id];
  if (!link) return { board, removed: null };
  return { board: { ...board, links: without(board.links, id) }, removed: { kind: "link", link } };
}

/** Холбоосын төгсгөл board дээр харагдаж байгаа эсэх (нуусан, дууссан, устгасан бол зурахгүй) */
export function endVisible(board: BoardData, e: LinkEnd): boolean {
  if (e.kind === "days") return !!board.days[e.id] && hasPending(board.days[e.id]);
  if (e.kind === "folders") return !!board.folders[e.id];
  if (e.kind === "texts") return !!board.texts[e.id];
  const n = board[e.kind][e.id];
  return !!n && !n.hidden;
}

/* ---------- Word хуудас (A4) ---------- */

/** A4 (210 × 297 мм) — 72 dpi-д 595 × 842 */
export const DOC_SIZE = { w: 595, h: 842 };
/** Хуудасны зах (1 инч) */
export const DOC_MARGIN = 72;
/** Олон хуудасны хоорондох зай */
export const DOC_GAP = 24;

/** Хуудасны хэмжээ: хэвтээ бол өргөн, өндөр солигдоно */
export function docSize(d: { orient?: "landscape" }): { w: number; h: number } {
  return d.orient === "landscape" ? { w: DOC_SIZE.h, h: DOC_SIZE.w } : DOC_SIZE;
}

export function setDocOrient(board: BoardData, id: string, orient: "portrait" | "landscape", now: number): BoardData {
  const d = board.docs[id];
  if (!d || (d.orient ?? "portrait") === orient) return board;
  const next: DocPage = { ...d, updatedAt: now };
  if (orient === "landscape") next.orient = "landscape";
  else delete next.orient;
  return { ...board, docs: { ...board.docs, [id]: next } };
}

export function sortedDocs(board: BoardData): DocPage[] {
  return Object.values(board.docs).sort((a, b) => a.createdAt - b.createdAt);
}

export function addDoc(board: BoardData, html: string, now: number, id: string, spot: Point = FIRST_SPOT): BoardData {
  const topZ = board.topZ + 1;
  const pos = freeSpot(board, spot, DOC_SIZE);
  const doc: DocPage = { id, ...pos, rot: 0, z: topZ, html, done: false, hidden: false, createdAt: now, updatedAt: now };
  return { ...board, docs: { ...board.docs, [id]: doc }, topZ };
}

export function editDoc(board: BoardData, id: string, html: string, now: number): BoardData {
  const d = board.docs[id];
  if (!d || d.html === html) return board;
  return { ...board, docs: { ...board.docs, [id]: { ...d, html, updatedAt: now } } };
}

/* ---------- Дан бичвэр ---------- */

/** Бичвэрийн өнгө: 0 — үндсэн (өдөр/шөнийн горимд тохирно); CSS .tc-0 … .tc-7 */
export const TEXT_COLORS = ["Үндсэн", "Улаан", "Улбар шар", "Шар", "Ногоон", "Цэнхэр", "Ягаан", "Саарал"];
/** Үсгийн хэмжээний шатууд (px) */
export const TEXT_SIZES = [12, 14, 16, 20, 24, 28, 32, 40, 48, 64, 80, 96, 128];
export const TEXT_DEFAULT_SIZE = 24;

/** Ойролцоо хэмжээ (сул газар олох, дэлгэцэнд харагдах эсэх) */
export function textSize(t: Pick<TextItem, "text" | "size" | "bold">): { w: number; h: number } {
  const lines = (t.text || " ").split("\n");
  const longest = Math.max(1, ...lines.map((l) => l.length));
  return { w: Math.max(80, Math.round(longest * t.size * (t.bold ? 0.62 : 0.56)) + 16), h: Math.round(lines.length * t.size * 1.3) + 12 };
}

export function textStep(size: number, dir: 1 | -1): number {
  if (dir > 0) return TEXT_SIZES.find((s) => s > size) ?? TEXT_SIZES[TEXT_SIZES.length - 1];
  return [...TEXT_SIZES].reverse().find((s) => s < size) ?? TEXT_SIZES[0];
}

export function sortedTexts(board: BoardData): TextItem[] {
  return Object.values(board.texts).sort((a, b) => a.createdAt - b.createdAt);
}

export function addText(board: BoardData, text: string, now: number, id: string, spot: Point = FIRST_SPOT, size = TEXT_DEFAULT_SIZE): BoardData {
  const topZ = board.topZ + 1;
  const pos = freeSpot(board, spot, textSize({ text: text || "Бичвэр", size }));
  const t: TextItem = { id, ...pos, z: topZ, text, color: 0, size, createdAt: now, updatedAt: now };
  return { ...board, texts: { ...board.texts, [id]: t }, topZ };
}

export function editText(board: BoardData, id: string, text: string, now: number): BoardData {
  const t = board.texts[id];
  if (!t || t.text === text) return board;
  return { ...board, texts: { ...board.texts, [id]: { ...t, text, updatedAt: now } } };
}

/** Өнгө, хэмжээ, тод */
export function styleText(board: BoardData, id: string, patch: Partial<Pick<TextItem, "color" | "size" | "bold">>, now: number): BoardData {
  const t = board.texts[id];
  if (!t) return board;
  const next: TextItem = { ...t, ...patch, updatedAt: now };
  next.size = Math.min(TEXT_SIZES[TEXT_SIZES.length - 1], Math.max(TEXT_SIZES[0], Math.round(next.size)));
  next.color = Math.min(TEXT_COLORS.length - 1, Math.max(0, Math.round(next.color)));
  if (!next.bold) delete next.bold;
  if (next.color === t.color && next.size === t.size && !!next.bold === !!t.bold) return board;
  return { ...board, texts: { ...board.texts, [id]: next } };
}

export function removeText(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const text = board.texts[id];
  if (!text) return { board, removed: null };
  return { board: { ...board, texts: without(board.texts, id) }, removed: { kind: "text", text } };
}

/* ---------- Sticker ---------- */

export const clampSticker = (n: number) => Math.round(Math.min(STICKER_MAX, Math.max(STICKER_MIN, n)));
/** -180 … 180 */
export const normRot = (deg: number) => {
  const r = ((Math.round(deg) % 360) + 540) % 360 - 180;
  return r === -180 ? 180 : r;
};

export function sortedStickers(board: BoardData): StickerItem[] {
  return Object.values(board.stickers).sort((a, b) => a.createdAt - b.createdAt);
}

/** spot — sticker-ийн төв биш, зүүн дээд булан. Бага зэрэг хазайлттай наагдана (жинхэнэ наалт шиг) */
export function addSticker(
  board: BoardData,
  kind: string,
  now: number,
  id: string,
  spot: Point,
  opts: { size?: number; rot?: number; exact?: boolean } = {},
): BoardData {
  if (!isStickerKind(kind)) return board;
  const size = clampSticker(opts.size ?? STICKER_DEFAULT);
  const topZ = board.topZ + 1;
  const pos = opts.exact ? { x: Math.round(spot.x), y: Math.round(spot.y) } : freeSpot(board, spot, { w: size, h: size });
  const st: StickerItem = { id, ...pos, z: topZ, kind, size, rot: normRot(opts.rot ?? 0), createdAt: now, updatedAt: now };
  return { ...board, stickers: { ...board.stickers, [id]: st }, topZ };
}

/** Хэмжээ, эргэлт, тусгал, байрлал (хэмжээ өөрчлөхөд төвөө хадгална) */
export function styleSticker(
  board: BoardData,
  id: string,
  patch: Partial<Pick<StickerItem, "size" | "rot" | "flip" | "x" | "y">>,
  now: number,
): BoardData {
  const st = board.stickers[id];
  if (!st) return board;
  const next: StickerItem = { ...st, ...patch, updatedAt: now };
  next.size = clampSticker(next.size);
  next.rot = normRot(next.rot);
  if (patch.size !== undefined && patch.x === undefined) {
    // Төвийг хөдөлгөхгүй
    next.x = Math.round(st.x + (st.size - next.size) / 2);
    next.y = Math.round(st.y + (st.size - next.size) / 2);
  } else {
    next.x = Math.round(next.x);
    next.y = Math.round(next.y);
  }
  if (!next.flip) delete next.flip;
  if (next.size === st.size && next.rot === st.rot && !!next.flip === !!st.flip && next.x === st.x && next.y === st.y) return board;
  return { ...board, stickers: { ...board.stickers, [id]: next } };
}

export function removeSticker(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const sticker = board.stickers[id];
  if (!sticker) return { board, removed: null };
  return { board: { ...board, stickers: without(board.stickers, id) }, removed: { kind: "sticker", sticker } };
}

/* ---------- Газрын зураг ---------- */

export function sortedMaps(board: BoardData): MapItem[] {
  return Object.values(board.maps).sort((a, b) => a.createdAt - b.createdAt);
}

/** spot — зүүн дээд булан. exact бол яг тэнд, үгүй бол ойролцоох сул газарт */
export function addMap(board: BoardData, kind: MapKind, now: number, id: string, spot: Point, exact = false): BoardData {
  const width = MAP_DEFAULT_W[kind];
  const size = mapSize({ kind, width });
  const topZ = board.topZ + 1;
  const pos = exact ? { x: Math.round(spot.x), y: Math.round(spot.y) } : freeSpot(board, spot, size);
  const m: MapItem = { id, ...pos, z: topZ, kind, width, title: mapKindInfo(kind).title, visited: [], pins: [], route: true, createdAt: now, updatedAt: now };
  return { ...board, maps: { ...board.maps, [id]: m }, topZ };
}

function putMap(board: BoardData, id: string, fn: (m: MapItem) => MapItem | null, now: number): BoardData {
  const m = board.maps[id];
  if (!m) return board;
  const next = fn(m);
  if (!next || next === m) return board;
  return { ...board, maps: { ...board.maps, [id]: { ...next, updatedAt: now } } };
}

/** Өргөн (төвөө хадгална), нэр, маршрут */
export function editMap(board: BoardData, id: string, patch: Partial<Pick<MapItem, "width" | "title" | "route" | "paint">>, now: number): BoardData {
  return putMap(
    board,
    id,
    (m) => {
      const next = { ...m, ...patch };
      if (patch.width !== undefined) {
        next.width = clampMapWidth(patch.width);
        const a = mapSize(m);
        const b = mapSize(next);
        next.x = Math.round(m.x + (a.w - b.w) / 2);
        next.y = Math.round(m.y + (a.h - b.h) / 2);
      }
      if (patch.title !== undefined) next.title = patch.title.replace(/\s+/g, " ").trim().slice(0, 60) || mapKindInfo(m.kind).title;
      if (next.paint !== false) delete next.paint;
      return next.width === m.width && next.title === m.title && next.route === m.route && next.paint === m.paint ? null : next;
    },
    now,
  );
}

/** Улс / аймгийг очсон болгох эсвэл болиулах */
export function toggleVisited(board: BoardData, id: string, region: string, now: number): BoardData {
  return putMap(
    board,
    id,
    (m) => ({ ...m, visited: m.visited.includes(region) ? m.visited.filter((r) => r !== region) : [...m.visited, region] }),
    now,
  );
}

export function addPin(board: BoardData, id: string, pin: MapPin, now: number): BoardData {
  return putMap(board, id, (m) => {
    const d = MAP_DIM[m.kind];
    const p: MapPin = { ...pin, x: Math.min(d.w, Math.max(0, Math.round(pin.x))), y: Math.min(d.h, Math.max(0, Math.round(pin.y))), name: pin.name.slice(0, 80) };
    if (!p.plan) delete p.plan;
    if (!p.date) delete p.date;
    return { ...m, pins: [...m.pins, p] };
  }, now);
}

export function editPin(board: BoardData, id: string, pinId: string, patch: Partial<Omit<MapPin, "id">>, now: number): BoardData {
  return putMap(
    board,
    id,
    (m) => {
      const d = MAP_DIM[m.kind];
      let changed = false;
      const pins = m.pins.map((p) => {
        if (p.id !== pinId) return p;
        const n: MapPin = { ...p, ...patch };
        n.x = Math.min(d.w, Math.max(0, Math.round(n.x)));
        n.y = Math.min(d.h, Math.max(0, Math.round(n.y)));
        n.name = n.name.slice(0, 80);
        if (!n.plan) delete n.plan;
        if (n.date !== undefined) n.date = n.date.slice(0, 30);
        if (!n.date) delete n.date;
        changed = n.x !== p.x || n.y !== p.y || n.name !== p.name || !!n.plan !== !!p.plan || (n.date ?? "") !== (p.date ?? "");
        return n;
      });
      return changed ? { ...m, pins } : null;
    },
    now,
  );
}

export function removePin(board: BoardData, id: string, pinId: string, now: number): BoardData {
  return putMap(board, id, (m) => (m.pins.some((p) => p.id === pinId) ? { ...m, pins: m.pins.filter((p) => p.id !== pinId) } : null), now);
}

/** Маршрутын дараалал: dir = -1 өмнө, 1 дараа */
export function reorderPin(board: BoardData, id: string, pinId: string, dir: -1 | 1, now: number): BoardData {
  return putMap(
    board,
    id,
    (m) => {
      const i = m.pins.findIndex((p) => p.id === pinId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= m.pins.length) return null;
      const pins = [...m.pins];
      [pins[i], pins[j]] = [pins[j], pins[i]];
      return { ...m, pins };
    },
    now,
  );
}

export function removeMap(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const map = board.maps[id];
  if (!map) return { board, removed: null };
  return { board: { ...board, maps: without(board.maps, id) }, removed: { kind: "map", map } };
}

/* ---------- Folder ---------- */

export const FOLDER_SIZE = { w: 168, h: 132 };

/** Үндсэн board дээр шинэ folder (дотор нь хоосон board үүснэ) */
export function addFolder(board: BoardData, name: string, now: number, id: string, spot: Point = FIRST_SPOT): BoardData {
  const topZ = board.topZ + 1;
  const pos = freeSpot(board, spot, FOLDER_SIZE);
  const folder: FolderItem = { id, name: name.trim() || "Шинэ folder", ...pos, z: topZ, createdAt: now, updatedAt: now };
  return { ...board, folders: { ...board.folders, [id]: folder }, topZ };
}

export function renameFolder(board: BoardData, id: string, name: string, now: number): BoardData {
  const f = board.folders[id];
  const clean = name.trim();
  if (!f || !clean || clean === f.name) return board;
  return { ...board, folders: { ...board.folders, [id]: { ...f, name: clean, updatedAt: now } } };
}

/** Folder-ийг board-оос авна. Доторх board нь хадгалагдсаар — буцаахад бүгд эргэж ирнэ. */
export function removeFolder(board: BoardData, id: string): { board: BoardData; removed: Removed | null } {
  const folder = board.folders[id];
  if (!folder) return { board, removed: null };
  return { board: { ...board, folders: without(board.folders, id) }, removed: { kind: "folder", folder } };
}

/** Folder доторх board: өдрийн note байхгүй (тэд зөвхөн үндсэн board дээр) */
/* ---------- Folder руу (эсвэл буцааж) зөөх ---------- */

/** Өөр board руу зөөж болох зүйлс. Өдрийн note үндсэн board-доо, folder нь folder дотор орохгүй */
export type MoveKind = "tags" | "notes" | "tables" | "docs" | "frames" | "texts" | "stickers" | "maps";

/** Зөөж буй зүйлс (хүрээ бол доторх note-уудтайгаа, хоорондын зураастайгаа) */
export interface MovePayload {
  tags: Record<string, TagNote>;
  notes: Record<string, PlainNote>;
  tables: Record<string, TableNote>;
  docs: Record<string, DocPage>;
  frames: Record<string, Frame>;
  texts: Record<string, TextItem>;
  stickers: Record<string, StickerItem>;
  maps: Record<string, MapItem>;
  links: Record<string, Link>;
}

const MOVE_COLLS = ["tags", "notes", "tables", "docs", "frames", "texts", "stickers", "maps"] as const;

/** Зүйлийн ойролцоо хэмжээ (байршил олоход) */
function boxOf(kind: MoveKind, o: TagNote | PlainNote | TableNote | DocPage | Frame | TextItem | StickerItem | MapItem): Box {
  if (kind === "maps") return { x: o.x, y: o.y, ...mapSize(o as MapItem) };
  if (kind === "texts") return { x: o.x, y: o.y, ...textSize(o as TextItem) };
  if (kind === "stickers") return { x: o.x, y: o.y, w: (o as StickerItem).size, h: (o as StickerItem).size };
  if (kind === "tags") return { x: o.x, y: o.y, w: TAG_WIDTH, h: 60 + (o as TagNote).items.length * 34 };
  if (kind === "notes") return { x: o.x, y: o.y, w: PLAIN_WIDTH, h: plainHeight((o as PlainNote).text) };
  if (kind === "tables") return { x: o.x, y: o.y, w: tableWidth(o as TableNote), h: 100 + (o as TableNote).rows.length * 33 };
  if (kind === "docs") return { x: o.x, y: o.y, ...docSize(o as DocPage) };
  const f = o as Frame;
  return { x: f.x, y: f.y, w: f.w, h: f.h };
}

function payloadEntries(p: MovePayload) {
  return MOVE_COLLS.flatMap((k) => Object.values(p[k]).map((o) => ({ kind: k, o })));
}

/** Зөөх зүйлийг board-оос салгана. Гадагш холбосон зураас устна, дотроо холбосон нь хамт явна */
export function takeForMove(board: BoardData, kind: MoveKind, id: string): { board: BoardData; payload: MovePayload } | null {
  const payload: MovePayload = { tags: {}, notes: {}, tables: {}, docs: {}, frames: {}, texts: {}, stickers: {}, maps: {}, links: {} };
  const first = (board[kind] as Record<string, unknown>)[id];
  if (!first) return null;
  (payload[kind] as Record<string, unknown>)[id] = first;
  if (kind === "frames") {
    for (const m of frameMembers(board, id)) {
      if (m.kind === "folders") continue;
      (payload[m.kind] as Record<string, unknown>)[m.id] = (board[m.kind] as Record<string, unknown>)[m.id];
    }
  }
  const has = (e: LinkEnd) => e.kind !== "days" && e.kind !== "folders" && !!(payload[e.kind as MoveKind] as Record<string, unknown> | undefined)?.[e.id];
  const links = { ...board.links };
  for (const l of Object.values(board.links)) {
    const a = has(l.from);
    const b = has(l.to);
    if (a && b) payload.links[l.id] = l;
    if (a || b) delete links[l.id];
  }
  const next: BoardData = { ...board, links };
  for (const k of MOVE_COLLS) {
    const ids = Object.keys(payload[k]);
    if (!ids.length) continue;
    const coll = { ...(board[k] as Record<string, unknown>) };
    ids.forEach((i) => delete coll[i]);
    (next as unknown as Record<string, unknown>)[k] = coll;
  }
  return { board: next, payload };
}

/** Зөөсөн зүйлсийг board-д тавина. spot өгвөл тэр орчмын сул газарт (хоорондын байрлал хэвээр) */
export function putMoved(board: BoardData, payload: MovePayload, spot?: Point): BoardData {
  const all = payloadEntries(payload);
  if (!all.length) return board;
  let dx = 0;
  let dy = 0;
  if (spot) {
    const boxes = all.map(({ kind, o }) => boxOf(kind, o));
    const x0 = Math.min(...boxes.map((b) => b.x));
    const y0 = Math.min(...boxes.map((b) => b.y));
    const w = Math.max(...boxes.map((b) => b.x + b.w)) - x0;
    const h = Math.max(...boxes.map((b) => b.y + b.h)) - y0;
    const at = freeSpot(board, spot, { w, h });
    dx = at.x - x0;
    dy = at.y - y0;
  }
  // Давхаргын дараалал хэвээр, бүгд дээр нь
  const order = all.filter((e) => e.kind !== "frames").sort((a, b) => (a.o as { z: number }).z - (b.o as { z: number }).z);
  let topZ = board.topZ;
  const zOf = new Map(order.map((e) => [e.o, ++topZ]));
  const next: BoardData = { ...board, links: { ...board.links, ...payload.links }, topZ };
  for (const k of MOVE_COLLS) {
    const items = Object.values(payload[k]);
    if (!items.length) continue;
    const coll = { ...(board[k] as Record<string, unknown>) };
    for (const o of items) {
      const same = k === "tags" ? board.tags[o.id] : undefined;
      if (same) {
        // Ижил tag тэнд байвал мөрүүдийг нь нэг note-д нийлүүлнэ
        const have = new Set(same.items.map((i) => i.id));
        const merged = [...same.items, ...(o as TagNote).items.filter((i) => !have.has(i.id))];
        coll[o.id] = { ...same, items: merged, done: merged.length > 0 && merged.every((i) => i.done) };
        continue;
      }
      const moved = { ...o, x: Math.round(o.x + dx), y: Math.round(o.y + dy) } as Record<string, unknown>;
      if (zOf.has(o)) moved.z = zOf.get(o);
      coll[o.id] = moved;
    }
    (next as unknown as Record<string, unknown>)[k] = coll;
  }
  return next;
}

/** Очих board дээр аль хэдийн байсан ижил нэртэй tag-ууд (буцаахад сэргээнэ) */
export function sameTags(board: BoardData, payload: MovePayload): Record<string, TagNote> {
  const out: Record<string, TagNote> = {};
  for (const id of Object.keys(payload.tags)) if (board.tags[id]) out[id] = board.tags[id];
  return out;
}

/** Зөөсөн зүйлсийг (буцаахад) board-оос авна; нийлүүлсэн tag-ийг өмнөх байдалд нь оруулна */
export function dropMoved(board: BoardData, payload: MovePayload, merged: Record<string, TagNote> = {}): BoardData {
  const next: BoardData = { ...board, links: { ...board.links } };
  Object.keys(payload.links).forEach((id) => delete next.links[id]);
  for (const k of MOVE_COLLS) {
    const ids = Object.keys(payload[k]);
    if (!ids.length) continue;
    const coll = { ...(board[k] as Record<string, unknown>) };
    ids.forEach((i) => (k === "tags" && merged[i] ? (coll[i] = merged[i]) : delete coll[i]));
    (next as unknown as Record<string, unknown>)[k] = coll;
  }
  return next;
}

/** Зөөсөн зүйлийн нэр (мэдэгдэлд) */
export function movedName(kind: MoveKind, payload: MovePayload, id: string): string {
  const cut = (t: string) => (t.length > 30 ? `${t.slice(0, 29)}…` : t);
  if (kind === "tags") return `#${id}`;
  if (kind === "frames") return cut(payload.frames[id]?.name || "Нэргүй хүрээ");
  if (kind === "tables") return cut(payload.tables[id]?.title || "Хүснэгт");
  if (kind === "docs") return cut(docTitle(payload.docs[id]?.html ?? "") || "Word хуудас");
  if (kind === "texts") return cut((payload.texts[id]?.text ?? "").split("\n")[0].trim() || "Бичвэр");
  if (kind === "stickers") return `«${stickerName(payload.stickers[id]?.kind ?? "")}» sticker`;
  if (kind === "maps") return `«${cut(payload.maps[id]?.title || "Газрын зураг")}» газрын зураг`;
  const t = (payload.notes[id]?.text ?? "").replace(/\*([^*]+)\*/g, "$1").split("\n")[0].trim();
  return cut(t || "Note");
}

export function folderBoard(): BoardData {
  return emptyBoard();
}

/** Folder дотор энгийн бичвэр нэмэхэд орох жагсаалтын нэр */
export const FOLDER_LIST_TAG = "хийх";

/* ---------- Буцаах ---------- */

export function restore(board: BoardData, r: Removed, now: number): BoardData {
  switch (r.kind) {
    case "text":
      if (board.texts[r.text.id]) return board;
      return { ...board, texts: { ...board.texts, [r.text.id]: { ...r.text, z: board.topZ + 1 } }, topZ: board.topZ + 1 };
    case "map":
      if (board.maps[r.map.id]) return board;
      return { ...board, maps: { ...board.maps, [r.map.id]: { ...r.map, z: board.topZ + 1 } }, topZ: board.topZ + 1 };
    case "sticker":
      if (board.stickers[r.sticker.id]) return board;
      return { ...board, stickers: { ...board.stickers, [r.sticker.id]: { ...r.sticker, z: board.topZ + 1 } }, topZ: board.topZ + 1 };
    case "item": {
      const note = getList(board, r.noteKind, r.noteId);
      if (!note) {
        if (!r.note) return board;
        return putList(board, r.noteKind, { ...r.note, items: [r.item], updatedAt: now } as DayNote & TagNote);
      }
      if (note.items.some((i) => i.id === r.item.id)) return board;
      const items = [...note.items];
      items.splice(Math.min(r.index, items.length), 0, r.item);
      return putList(board, r.noteKind, { ...note, items, updatedAt: now });
    }
    case "note":
      if (board[r.noteKind][r.note.id]) return board;
      return { ...board, [r.noteKind]: { ...board[r.noteKind], [r.note.id]: r.note } };
    case "frame":
      if (board.frames[r.frame.id]) return board;
      return { ...board, frames: { ...board.frames, [r.frame.id]: r.frame } };
    case "link":
      if (board.links[r.link.id]) return board;
      return { ...board, links: { ...board.links, [r.link.id]: r.link } };
    case "folder":
      if (board.folders[r.folder.id]) return board;
      return { ...board, folders: { ...board.folders, [r.folder.id]: r.folder } };
    case "row":
      return updateTable(
        board,
        r.tableId,
        (t) => {
          if (t.rows.some((x) => x.id === r.row.id)) return t;
          // Устгахаас өмнөх хүснэгтийг бүтнээр нь сэргээнэ (томьёонууд ч яг хэвээр)
          if (r.table) return { ...t, cols: r.table.cols, widths: r.table.widths, rows: r.table.rows };
          const rows = [...t.rows];
          rows.splice(Math.min(r.index, rows.length), 0, { ...r.row, cells: t.cols.map((_, i) => r.row.cells[i] ?? "") });
          return { ...t, rows };
        },
        now,
      );
    case "paste":
    case "fill":
    case "clear":
      return updateTable(board, r.tableId, (t) => ({ ...t, cols: r.table.cols, widths: r.table.widths, rows: r.table.rows }), now);
    case "column":
      return updateTable(
        board,
        r.tableId,
        (t) => {
          if (r.table) return { ...t, cols: r.table.cols, widths: r.table.widths, rows: r.table.rows };
          const at = Math.min(r.index, t.cols.length);
          const cols = [...t.cols];
          cols.splice(at, 0, r.name);
          const rows = t.rows.map((row, ri) => {
            const cells = [...row.cells];
            cells.splice(at, 0, r.cells[ri] ?? "");
            return { ...row, cells };
          });
          return { ...t, cols, rows };
        },
        now,
      );
  }
}

/** Буцаах товчийн бичиг */
export function removedLabel(r: Removed): string {
  const plain = (s: string) => s.replace(/\*([^*]+)\*/g, "$1");
  switch (r.kind) {
    case "item":
      return `«${plain(r.item.text)}» устгагдлаа`;
    case "note":
      if (r.noteKind === "tags") return `«#${r.note.id}» устгагдлаа`;
      if (r.noteKind === "docs") return "Word хуудас устгагдлаа";
      if (r.noteKind === "notes") {
        const t = plain((r.note as PlainNote).text).split("\n")[0].trim();
        return t ? `«${t.length > 30 ? `${t.slice(0, 29)}…` : t}» note устгагдлаа` : "Note устгагдлаа";
      }
      return `«${(r.note as TableNote).title}» хүснэгт устгагдлаа`;
    case "frame":
      return `«${r.frame.name || "Нэргүй хүрээ"}» хүрээ устгагдлаа`;
    case "folder":
      return `«${r.folder.name}» folder устгагдлаа`;
    case "link":
      return "Холбох зураас устгагдлаа";
    case "text": {
      const t = r.text.text.split("\n")[0].trim();
      return t ? `«${t.length > 30 ? `${t.slice(0, 29)}…` : t}» бичвэр устгагдлаа` : "Бичвэр устгагдлаа";
    }
    case "sticker":
      return `«${stickerName(r.sticker.kind)}» sticker устгагдлаа`;
    case "map":
      return `«${r.map.title || "Газрын зураг"}» газрын зураг устгагдлаа`;
    case "column":
      return `«${r.name || "Багана"}» багана устгагдлаа`;
    case "row":
      return "Мөр устгагдлаа";
    case "paste":
      return `${r.rows} мөр × ${r.cols} багана буулгалаа`;
    case "fill":
      return `${r.count} нүдэнд хууллаа`;
    case "clear":
      return r.cut ? `${r.count} нүд хайчиллаа` : `${r.count} нүд цэвэрлэлээ`;
  }
}

/* ---------- Өдөр / шөнийн горим ---------- */

export const setTheme = (board: BoardData, theme: Theme): BoardData => ({ ...board, theme });

/* ---------- Zoom ---------- */

export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));

/** (cx, cy) дэлгэцийн цэгийг хөдөлгөөнгүй байлгаж zoom-ийг өөрчилнө */
export function zoomAround(vp: Viewport, zoom: number, cx: number, cy: number): Viewport {
  const z = clampZoom(zoom);
  const k = z / vp.zoom;
  return { zoom: z, panX: cx - (cx - vp.panX) * k, panY: cy - (cy - vp.panY) * k };
}

/** Бүх зүйлийг (world координатаар) дэлгэцэнд багтаана */
export function fitViewport(
  bounds: { x0: number; y0: number; x1: number; y1: number } | null,
  viewW: number,
  viewH: number,
): Viewport {
  if (!bounds) return { zoom: 1, panX: 0, panY: 0 };
  const w = Math.max(1, bounds.x1 - bounds.x0);
  const h = Math.max(1, bounds.y1 - bounds.y0);
  const z = Math.min(1.5, clampZoom(Math.min((viewW - 80) / w, (viewH - 80) / h)));
  return {
    zoom: z,
    panX: Math.round((viewW - w * z) / 2 - bounds.x0 * z),
    panY: Math.round((viewH - h * z) / 2 - bounds.y0 * z),
  };
}

/* ---------- Дискнээс уншсан өгөгдлийг шалгах ---------- */

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function cleanItems(raw: unknown): Item[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(obj)
    .filter((i) => isStr(i.id) && isStr(i.text) && (i.text as string).trim() !== "")
    .map((i) => ({
      id: i.id as string,
      text: i.text as string,
      done: !!i.done,
      createdAt: isNum(i.createdAt) ? i.createdAt : 0,
      updatedAt: isNum(i.updatedAt) ? i.updatedAt : 0,
    }));
}

/** 1-р хувилбарын файл ч, эвдэрсэн хэсэгтэй файл ч уншигдана */
export function sanitize(raw: unknown): BoardData {
  const board = emptyBoard();
  const r = obj(raw);
  let topZ = isNum(r.topZ) ? r.topZ : 1;
  const placed = (d: Record<string, unknown>, key: string) => {
    const z = isNum(d.z) ? d.z : 1;
    topZ = Math.max(topZ, z);
    return {
      x: isNum(d.x) ? d.x : FIRST_SPOT.x,
      y: isNum(d.y) ? d.y : FIRST_SPOT.y,
      // Хуучин (-1.5°, 0°…) хазайлттай note шинэ утгуудын нэг рүү шилжинэ
      rot: isNum(d.rot) && ROTATIONS.includes(d.rot) ? d.rot : rotationFor(key),
      z,
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
  };

  for (const [key, v] of Object.entries(obj(r.days))) {
    const d = obj(v);
    const items = cleanItems(d.items);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || items.length === 0) continue;
    board.days[key] = { id: key, ...placed(d, key), items };
  }

  for (const [key, v] of Object.entries(obj(r.tags))) {
    const d = obj(v);
    const id = normalizeTag(key);
    if (!id || id === "table") continue;
    board.tags[id] = {
      id,
      ...placed(d, id),
      color: isNum(d.color) ? Math.abs(Math.round(d.color)) % TAG_COLORS.length : 0,
      done: !!d.done,
      hidden: !!d.hidden,
      items: cleanItems(d.items),
    };
  }

  for (const [key, v] of Object.entries(obj(r.tables))) {
    const d = obj(v);
    const cols = Array.isArray(d.cols) ? d.cols.filter(isStr) : [];
    if (!cols.length) continue;
    const rows: TableRow[] = (Array.isArray(d.rows) ? d.rows : [])
      .map(obj)
      .filter((row) => isStr(row.id))
      .map((row) => {
        const cells = Array.isArray(row.cells) ? row.cells.map((c) => (isStr(c) ? c : "")) : [];
        return { id: row.id as string, cells: cols.map((_, i) => cells[i] ?? "") };
      });
    board.tables[key] = {
      id: key,
      ...placed(d, key),
      rot: 0, // хүснэгт хазайлтгүй
      title: isStr(d.title) && d.title.trim() ? d.title : "Хүснэгт",
      ...(Array.isArray(d.widths) && d.widths.length
        ? { widths: cols.map((_, i) => (isNum((d.widths as unknown[])[i]) ? clampCol((d.widths as number[])[i]) : COL_WIDTH)) }
        : {}),
      cols,
      rows,
      done: !!d.done,
      hidden: !!d.hidden,
    };
  }

  for (const [key, v] of Object.entries(obj(r.notes))) {
    const d = obj(v);
    if (!isStr(d.text)) continue;
    board.notes[key] = {
      id: key,
      ...placed(d, key),
      text: d.text,
      color: isNum(d.color) ? Math.abs(Math.round(d.color)) % TAG_COLORS.length : 0,
      done: !!d.done,
      hidden: !!d.hidden,
    };
  }

  for (const [key, v] of Object.entries(obj(r.frames))) {
    const d = obj(v);
    if (!isNum(d.x) || !isNum(d.y) || !isNum(d.w) || !isNum(d.h)) continue;
    board.frames[key] = {
      id: key,
      name: isStr(d.name) ? d.name : "",
      x: d.x,
      y: d.y,
      w: Math.max(120, d.w),
      h: Math.max(80, d.h),
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
  }

  for (const [key, v] of Object.entries(obj(r.docs))) {
    const d = obj(v);
    if (!isStr(d.html)) continue;
    board.docs[key] = { id: key, ...placed(d, key), rot: 0, html: d.html, done: !!d.done, hidden: !!d.hidden };
    if (d.orient === "landscape") board.docs[key].orient = "landscape";
    const tpl = d.tpl as { id?: unknown; name?: unknown } | undefined;
    if (tpl && typeof tpl.id === "string" && /^[\w-]{1,60}$/.test(tpl.id) && typeof tpl.name === "string")
      board.docs[key].tpl = { id: tpl.id, name: tpl.name.slice(0, 60) };
  }

  for (const [key, v] of Object.entries(obj(r.folders))) {
    const d = obj(v);
    if (!isNum(d.x) || !isNum(d.y)) continue;
    const z = isNum(d.z) ? d.z : 1;
    topZ = Math.max(topZ, z);
    board.folders[key] = {
      id: key,
      name: isStr(d.name) && d.name.trim() ? d.name : "Folder",
      x: d.x,
      y: d.y,
      z,
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
  }

  for (const [key, v] of Object.entries(obj(r.texts))) {
    const d = obj(v);
    if (!isStr(d.text) || !isNum(d.x) || !isNum(d.y)) continue;
    const z = isNum(d.z) ? d.z : 1;
    topZ = Math.max(topZ, z);
    const t: TextItem = {
      id: key,
      x: d.x,
      y: d.y,
      z,
      text: d.text,
      color: isNum(d.color) ? Math.min(TEXT_COLORS.length - 1, Math.max(0, Math.round(d.color))) : 0,
      size: isNum(d.size) ? Math.min(TEXT_SIZES[TEXT_SIZES.length - 1], Math.max(TEXT_SIZES[0], Math.round(d.size))) : TEXT_DEFAULT_SIZE,
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
    if (d.bold === true) t.bold = true;
    board.texts[key] = t;
  }

  for (const [key, v] of Object.entries(obj(r.stickers))) {
    const d = obj(v);
    if (!isStr(d.kind) || !isStickerKind(d.kind) || !isNum(d.x) || !isNum(d.y)) continue;
    const z = isNum(d.z) ? d.z : 1;
    topZ = Math.max(topZ, z);
    const st: StickerItem = {
      id: key,
      x: d.x,
      y: d.y,
      z,
      kind: d.kind,
      size: isNum(d.size) ? clampSticker(d.size) : STICKER_DEFAULT,
      rot: isNum(d.rot) ? normRot(d.rot) : 0,
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
    if (d.flip === true) st.flip = true;
    board.stickers[key] = st;
  }

  for (const [key, v] of Object.entries(obj(r.maps))) {
    const d = obj(v);
    if ((d.kind !== "world" && d.kind !== "mongolia") || !isNum(d.x) || !isNum(d.y)) continue;
    const z = isNum(d.z) ? d.z : 1;
    topZ = Math.max(topZ, z);
    const kind = d.kind as MapKind;
    const dim = MAP_DIM[kind];
    const pins: MapPin[] = [];
    if (Array.isArray(d.pins))
      for (const raw of d.pins.slice(0, 500)) {
        const p = obj(raw);
        if (!isStr(p.id) || !isNum(p.x) || !isNum(p.y)) continue;
        const pin: MapPin = {
          id: p.id,
          x: Math.min(dim.w, Math.max(0, Math.round(p.x))),
          y: Math.min(dim.h, Math.max(0, Math.round(p.y))),
          name: isStr(p.name) ? p.name.slice(0, 80) : "",
        };
        if (p.plan === true) pin.plan = true;
        if (isStr(p.date) && p.date.trim()) pin.date = p.date.slice(0, 30);
        pins.push(pin);
      }
    board.maps[key] = {
      id: key,
      x: d.x,
      y: d.y,
      z,
      kind,
      width: isNum(d.width) ? clampMapWidth(d.width) : MAP_DEFAULT_W[kind],
      title: isStr(d.title) ? d.title.slice(0, 60) : mapKindInfo(kind).title,
      visited: Array.isArray(d.visited) ? [...new Set(d.visited.filter((x): x is string => isStr(x) && /^[\w-]{1,12}$/.test(x)))] : [],
      pins,
      route: d.route === true,
      ...(d.paint === false ? { paint: false } : {}),
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
  }

  const KINDS = ["days", "tags", "tables", "notes", "folders", "docs", "texts"];
  const end = (v: unknown): LinkEnd | null => {
    const e = obj(v);
    return isStr(e.kind) && KINDS.includes(e.kind) && isStr(e.id) ? { kind: e.kind as LinkEnd["kind"], id: e.id } : null;
  };
  for (const [key, v] of Object.entries(obj(r.links))) {
    const d = obj(v);
    const from = end(d.from);
    const to = end(d.to);
    if (!from || !to) continue;
    board.links[key] = {
      id: key,
      from,
      to,
      arrow: d.arrow !== false,
      createdAt: isNum(d.createdAt) ? d.createdAt : 0,
      updatedAt: isNum(d.updatedAt) ? d.updatedAt : 0,
    };
  }

  const c = obj(r.pendingCard) as Partial<CardPos>;
  if (isNum(c.x) && isNum(c.y)) {
    const z = isNum(c.z) ? c.z : 1;
    topZ = Math.max(topZ, z);
    board.pendingCard = { x: c.x, y: c.y, z, ...(c.collapsed ? { collapsed: true } : {}) };
    if (isNum(c.w) && isNum(c.h)) {
      board.pendingCard.w = Math.min(CARD_MAX.w, Math.max(CARD_MIN.w, c.w));
      board.pendingCard.h = Math.min(CARD_MAX.h, Math.max(CARD_MIN.h, c.h));
    }
  }

  const vp = obj(r.viewport);
  if (isNum(vp.zoom) && isNum(vp.panX) && isNum(vp.panY)) {
    board.viewport = { zoom: clampZoom(vp.zoom), panX: vp.panX, panY: vp.panY };
  }

  if (r.theme === "light" || r.theme === "dark" || r.theme === "system") board.theme = r.theme;
  if (r.privacy === true) board.privacy = true;

  board.topZ = topZ;
  return board;
}
