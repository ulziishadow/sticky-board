import type { Link, LinkEnd } from "../lib/types";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  /** Зөвхөн board дээр харагдаж буй хоёр төгсгөлтэй зураасууд */
  links: Link[];
  /** Картын байрлал, хэмжээ ("tags:ажил" → rect) — өгөгдлөөс, дэлгэцнээс гадуур байсан ч */
  rectOf: (key: string) => Rect | undefined;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggleArrow: (id: string) => void;
  /** Сумны чиглэлийг эргүүлэх */
  onReverse: (id: string) => void;
  onRemove: (id: string) => void;
  /** Холбох горимд: эхний note ба хулганы байрлал (world) */
  draft: { from: LinkEnd | null; to: { x: number; y: number } | null } | null;
}

const keyOf = (e: LinkEnd) => `${e.kind}:${e.id}`;

/** Тэгш өнцөгтийн төвөөс `toward` цэг рүү чиглэсэн шулуун хүрээг хаана огтлох вэ (+ жижиг зай) */
function edgePoint(r: Rect, toward: { x: number; y: number }, gap = 7) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
  const len = Math.hypot(dx, dy);
  return { x: cx + dx * t + (dx / len) * gap, y: cy + dy * t + (dy / len) * gap };
}

/** Note-уудын хооронд зураас; дээр нь дарахад сум, устгах товч гарна */
export function LinkLayer(p: Props) {
  const lines = p.links
    .map((l) => {
      const a = p.rectOf(keyOf(l.from));
      const b = p.rectOf(keyOf(l.to));
      if (!a || !b) return null;
      const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
      const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
      return { l, p1: edgePoint(a, cb), p2: edgePoint(b, ca, l.arrow ? 9 : 7) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  const sel = lines.find((x) => x.l.id === p.selected);
  const from = p.draft?.from ? p.rectOf(keyOf(p.draft.from)) : null;
  const draftTo = p.draft?.to;

  return (
    <>
      <svg className="links" width="1" height="1" aria-hidden="true">
        <defs>
          <marker id="link-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M1 1.2 9 5 1 8.8z" className="link-arrow" />
          </marker>
          <marker id="link-arrow-sel" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M1 1.2 9 5 1 8.8z" className="link-arrow sel" />
          </marker>
        </defs>
        {lines.map(({ l, p1, p2 }) => (
          <g key={l.id}>
            <line
              className={l.id === p.selected ? "link-line selected" : "link-line"}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              markerEnd={l.arrow ? `url(#${l.id === p.selected ? "link-arrow-sel" : "link-arrow"})` : undefined}
            />
            {/* Нарийн зураасыг амархан дарахын тулд өргөн, үл үзэгдэх давхарга */}
            <line
              className="link-hit"
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              onPointerDown={(e) => {
                e.stopPropagation();
                p.onSelect(l.id);
              }}
            />
          </g>
        ))}
        {from && draftTo && (
          <line
            className="link-line draft"
            x1={edgePoint(from, draftTo).x}
            y1={edgePoint(from, draftTo).y}
            x2={draftTo.x}
            y2={draftTo.y}
            markerEnd="url(#link-arrow)"
          />
        )}
      </svg>
      {from && (
        <div className="link-source" style={{ left: from.x - 6, top: from.y - 6, width: from.w + 12, height: from.h + 12 }} aria-hidden="true" />
      )}
      {sel && (
        <div
          className="link-toolbar"
          style={{ left: (sel.p1.x + sel.p2.x) / 2, top: (sel.p1.y + sel.p2.y) / 2 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {sel.l.arrow && (
            <button type="button" onClick={() => p.onReverse(sel.l.id)} title="Сумны чиглэлийг эргүүлэх" aria-label="Чиглэл эргүүлэх">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path
                  d="M2 4.5h9M8.5 2l2.5 2.5L8.5 7M12 9.5H3M5.5 7 3 9.5 5.5 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Эргүүлэх
            </button>
          )}
          <button type="button" onClick={() => p.onToggleArrow(sel.l.id)} aria-pressed={sel.l.arrow}>
            {sel.l.arrow ? "Сумгүй" : "Сумтай"}
          </button>
          <button type="button" className="danger" onClick={() => p.onRemove(sel.l.id)}>
            Устгах
          </button>
        </div>
      )}
    </>
  );
}
