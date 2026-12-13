import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GROUPS, MAP_DIM, mapKindInfo, nearestRegion, searchRegions, statsText, type MapData, type MapRegion } from "../lib/maps";
import type { MapItem, MapPin } from "../lib/types";
import { mapViewBox, MapLegend, Regions, RouteLayer, useMapData } from "./MapCard";
import { TrashIcon, XIcon } from "./icons";

type Tab = "visited" | "route";

interface Props {
  map: MapItem;
  onEdit: (patch: Partial<Pick<MapItem, "title" | "route" | "paint">>) => void;
  onToggle: (region: string) => void;
  onAddPin: (pin: MapPin) => void;
  onEditPin: (id: string, patch: Partial<Omit<MapPin, "id">>) => void;
  onRemovePin: (id: string) => void;
  onReorderPin: (id: string, dir: -1 | 1) => void;
  onClose: () => void;
}

const stopId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
type View = { x: number; y: number; w: number; h: number };

/**
 * Газрын зургийг том цонхонд засах: томруулж/гүйлгэж харна.
 * «Очсон газар» — улс/аймаг дээр дарж будна, нэрээр хайж нэмнэ, жагсаалтаар хасна.
 * «Аяллын төлөвлөгөө» — газрын зураг дээр дарж эсвэл хайж зогсоол нэмнэ; дараалал, огноо, очсон/очих.
 */
