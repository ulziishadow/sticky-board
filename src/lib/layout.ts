/**
 * Board дээрх картуудын байрлал, хэмжээ — DOM-оос биш өгөгдлөөс.
 * Зөвхөн дэлгэцэнд харагдах картыг зурах (culling), холбоос, газрын зураг, «бүгдийг харах»-д ашиглана.
 * Нэг удаа зурагдсан картын жинхэнэ хэмжээг (ResizeObserver) кэшээс авна, бусдад ойролцоо тооцоо.
 */
import { CARD_WIDTH, DONE_COLOR, FOLDER_SIZE, NOTE_WIDTH, PLAIN_WIDTH, TAG_WIDTH, docSize, tableWidth, tagColor, textSize } from "./board";
import { dayLabel } from "./date";
import { docTitle } from "./html";
import { plainText } from "./richtext";
import { stickerName } from "./stickers";
import { mapSize } from "./maps";
import type { DayNote, DocPage, FolderItem, Frame, MapItem, PlainNote, StickerItem, TableNote, TagNote, TextItem } from "./types";

export type LayoutKind = "days" | "tags" | "notes" | "tables" | "docs" | "texts" | "stickers" | "maps" | "folders" | "frames" | "card";

export interface LBox {
  /** "tags:ажил" — DOM-ийн data-key-тэй ижил */
  key: string;
  kind: LayoutKind;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Газрын зураг, хөнгөн дүрслэлийн өнгө */
  color: string;
  /** Хөнгөн дүрслэлд харуулах нэр */
  label: string;
}

export type SizeCache = Map<string, { w: number; h: number }>;

const listH = (n: number) => 60 + n * 34;
const plainH = (text: string) => 56 + Math.max(1, text.split("\n").length) * 22;

export interface LayoutInput {
  days: DayNote[];
  tags: TagNote[];
  notes: PlainNote[];
  tables: TableNote[];
  docs: DocPage[];
  texts: TextItem[];
  stickers: StickerItem[];
  maps: MapItem[];
  folders: FolderItem[];
  frames: Frame[];
  card: { x: number; y: number; w?: number; h?: number } | null;
  todayKey: string;
  dark: boolean;
}

export function buildLayout(p: LayoutInput, cache: SizeCache): LBox[] {
  const out: LBox[] = [];
  const add = (kind: LayoutKind, id: string, x: number, y: number, w: number, h: number, color: string, label: string) => {
    const key = `${kind}:${id}`;
    const m = cache.get(key);
    out.push({ key, kind, id, x, y, w: m?.w ?? w, h: m?.h ?? h, color, label });
  };
  const tone = (c: { bg: string; dark: string }) => (p.dark ? c.dark : c.bg);
  for (const f of p.frames) out.push({ key: `frames:${f.id}`, kind: "frames", id: f.id, x: f.x, y: f.y, w: f.w, h: f.h, color: "transparent", label: f.name });
  for (const d of p.days)
    add("days", d.id, d.x, d.y, NOTE_WIDTH, listH(d.items.length), d.id === p.todayKey ? "var(--note-today)" : "var(--note)", dayLabel(d.id, p.todayKey));
  for (const t of p.tags) add("tags", t.id, t.x, t.y, TAG_WIDTH, listH(t.items.length), tone(tagColor(t)), `#${t.id}`);
  for (const n of p.notes)
    add("notes", n.id, n.x, n.y, PLAIN_WIDTH, plainH(n.text), tone(n.done ? DONE_COLOR : tagColor(n)), plainText(n.text.split("\n")[0] ?? ""));
  for (const t of p.tables) add("tables", t.id, t.x, t.y, tableWidth(t), 100 + t.rows.length * 33, "var(--card)", t.title);
  for (const d of p.docs) {
    const s = docSize(d);
    add("docs", d.id, d.x, d.y, s.w, s.h, p.dark ? "#f3f1ea" : "#ffffff", docTitle(d.html) || "Word хуудас");
  }
  for (const t of p.texts) add("texts", t.id, t.x, t.y, textSize(t).w, textSize(t).h, "rgba(var(--ink-rgb), 0.45)", t.text.split("\n")[0] ?? "");
  // Sticker: хэмжээ нь өгөгдлөөс тодорхой (эргүүлсэн үед ч хайрцаг нь хангалттай)
  for (const s of p.stickers) {
    const pad = s.rot ? Math.ceil(s.size * 0.21) : 0;
    out.push({ key: `stickers:${s.id}`, kind: "stickers", id: s.id, x: s.x - pad, y: s.y - pad, w: s.size + 2 * pad, h: s.size + 2 * pad, color: "#f2b84b", label: stickerName(s.kind) });
  }
  for (const m of p.maps) out.push({ key: `maps:${m.id}`, kind: "maps", id: m.id, x: m.x, y: m.y, ...mapSize(m), color: p.dark ? "#3b5b7a" : "#bfe0f5", label: m.title });
  for (const f of p.folders) add("folders", f.id, f.x, f.y, FOLDER_SIZE.w, FOLDER_SIZE.h, p.dark ? "#b8932c" : "#f2c94c", f.name);
  if (p.card) add("card", "pending", p.card.x, p.card.y, p.card.w ?? CARD_WIDTH, p.card.h ?? 300, "var(--card)", "");
  return out;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const intersects = (b: Rect, r: Rect) => b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;

/** Бүх картын хүрээ (frame-ийн нэр дээш гардаг тул бага зэрэг зай) */
export function layoutBounds(list: LBox[]) {
  const items = list.filter((b) => b.kind !== "card");
  if (!items.length) return null;
  return {
    x0: Math.min(...items.map((b) => b.x)),
    y0: Math.min(...items.map((b) => b.y)) - 40,
    x1: Math.max(...items.map((b) => b.x + b.w)),
    y1: Math.max(...items.map((b) => b.y + b.h)),
  };
}
