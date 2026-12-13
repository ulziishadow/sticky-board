import { memo, useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { GROUPS, loadMapData, MAP_DIM, MAP_MAX_W, MAP_MIN_W, MAP_PAD, mapSize, routeLegs, statsText, type MapData } from "../lib/maps";
import type { MapItem, MapKind, MapPin } from "../lib/types";
import { MoveIcon, PencilIcon, TrashIcon } from "./icons";

/** Ачаалсан өгөгдөл (бүх газрын зураг нэг өгөгдлийг хуваалцана) */
export function useMapData(kind: MapKind) {
  const [data, setData] = useState<MapData | null>(null);
  useEffect(() => {
    let alive = true;
    loadMapData(kind).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [kind]);
  return data;
}

/** Улс / аймгууд — очсон эсэхээс хамаарч өнгө өөрчлөгдөхөд л дахин зурна */
export const Regions = memo(function Regions({ data, visited, labels, hover }: { data: MapData; visited: string; labels: boolean; hover?: string | null }) {
  const set = new Set(visited ? visited.split(",") : []);
  return (
    <g className="map-regions">
      {data.regions.map((r) => {
        const g = GROUPS[r.group] ?? GROUPS.AS;
        const on = set.has(r.id);
        return (
          <path key={r.id} className={["map-region", on && "on", hover === r.id && "hover"].filter(Boolean).join(" ")} data-region={r.id} d={r.d} fill={on ? g.visited : g.base}>
            <title>{on ? `${r.name} — очсон` : r.name}</title>
          </path>
        );
      })}
      {labels &&
        data.regions.map((r) =>
          r.area > 9000 ? (
            <text key={`t${r.id}`} className="map-label" x={r.cx} y={r.cy + 5} textAnchor="middle">
              {r.name}
            </text>
          ) : r.id === "mn3331" ? (
            <text key={`t${r.id}`} className="map-label ub" x={r.cx} y={r.cy - 12} textAnchor="middle">
              УБ
            </text>
          ) : null,
        )}
    </g>
  );
});

/** Монголын хилийг дагасан цагаан хүрээ, сүүдэр (шүүлтүүргүй — аймгуудыг зузаан зураасаар дахин зурна) */
export const Silhouette = memo(function Silhouette({ data }: { data: MapData }) {
  const paths = data.regions.map((r) => <path key={r.id} d={r.d} />);
  return (
    <>
      <g className="map-cut-shadow" transform="translate(0 7)">
        {paths}
      </g>
      <g className="map-cut">{paths}</g>
    </>
  );
});

/** Маршрут ба зогсоолууд. scale — зогсоолын хэмжээ (өгөгдлийн нэгжээр) */
export function RouteLayer(p: {
  pins: MapPin[];
  route: boolean;
  scale: number;
  selected?: string | null;
  onPinDown?: (pin: MapPin, e: React.PointerEvent<SVGGElement>) => void;
}) {
  const legs = p.route ? routeLegs(p.pins) : [];
  const numbered = p.route && p.pins.length > 1;
  return (
    <>
      {legs.length > 0 && (
        <g className="map-route" aria-hidden="true">
          {legs.map((l, i) => (
            <path key={`l${i}`} className={l.plan ? "leg plan" : "leg"} d={l.d} style={{ strokeWidth: 3.4 * p.scale, strokeDasharray: l.plan ? `${9 * p.scale} ${7 * p.scale}` : undefined }} />
          ))}
          {legs.map((l, i) => (
            <path key={`a${i}`} className={l.plan ? "leg-arrow plan" : "leg-arrow"} d="M-5 -5 L4 0 L-5 5" transform={`translate(${l.mx} ${l.my}) rotate(${l.angle}) scale(${p.scale})`} />
          ))}
        </g>
      )}
      {p.pins.map((pin, i) => (
        <g
          key={pin.id}
          className={["map-pin", pin.plan && "plan", p.selected === pin.id && "sel"].filter(Boolean).join(" ")}
          transform={`translate(${pin.x} ${pin.y}) scale(${p.scale})`}
          data-no-drag={p.onPinDown ? "" : undefined}
          onPointerDown={p.onPinDown ? (e) => p.onPinDown!(pin, e) : undefined}
        >
          <title>{[pin.name || "Зогсоол", pin.date, pin.plan ? "очих" : "очсон"].filter(Boolean).join(" · ")}</title>
          <ellipse className="pin-shadow" cx="0" cy="0" rx="6" ry="2.2" />
          <path className="pin-body" d="M0 0C-3.5 -8 -10.5 -13 -10.5 -21A10.5 10.5 0 1 1 10.5 -21C10.5 -13 3.5 -8 0 0Z" />
          {numbered ? (
            <text className="pin-no" x="0" y="-16.8" textAnchor="middle">
              {i + 1}
            </text>
          ) : (
            <circle className="pin-dot" cx="0" cy="-21" r="4" />
          )}
          {(pin.name || pin.date) && (
            <text className="pin-label" x="14" y="-19">
              {pin.name}
              {pin.date && (
                <tspan className="pin-date" x="14" dy="15">
                  {pin.date}
                </tspan>
              )}
            </text>
          )}
        </g>
      ))}
    </>
  );
}

export const mapViewBox = (kind: MapKind) => {
  const d = MAP_DIM[kind];
  return { x: -MAP_PAD, y: -MAP_PAD, w: d.w + 2 * MAP_PAD, h: d.h + 2 * MAP_PAD };
};

/** Picker-т харуулах жижиг зураг */
export function MapThumb({ kind }: { kind: MapKind }) {
  const data = useMapData(kind);
  const v = mapViewBox(kind);
  return (
    <svg className={`map-thumb k-${kind}`} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} aria-hidden="true">
      {kind === "world" && <rect x={v.x} y={v.y} width={v.w} height={v.h} rx={40} fill="#cfe8f7" />}
      {data && kind === "mongolia" && <Silhouette data={data} />}
      {data && <Regions data={data} visited="" labels={false} />}
    </svg>
  );
}

/** Тайлбар: будсан, очсон, очих */
export function MapLegend({ map }: { map: MapItem }) {
  const hasPins = map.pins.length > 0;
  const hasPlan = map.pins.some((p) => p.plan);
  const hasDone = map.pins.some((p) => !p.plan);
  return (
    <span className="map-legend">
      {map.paint !== false && map.visited.length > 0 && (
        <span>
          <i className="lg-fill" /> Очсон {map.kind === "mongolia" ? "аймаг" : "улс"}
        </span>
      )}
      {hasPins && hasDone && (
        <span>
          <i className="lg-pin" /> Очсон
        </span>
      )}
      {hasPins && hasPlan && (
        <span>
          <i className="lg-pin plan" /> Очих
        </span>
      )}
    </span>
  );
}

interface Props {
  map: MapItem;
  scale: number;
  flash: boolean;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onEdit: (patch: Partial<Pick<MapItem, "width" | "title" | "route" | "paint">>) => void;
  /** Том засварлагчийг нээх */
  onOpen: () => void;
  onRemove: () => void;
  moveLabel: string;
  onMoveTo: () => void;
}

/**
 * Board дээрх газрын зураг (sticker шиг харагдана). Дарвал сонгогдож самбар гарна,
 * давхар дарвал (эсвэл «Засах») том засварлагч нээгдэнэ. Чирвэл зөөгдөнө.
 */
export function MapCard(p: Props) {
  const { map: m } = p;
  const data = useMapData(m.kind);
  const [selected, setSelected] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: m.x, y: m.y });
  const moved = useRef(0);
  const live = useRef(p);
  live.current = p;
  const size = mapSize(m);
  const v = mapViewBox(m.kind);

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: m.x, y: m.y };
      moved.current = 0;
      p.onFront();
    },
    onMove: (dx, dy) => {
      moved.current = Math.max(moved.current, Math.abs(dx) * p.scale, Math.abs(dy) * p.scale);
      if (moved.current > 3) p.onMove(origin.current.x + dx, origin.current.y + dy);
    },
    onEnd: () => {
      if (moved.current <= 3) setSelected(true);
    },
  });

  useEffect(() => {
    if (!selected) return;
    const out = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setSelected(false);
    };
    const key = (e: KeyboardEvent) => {
      const a = document.activeElement;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || (a as HTMLElement).isContentEditable)) return;
      if (e.key === "Escape") setSelected(false);
      else if (e.key === "Enter") {
        e.preventDefault();
        live.current.onOpen();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        live.current.onRemove();
      }
    };
    document.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key);
    };
  }, [selected]);

  const keep = (e: React.MouseEvent) => e.preventDefault();
  const pinScale = (MAP_DIM[m.kind].w / m.width) * 1.15;
  const artH = size.h - 40;
  const className = ["map-item", `k-${m.kind}`, selected && "selected", lifted && moved.current > 3 && "lifted", p.flash && "flash"].filter(Boolean).join(" ");

  return (
    <div
      ref={wrap}
      className={className}
      data-fit
      data-mini="map"
      data-key={`maps:${m.id}`}
      style={{ left: m.x, top: m.y, width: size.w, height: size.h, zIndex: m.z }}
      onPointerDown={p.onFront}
    >
      <div className="map-art" style={{ height: artH }} role="img" aria-label={`${m.title}: ${statsText(m, data)}`} title={selected ? undefined : "Дарж сонгох · давхар дарж засах · чирж зөөх"} onDoubleClick={p.onOpen} {...handleProps}>
        <svg className="map-svg" viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`} preserveAspectRatio="none">
          {m.kind === "world" && <rect className="map-sea" x={v.x} y={v.y} width={v.w} height={v.h} rx={30} />}
          {data && m.kind === "mongolia" && <Silhouette data={data} />}
          {data ? <Regions data={data} visited={m.paint === false ? "" : m.visited.join(",")} labels={m.kind === "mongolia"} /> : null}
          <RouteLayer pins={m.pins} route={m.route} scale={Math.min(2.4, Math.max(0.9, pinScale))} />
        </svg>
        {!data && <div className="map-loading">Газрын зураг ачаалж байна…</div>}
      </div>

      <div className="map-caption">
        <span className="map-title">{m.title}</span>
        {m.visited.length || m.pins.length ? (
          <>
            <span className="map-stats">{statsText(m, data)}</span>
            <MapLegend map={m} />
          </>
        ) : (
          <span className="map-stats">Давхар дарж очсон газар, аяллаа тэмдэглэнэ</span>
        )}
      </div>

      {selected && (
        <div
          className="text-tools map-tools"
          role="toolbar"
          aria-label="Газрын зураг"
          style={{ transform: `translateX(-50%) scale(${1 / p.scale}) translateY(-12px)` }}
          onMouseDown={keep}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button type="button" className="tt-btn primary" title="Том цонхонд засах (давхар дарах, Enter)" onClick={p.onOpen}>
            <PencilIcon /> Засах
          </button>
          <span className="tt-sep" />
          <button type="button" className={`tt-btn${m.paint !== false ? " on" : ""}`} aria-pressed={m.paint !== false} title="Очсон улс/аймгийн будалтыг харуулах" onClick={() => p.onEdit({ paint: m.paint === false })}>
            Будалт
          </button>
          <button type="button" className={`tt-btn${m.route ? " on" : ""}`} aria-pressed={m.route} title="Аяллын маршрутыг харуулах" onClick={() => p.onEdit({ route: !m.route })}>
            Маршрут
          </button>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label="Жижигрүүлэх" title="Жижигрүүлэх" disabled={m.width <= MAP_MIN_W} onClick={() => p.onEdit({ width: m.width / 1.2 })}>
            −
          </button>
          <button type="button" className="tt-btn" aria-label="Томруулах" title="Томруулах" disabled={m.width >= MAP_MAX_W} onClick={() => p.onEdit({ width: m.width * 1.2 })}>
            +
          </button>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label={p.moveLabel} title={p.moveLabel} onClick={p.onMoveTo}>
            <MoveIcon />
          </button>
          <button type="button" className="tt-btn danger" aria-label="Устгах" title="Устгах (Delete)" onClick={p.onRemove}>
            <TrashIcon />
          </button>
        </div>
      )}
    </div>
  );
}