export function MapEditor(p: Props) {
  const { map: m } = p;
  const data = useMapData(m.kind);
  const info = mapKindInfo(m.kind);
  const full = mapViewBox(m.kind);
  const [tab, setTab] = useState<Tab>(m.pins.length && !m.visited.length ? "route" : "visited");
  const [view, setView] = useState<View>(full);
  const [hover, setHover] = useState<MapRegion | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [title, setTitle] = useState(m.title);
  const svg = useRef<SVGSVGElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const live = useRef(p);
  live.current = p;
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => setTitle(m.title), [m.title]);

  // Esc — хаах (бичих талбарт бол эхлээд талбараас гарна)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const a = document.activeElement as HTMLElement | null;
      e.stopPropagation();
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) a.blur();
      else live.current.onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  /** Дэлгэцийн цэг → газрын зургийн координат */
  const toMap = (cx: number, cy: number) => {
    const s = svg.current;
    const ctm = s?.getScreenCTM();
    if (!s || !ctm) return null;
    const pt = s.createSVGPoint();
    pt.x = cx;
    pt.y = cy;
    const r = pt.matrixTransform(ctm.inverse());
    return { x: r.x, y: r.y };
  };

  const clampView = (v: View): View => {
    const w = Math.min(full.w, Math.max(full.w / 14, v.w));
    const h = (w * full.h) / full.w;
    const x = Math.min(full.x + full.w - w, Math.max(full.x, v.x));
    const y = Math.min(full.y + full.h - h, Math.max(full.y, v.y));
    return { x, y, w, h };
  };

  /** (cx, cy) цэгийг хөдөлгөхгүйгээр томруулах */
  const zoomAt = (k: number, cx?: number, cy?: number) => {
    const v = viewRef.current;
    const r = svg.current?.getBoundingClientRect();
    const at = cx !== undefined && cy !== undefined ? toMap(cx, cy) : null;
    const px = at ? at.x : v.x + v.w / 2;
    const py = at ? at.y : v.y + v.h / 2;
    const w = v.w / k;
    const h = (w * full.h) / full.w;
    const fx = at && r ? (px - v.x) / v.w : 0.5;
    const fy = at && r ? (py - v.y) / v.h : 0.5;
    setView(clampView({ x: px - fx * w, y: py - fy * h, w, h }));
  };

  // Хулганы дугуй / touchpad
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      // Board-той адил: чимхэх / ⌘ + дугуй — томруулах, бусад нь гүйлгэх
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
      } else {
        const v = viewRef.current;
        const r = el.getBoundingClientRect();
        const k = v.w / r.width;
        setView(clampView({ ...v, x: v.x + e.deltaX * k, y: v.y + (e.shiftKey ? 0 : e.deltaY) * k }));
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Чирвэл гүйлгэнэ; хөдөлгөөгүй дарвал — горимын үйлдэл */
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const v0 = viewRef.current;
    const target = e.target as Element;
    const r = el.getBoundingClientRect();
    const k = v0.w / Math.min(r.width, (r.height * full.w) / full.h);
    let panning = false;
    const move = (ev: PointerEvent) => {
      if (!panning && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      panning = true;
      el.classList.add("panning");
      setView(clampView({ ...v0, x: v0.x - (ev.clientX - sx) * k, y: v0.y - (ev.clientY - sy) * k }));
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.classList.remove("panning");
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      if (!panning) click(target, ev.clientX, ev.clientY);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  const regionOf = (t: Element | null) => {
    const id = (t?.closest("[data-region]") as SVGElement | null)?.dataset.region;
    return id && data ? (data.regions.find((r) => r.id === id) ?? null) : null;
  };

  const addStop = (x: number, y: number, name: string) => {
    const id = stopId();
    p.onAddPin({ id, x, y, name, plan: true });
    setSel(id);
    requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>(`[data-stop="${id}"] .stop-name`)?.focus());
  };

  const click = (target: Element, cx: number, cy: number) => {
    if (tab === "visited") {
      const r = regionOf(target);
      if (r) p.onToggle(r.id);
      return;
    }
    const at = toMap(cx, cy);
    const d = MAP_DIM[m.kind];
    if (!at || at.x < 0 || at.y < 0 || at.x > d.w || at.y > d.h) return;
    const r = regionOf(target) ?? (data ? nearestRegion(data, at.x, at.y) : null);
    addStop(at.x, at.y, r?.name ?? "");
  };

  /** Зогсоолыг чирж зөөх; дарвал жагсаалтад сонгоно */
  const pinDown = (pin: MapPin, e: React.PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (tab !== "route") setTab("route");
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    let drag = false;
    const move = (ev: PointerEvent) => {
      if (!drag && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      drag = true;
      const at = toMap(ev.clientX, ev.clientY);
      if (at) live.current.onEditPin(pin.id, { x: at.x, y: at.y });
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      setSel(pin.id);
      requestAnimationFrame(() => list.current?.querySelector(`[data-stop="${pin.id}"]`)?.scrollIntoView({ block: "nearest" }));
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  /** Хайлтаас: очсон газар — будна; маршрут — тэр газрын төвд зогсоол */
  const pick = (r: MapRegion) => {
    setQ("");
    if (tab === "visited") {
      if (!m.visited.includes(r.id)) p.onToggle(r.id);
    } else addStop(r.cx, r.cy, r.name);
    // Тэр газар руу ойртуулна
    const w = Math.max(full.w / 5, Math.min(full.w, Math.sqrt(r.area) * 6));
    const h = (w * full.h) / full.w;
    setView(clampView({ x: r.cx - w / 2, y: r.cy - h / 2, w, h }));
  };

  const hits = data ? searchRegions(data, q) : [];
  const scale = (view.w / full.w) * 1.25;

  return (
    <div className="map-editor-backdrop" onPointerDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div className="map-editor" role="dialog" aria-modal="true" aria-label={`${m.title} — засах`} onPointerDown={(e) => e.stopPropagation()}>
        <header className="me-head">
          <input
            className="me-title"
            aria-label="Газрын зургийн нэр"
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => p.onEdit({ title })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
          <span className="me-stats">{statsText(m, data)}</span>
          <button type="button" className="me-done" onClick={p.onClose}>
            Болсон
          </button>
        </header>

        <div className="me-body">
          <div className="me-map">
            <svg
              ref={svg}
              className={`me-svg k-${m.kind} tab-${tab}`}
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
              onPointerDown={down}
              onPointerMove={(e) => {
                if (e.buttons) return;
                const r = regionOf(e.target as Element);
                setHover((h) => (h?.id === r?.id ? h : r));
              }}
              onPointerLeave={() => setHover(null)}
            >
              <rect className="map-sea" x={full.x - 2000} y={full.y - 2000} width={full.w + 4000} height={full.h + 4000} />
              {data && <Regions data={data} visited={m.paint === false && tab === "route" ? "" : m.visited.join(",")} labels={m.kind === "mongolia"} hover={hover?.id} />}
              <g className={tab === "visited" ? "me-pins dim" : "me-pins"}>
                <RouteLayer pins={m.pins} route={m.route} scale={scale} selected={sel} onPinDown={pinDown} />
              </g>
            </svg>
            {!data && <div className="map-loading">Газрын зураг ачаалж байна…</div>}
            <div className="me-hint">
              {hover ? (
                <strong>
                  {hover.name}
                  {m.visited.includes(hover.id) ? " · очсон" : ""}
                </strong>
              ) : tab === "visited" ? (
                `${info.unit === "улс" ? "Улс" : "Аймаг"} дээр дарж очсон гэж будна · дахин дарвал арилна`
              ) : (
                "Газрын зураг дээр дарж зогсоол нэмнэ · зогсоолыг чирж зөөнө"
              )}
            </div>
            <div className="me-zoom">
              <button type="button" aria-label="Томруулах" title="Томруулах" onClick={() => zoomAt(1.5)}>
                +
              </button>
              <button type="button" aria-label="Жижигрүүлэх" title="Жижигрүүлэх" onClick={() => zoomAt(1 / 1.5)}>
                −
              </button>
              <button type="button" aria-label="Бүтнээр харах" title="Бүтнээр харах" onClick={() => setView(full)}>
                ⤢
              </button>
            </div>
            {(m.pins.length > 0 || (m.visited.length > 0 && m.paint !== false)) && (
              <div className="me-legend">
                <MapLegend map={m} />
              </div>
            )}
          </div>

          <aside className="me-side">
            <div className="me-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === "visited"} onClick={() => setTab("visited")}>
                Очсон газар
                <span className="me-count">{m.visited.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={tab === "route"} onClick={() => setTab("route")}>
                Аяллын төлөвлөгөө
                <span className="me-count">{m.pins.length}</span>
              </button>
            </div>

            <div className="me-search">
              <input
                aria-label={tab === "visited" ? `${info.unit} хайх` : "Газар хайж зогсоол нэмэх"}
                placeholder={tab === "visited" ? `${info.unit === "улс" ? "Улс" : "Аймаг"} хайж нэмэх…` : "Газар хайж зогсоол нэмэх…"}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && hits[0]) pick(hits[0]);
                }}
              />
              {hits.length > 0 && (
                <ul className="me-hits" role="listbox">
                  {hits.map((r) => (
                    <li key={r.id}>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)}>
                        <i style={{ background: (GROUPS[r.group] ?? GROUPS.AS).visited }} />
                        {r.name}
                        {tab === "visited" && m.visited.includes(r.id) && <span className="me-hit-on">очсон</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {tab === "visited" ? (
              <VisitedList map={m} data={data} onToggle={p.onToggle} />
            ) : (
              <>
                {m.pins.length === 0 ? (
                  <p className="me-empty">
                    Аяллаа зогсоол зогсоолоор нь төлөвлөнө: газрын зураг дээр дарах эсвэл дээрх талбарт хайна. Зогсоол бүрт огноо бичиж, очсоныхоо дараа «Очсон» болгоно.
                  </p>
                ) : (
                  <ol className="me-stops" ref={list}>
                    {m.pins.map((pin, i) => (
                      <li key={pin.id} data-stop={pin.id} className={sel === pin.id ? "sel" : undefined} onFocusCapture={() => setSel(pin.id)} onClick={() => setSel(pin.id)}>
                        <span className={pin.plan ? "stop-no plan" : "stop-no"}>{i + 1}</span>
                        <div className="stop-main">
                          <input className="stop-name" aria-label={`${i + 1}-р зогсоолын нэр`} placeholder="Газрын нэр" value={pin.name} maxLength={80} onChange={(e) => p.onEditPin(pin.id, { name: e.target.value })} />
                          <input className="stop-date" aria-label={`${i + 1}-р зогсоолын огноо`} placeholder="Огноо (ж: 2027.07.12)" value={pin.date ?? ""} maxLength={30} onChange={(e) => p.onEditPin(pin.id, { date: e.target.value })} />
                        </div>
                        <div className="stop-side">
                          <button
                            type="button"
                            className={pin.plan ? "stop-status plan" : "stop-status"}
                            title={pin.plan ? "Очих (төлөвлөсөн) — дарвал Очсон болно" : "Очсон — дарвал Очих болно"}
                            onClick={() => p.onEditPin(pin.id, { plan: !pin.plan })}
                          >
                            {pin.plan ? "Очих" : "✓ Очсон"}
                          </button>
                          <span className="stop-tools">
                            <button type="button" aria-label="Өмнө" title="Өмнө" disabled={i === 0} onClick={() => p.onReorderPin(pin.id, -1)}>
                              ↑
                            </button>
                            <button type="button" aria-label="Дараа" title="Дараа" disabled={i === m.pins.length - 1} onClick={() => p.onReorderPin(pin.id, 1)}>
                              ↓
                            </button>
                            <button type="button" className="stop-del" aria-label={`${pin.name || "Зогсоол"} устгах`} title="Устгах" onClick={() => p.onRemovePin(pin.id)}>
                              <TrashIcon />
                            </button>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}

            <div className="me-options">
              <label>
                <input type="checkbox" checked={m.paint !== false} onChange={(e) => p.onEdit({ paint: e.target.checked })} />
                Board дээр будалт харуулах
              </label>
              <label>
                <input type="checkbox" checked={m.route} onChange={(e) => p.onEdit({ route: e.target.checked })} />
                Маршрутын шугам харуулах
              </label>
            </div>
          </aside>
        </div>
        <button type="button" className="history-close me-x" aria-label="Хаах" onClick={p.onClose}>
          <XIcon size={11} />
        </button>
      </div>
    </div>
  );
}

/** Очсон газрууд — тив / бүсээр */
function VisitedList({ map, data, onToggle }: { map: MapItem; data: MapData | null; onToggle: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [map.visited.length]);
  if (!data) return null;
  if (!map.visited.length)
    return (
      <p className="me-empty">
        Очсон {map.kind === "mongolia" ? "аймаг" : "улс"} алга. Газрын зураг дээр дарах эсвэл дээрх талбарт нэрээр нь хайж нэмнэ.
      </p>
    );
  const byId = new Map(data.regions.map((r) => [r.id, r]));
  const groups = new Map<string, MapRegion[]>();
  for (const id of map.visited) {
    const r = byId.get(id);
    if (!r) continue;
    groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  }
  return (
    <div className="me-visited" ref={ref}>
      {[...groups.entries()].map(([g, rs]) => (
        <section key={g}>
          <h4>
            <i style={{ background: (GROUPS[g] ?? GROUPS.AS).visited }} />
            {(GROUPS[g] ?? GROUPS.AS).name}
            <span>{rs.length}</span>
          </h4>
          <ul>
            {rs.map((r) => (
              <li key={r.id}>
                {r.name}
                <button type="button" aria-label={`${r.name} хасах`} title="Хасах" onClick={() => onToggle(r.id)}>
                  <XIcon size={9} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
