import { useRef } from "react";
import type { LBox } from "../lib/layout";
import type { Viewport } from "../lib/types";

interface Props {
  /** Board дээрх бүх карт (өгөгдлөөс) */
  boxes: LBox[];
  viewport: Viewport;
  /** Board-ын харагдах хэмжээ (px) */
  screen: { w: number; h: number };
  /** Газрын зураг дээр дарж/чирэхэд: энэ цэг (world) дэлгэцийн голд ирнэ */
  onCenter: (x: number, y: number, glide: boolean) => void;
  onFit: () => void;
}

interface Shape {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
  color: string;
}

/** Газрын зураг дээрх төрөл (CSS: .mini-shape.k-*) */
const MINI: Record<string, string> = { days: "day", tags: "tag", notes: "note", tables: "table", docs: "doc", texts: "text", stickers: "sticker", maps: "map", folders: "folder", frames: "frame", card: "card" };

const W = 232;
const H = 156;
const PAD = 60;

interface Mapping {
  ox: number;
  oy: number;
  s: number;
}

/** Board-ын тойм: бүх note жижиг тэгш өнцөгтөөр, одоо харагдаж буй хэсэг хүрээгээр */
export function MiniMap({ boxes, viewport, screen, onCenter, onFit }: Props) {
  const dragMap = useRef<Mapping | null>(null);
  const shapes: Shape[] = boxes.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, kind: MINI[b.kind] ?? "note", color: b.color }));

  // Харагдаж буй хэсэг (world координатаар)
  const view = {
    x: -viewport.panX / viewport.zoom,
    y: -viewport.panY / viewport.zoom,
    w: screen.w / viewport.zoom,
    h: screen.h / viewport.zoom,
  };

  // Чирж байх үед масштаб тогтвортой байна (эс тэгвэл зураг доргино)
  let map: Mapping;
  if (dragMap.current) map = dragMap.current;
  else {
    const all = [...shapes, view];
    const x0 = Math.min(...all.map((r) => r.x)) - PAD;
    const y0 = Math.min(...all.map((r) => r.y)) - PAD;
    const x1 = Math.max(...all.map((r) => r.x + r.w)) + PAD;
    const y1 = Math.max(...all.map((r) => r.y + r.h)) + PAD;
    const s = Math.min(W / (x1 - x0), H / (y1 - y0));
    map = { s, ox: (W - (x1 - x0) * s) / 2 - x0 * s, oy: (H - (y1 - y0) * s) / 2 - y0 * s };
  }
  const tx = (x: number) => x * map.s + map.ox;
  const ty = (y: number) => y * map.s + map.oy;

  const toWorld = (e: React.PointerEvent, m: Mapping) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left - m.ox) / m.s, y: (e.clientY - r.top - m.oy) / m.s };
  };

  return (
    <div className="minimap" role="group" aria-label="Board-ын тойм">
      <div
        className="minimap-canvas"
        style={{ width: W, height: H }}
        title="Дарж эсвэл чирж шилжинэ"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragMap.current = map;
          const p = toWorld(e, map);
          onCenter(p.x, p.y, true);
        }}
        onPointerMove={(e) => {
          const m = dragMap.current;
          if (!m) return;
          const p = toWorld(e, m);
          onCenter(p.x, p.y, false);
        }}
        onPointerUp={() => (dragMap.current = null)}
        onPointerCancel={() => (dragMap.current = null)}
      >
        {shapes.map((r, i) => (
          <div
            key={i}
            className={`mini-shape k-${r.kind}`}
            style={{
              left: tx(r.x),
              top: ty(r.y),
              width: Math.max(2, r.w * map.s),
              height: Math.max(2, r.h * map.s),
              background: r.color,
            }}
          />
        ))}
        <div
          className="mini-view"
          style={{ left: tx(view.x), top: ty(view.y), width: view.w * map.s, height: view.h * map.s }}
        />
      </div>
      <div className="minimap-foot">
        <span>{shapes.filter((s) => s.kind !== "frame" && s.kind !== "card").length} note</span>
        <button type="button" onClick={onFit}>
          Бүгдийг харах
        </button>
      </div>
    </div>
  );
}
