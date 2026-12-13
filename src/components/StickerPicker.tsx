import { useEffect, useRef, useState } from "react";
import { STICKER_DEFAULT, STICKER_PACKS } from "../lib/stickers";
import { StickerArt } from "./StickerCard";
import { MapThumb } from "./MapCard";
import { MAP_KINDS } from "../lib/maps";
import { XIcon } from "./icons";

interface Props {
  zoom: number;
  /** Дарсан: дэлгэцийн төвд */
  onPick: (kind: string) => void;
  /** Board дээр чирж тавьсан (дэлгэцийн координат) */
  onDrop: (kind: string, clientX: number, clientY: number) => void;
  onClose: () => void;
}

const TAB_KEY = "sticky-board-sticker-tab";

/** Sticker сонгох самбар: багцаар, дарж эсвэл board руу чирж наана */
export function StickerPicker({ zoom, onPick, onDrop, onClose }: Props) {
  const [tab, setTab] = useState(() => {
    try {
      const t = window.localStorage.getItem(TAB_KEY);
      return t === "maps" || STICKER_PACKS.some((p) => p.id === t) ? (t as string) : STICKER_PACKS[0].id;
    } catch {
      return STICKER_PACKS[0].id;
    }
  });
  const [ghost, setGhost] = useState<{ kind: string; x: number; y: number } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pack = STICKER_PACKS.find((p) => p.id === tab) ?? STICKER_PACKS[0];

  useEffect(() => {
    try {
      window.localStorage.setItem(TAB_KEY, tab);
    } catch {
      /* хадгалахгүй */
    }
  }, [tab]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  /** Дарах уу, чирэх үү: 5px-ээс их хөдөлбөл чирэлт */
  const press = (kind: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      dragging = true;
      setGhost({ kind, x: ev.clientX, y: ev.clientY });
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      setGhost(null);
      if (!dragging) return onPick(kind);
      const r = panel.current?.getBoundingClientRect();
      const inside = r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      if (!inside) onDrop(kind, ev.clientX, ev.clientY);
    };
    const cancel = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      setGhost(null);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
  };

  const g = STICKER_DEFAULT * zoom;

  return (
    <>
      <div
        ref={panel}
        className="sticker-picker"
        role="dialog"
        aria-label="Sticker"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <header className="sp-head">
          <strong>Sticker</strong>
          <span>Дарж наах эсвэл board руу чирэх</span>
          <button type="button" className="history-close" aria-label="Хаах" onClick={onClose}>
            <XIcon size={11} />
          </button>
        </header>
        <div className="sp-tabs" role="tablist">
          {STICKER_PACKS.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={p.id === tab} onClick={() => setTab(p.id)}>
              {p.name}
            </button>
          ))}
          <button type="button" role="tab" className="sp-tab-map" aria-selected={tab === "maps"} onClick={() => setTab("maps")}>
            Газрын зураг
          </button>
        </div>
        {tab === "maps" ? (
          <div className="sp-maps" role="tabpanel" aria-label="Газрын зураг">
            {MAP_KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                className="sp-item sp-map"
                aria-label={k.name}
                title={k.name}
                onPointerDown={press(`map:${k.kind}`)}
                onClick={(e) => e.detail === 0 && onPick(`map:${k.kind}`)}
              >
                <MapThumb kind={k.kind} />
                <span>{k.name}</span>
              </button>
            ))}
            <p className="sp-note">Очсон улс, аймгаа будаж, цэг тавьж, аяллын маршрутаа зурна.</p>
          </div>
        ) : (
        <div className="sp-grid" role="tabpanel" aria-label={pack.name}>
          {pack.items.map((s) => (
            <button key={s.id} type="button" className="sp-item" aria-label={s.name} title={s.name} onPointerDown={press(s.id)} onClick={(e) => e.detail === 0 && onPick(s.id)}>
              <StickerArt kind={s.id} />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        )}
      </div>
      {ghost && (
        <div className="sp-ghost" style={{ left: ghost.x - g / 2, top: ghost.y - g / 2, width: g, height: g }} aria-hidden="true">
          {ghost.kind.startsWith("map:") ? <MapThumb kind={ghost.kind.slice(4) as "world" | "mongolia"} /> : <StickerArt kind={ghost.kind} />}
        </div>
      )}
    </>
  );
}
