/**
 * Board дээрх газрын зураг: дэлхий (улсаар) ба Монгол (21 аймаг + Улаанбаатар).
 * Очсон газраа будах, цэг (пин) тавих, цэгүүдийг дарааллаар нь аяллын маршрут болгох.
 * Зургийн өгөгдөл (mapdata.ts, ~140 KB) хэрэг болох үед л ачаалагдана.
 */
import type { MapItem, MapKind, MapPin } from "./types";

export interface MapRegion {
  /** Улс: ISO alpha-2 (MN, JP…), аймаг: mn3321 гэх мэт */
  id: string;
  name: string;
  /** Тив / бүс (өнгө) */
  group: string;
  /** SVG path (өгөгдлийн координатаар) */
  d: string;
  cx: number;
  cy: number;
  area: number;
}

export interface MapData {
  w: number;
  h: number;
  regions: MapRegion[];
}

/** Өгөгдлийн хэмжээ (mapdata.ts-тэй ижил) — ачаалахаас өмнө хэмжээ тооцоход */
export const MAP_DIM: Record<MapKind, { w: number; h: number }> = {
  world: { w: 1000, h: 440 },
  mongolia: { w: 1000, h: 486 },
};
/** Газрын зургийн эргэн тойрны зай (өгөгдлийн нэгжээр) */
export const MAP_PAD = 28;
/** Доорх нэр, тооны мөр (px) */
export const MAP_LABEL_H = 40;

export const MAP_KINDS: { kind: MapKind; name: string; title: string; total: number; unit: string }[] = [
  { kind: "world", name: "Дэлхийн газрын зураг", title: "Дэлхийгээр аялах", total: 176, unit: "улс" },
  { kind: "mongolia", name: "Монгол улсын газрын зураг", title: "Монгол орноороо", total: 22, unit: "аймаг" },
];
export const mapKindInfo = (k: MapKind) => MAP_KINDS.find((m) => m.kind === k) ?? MAP_KINDS[0];

export const MAP_MIN_W = 300;
export const MAP_MAX_W = 1800;
export const MAP_DEFAULT_W: Record<MapKind, number> = { world: 1000, mongolia: 860 };

/** Тив, бүсийн өнгө: [будаагүй, очсон] */
export const GROUPS: Record<string, { name: string; base: string; visited: string }> = {
  AS: { name: "Ази", base: "#fde4c4", visited: "#f59e0b" },
  EU: { name: "Европ", base: "#dfe3fb", visited: "#6366f1" },
  AF: { name: "Африк", base: "#f9dccf", visited: "#ea580c" },
  NA: { name: "Хойд Америк", base: "#d8f0dc", visited: "#16a34a" },
  SA: { name: "Өмнөд Америк", base: "#f6d9e8", visited: "#db2777" },
  OC: { name: "Далайн орнууд", base: "#d5eef0", visited: "#0d9488" },
  AN: { name: "Антарктид", base: "#eef2f7", visited: "#64748b" },
  W: { name: "Баруун бүс", base: "#dfe3fb", visited: "#6366f1" },
  H: { name: "Хангайн бүс", base: "#d8f0dc", visited: "#16a34a" },
  C: { name: "Төвийн бүс", base: "#fde4c4", visited: "#f59e0b" },
  U: { name: "Улаанбаатар", base: "#fecdd3", visited: "#e11d48" },
  E: { name: "Зүүн бүс", base: "#d5eef0", visited: "#0d9488" },
  G: { name: "Говийн бүс", base: "#f6e7c8", visited: "#ca8a04" },
};

let cache: Promise<typeof import("./mapdata")> | null = null;
export function loadMapData(kind: MapKind): Promise<MapData> {
  cache ??= import("./mapdata");
  return cache.then((m) => (kind === "world" ? m.WORLD : m.MONGOLIA));
}

/** Board дээрх хэмжээ: газрын зураг + доорх нэрийн мөр */
export function mapSize(m: Pick<MapItem, "kind" | "width">): { w: number; h: number } {
  const d = MAP_DIM[m.kind];
  const art = (m.width * (d.h + 2 * MAP_PAD)) / (d.w + 2 * MAP_PAD);
  return { w: m.width, h: Math.round(art + MAP_LABEL_H) };
}

export const clampMapWidth = (w: number) => Math.round(Math.min(MAP_MAX_W, Math.max(MAP_MIN_W, w)));

/** Очсон газрын тоо, тив/бүсийн тоо */
export function mapStats(m: Pick<MapItem, "kind" | "visited" | "pins">, data?: MapData | null) {
  const visited = m.visited.length;
  let groups = 0;
  if (data) {
    const byId = new Map(data.regions.map((r) => [r.id, r.group]));
    groups = new Set(m.visited.map((id) => byId.get(id)).filter(Boolean)).size;
  }
  return { visited, groups, pins: m.pins.length, planned: m.pins.filter((p) => p.plan).length };
}

/** «12 улс · 3 тив» */
export function statsText(m: Pick<MapItem, "kind" | "visited" | "pins">, data?: MapData | null): string {
  const s = mapStats(m, data);
  const info = mapKindInfo(m.kind);
  const parts = [m.kind === "mongolia" ? `${s.visited}/${info.total} ${info.unit}` : `${s.visited} ${info.unit}`];
  if (m.kind === "world" && data && s.groups) parts.push(`${s.groups} тив`);
  if (s.pins) parts.push(`${s.pins} цэг`);
  return parts.join(" · ");
}

/** Маршрутын нэг хэсэг: өмнөх зогсоолоос энэ зогсоол хүртэл. plan — очоогүй (тасархай) */
export interface RouteLeg {
  d: string;
  plan: boolean;
  /** Хэсгийн дунд: чиглэлийн сум */
  mx: number;
  my: number;
  angle: number;
}

/**
 * Маршрут: зогсоолуудыг дарааллаар нь бага зэрэг муруйгаар холбоно.
 * Очих (төлөвлөсөн) зогсоол руу явах хэсэг тасархай, очсон нь бүтэн.
 */
export function routeLegs(pins: Pick<MapPin, "x" | "y" | "plan">[]): RouteLeg[] {
  const out: RouteLeg[] = [];
  for (let i = 1; i < pins.length; i++) {
    const a = pins[i - 1];
    const b = pins[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Нисэх зам шиг: зүүн тийш муруйна
    const bend = Math.min(80, len * 0.2);
    const cx = (a.x + b.x) / 2 + (dy / len) * bend;
    const cy = (a.y + b.y) / 2 - (dx / len) * bend;
    const mx = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
    const my = 0.25 * a.y + 0.5 * cy + 0.25 * b.y;
    out.push({
      d: `M${a.x} ${a.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`,
      plan: !!b.plan || !!a.plan,
      mx: +mx.toFixed(1),
      my: +my.toFixed(1),
      angle: Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI),
    });
  }
  return out;
}

/** Нэрээр хайх: эхэлсэн нь түрүүнд */
export function searchRegions(data: MapData, q: string, limit = 7): MapRegion[] {
  const n = q.trim().toLowerCase();
  if (!n) return [];
  const hits = data.regions.filter((r) => r.name.toLowerCase().includes(n));
  hits.sort((a, b) => Number(!a.name.toLowerCase().startsWith(n)) - Number(!b.name.toLowerCase().startsWith(n)) || a.name.localeCompare(b.name, "mn"));
  return hits.slice(0, limit);
}

/** Цэг аль улс / аймагт байгааг олох (DOM-гүй: зогсоолын нэрийг санал болгоход) — төвд хамгийн ойрыг */
export function nearestRegion(data: MapData, x: number, y: number): MapRegion | null {
  let best: MapRegion | null = null;
  let bd = Infinity;
  for (const r of data.regions) {
    const d = (r.cx - x) ** 2 + (r.cy - y) ** 2;
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}
