import { memo, useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { clampSticker } from "../lib/board";
import { STICKER_MAX, STICKER_MIN, stickerDef } from "../lib/stickers";
import type { StickerItem } from "../lib/types";
import { MoveIcon, TrashIcon } from "./icons";

/** Sticker-ийн зураг (цагаан хүрээтэй). Сонгох самбарт ч ашиглана */
export const StickerArt = memo(function StickerArt({ kind, flip }: { kind: string; flip?: boolean }) {
  const def = stickerDef(kind);
  return (
    <svg className="sticker-svg" viewBox="0 0 100 100" aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      {def ? <g filter="url(#sb-diecut)" dangerouslySetInnerHTML={{ __html: def.svg }} /> : <circle cx="50" cy="50" r="40" fill="#ddd" />}
    </svg>
  );
});

/** Цагаан хүрээний шүүлтүүр: апп-д нэг удаа */
export function StickerDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <filter id="sb-diecut" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="3.4" result="d" />
        <feFlood floodColor="#fff" />
        <feComposite in2="d" operator="in" result="o" />
        <feMerge>
          <feMergeNode in="o" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      {/* Монголын газрын зураг: хилээ дагасан зузаан цагаан хүрээ (1000 өргөнтэй координатад) */}
      <filter id="sb-diecut-map" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="11" result="d" />
        <feFlood floodColor="#fff" />
        <feComposite in2="d" operator="in" result="o" />
        <feMerge>
          <feMergeNode in="o" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </svg>
  );
}

interface Props {
  sticker: StickerItem;
  name: string;
  scale: number;
  flash: boolean;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onStyle: (patch: Partial<Pick<StickerItem, "size" | "rot" | "flip" | "x" | "y">>) => void;
  onRemove: () => void;
  moveLabel: string;
  onMoveTo: () => void;
}

const STEP = 1.25;

/**
 * Board дээрх sticker. Дарвал сонгогдож, булангаас томруулах, дээд бариулаас эргүүлэх,
 * самбараас тусгал, зөөх, устгах. Delete — устгана, Esc — сонголт арилна.
 */
export function StickerCard(p: Props) {
  const { sticker: s } = p;
  const [selected, setSelected] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const origin = useRef({ x: s.x, y: s.y });
  const moved = useRef(0);
  const live = useRef(p);
  live.current = p;

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: s.x, y: s.y };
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

  // Сонгогдсон үед: гадна дарвал, Esc — сонголт арилна; Delete — устгана
  useEffect(() => {
    if (!selected) return;
    const out = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setSelected(false);
    };
    const key = (e: KeyboardEvent) => {
      const a = document.activeElement;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || (a as HTMLElement).isContentEditable)) return;
      if (e.key === "Escape") setSelected(false);
      else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        live.current.onRemove();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        // Сумаар бага багаар зөөх (⇧ — 10 дахин)
        e.preventDefault();
        const st = live.current.sticker;
        const d = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0;
        const dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
        live.current.onMove(st.x + dx, st.y + dy);
      }
    };
    document.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key);
    };
  }, [selected]);

  /** Булан / эргүүлэх бариул: төвөөс хулгана хүртэлх зай, өнцөг */
  const handle = (mode: "size" | "rot") => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = wrap.current?.querySelector<HTMLElement>(".sticker-art");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const start = { size: s.size, rot: s.rot, x: s.x, y: s.y };
    const a0 = Math.atan2(e.clientY - cy, e.clientX - cx);
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    target.classList.add("active");
    const move = (ev: PointerEvent) => {
      if (mode === "size") {
        // Төвөөс буланд хүрэх зай → хэмжээ (эргүүлсэн байсан ч зөв)
        const dist = Math.hypot(ev.clientX - cx, ev.clientY - cy) / live.current.scale;
        const size = clampSticker(dist * Math.SQRT2);
        const half = (size - start.size) / 2;
        live.current.onStyle({ size, x: start.x - half, y: start.y - half });
      } else {
        const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
        let rot = start.rot + ((a - a0) * 180) / Math.PI;
        // ⇧ — 15°-аар; 0°-д ойртвол наалдана
        rot = ev.shiftKey ? Math.round(rot / 15) * 15 : Math.abs(((rot % 360) + 360) % 360) < 4 || Math.abs(((rot % 360) + 360) % 360) > 356 ? 0 : rot;
        live.current.onStyle({ rot });
      }
    };
    const up = (ev: PointerEvent) => {
      target.classList.remove("active");
      if (target.hasPointerCapture(ev.pointerId)) target.releasePointerCapture(ev.pointerId);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const keep = (e: React.MouseEvent) => e.preventDefault();
  const grow = (dir: 1 | -1) => p.onStyle({ size: clampSticker(dir > 0 ? s.size * STEP : s.size / STEP) });

  const className = ["sticker", selected && "selected", lifted && moved.current > 3 && "lifted", p.flash && "flash"].filter(Boolean).join(" ");

  return (
    <div
      ref={wrap}
      className={className}
      data-fit
      data-mini="sticker"
      data-key={`stickers:${s.id}`}
      style={{ left: s.x, top: s.y, width: s.size, height: s.size, zIndex: s.z }}
      onPointerDown={p.onFront}
    >
      <div
        className="sticker-art"
        role="img"
        aria-label={`${p.name} sticker`}
        title={selected ? undefined : `${p.name} · дарж сонгох, чирж зөөх`}
        style={{ transform: `rotate(${s.rot}deg)` }}
        {...handleProps}
      >
        <StickerArt kind={s.kind} flip={s.flip} />
        {selected && (
          <>
            <span className="st-frame" aria-hidden="true" />
            <div className="st-rot" title="Чирж эргүүлэх (⇧ — 15°)" onPointerDown={handle("rot")} data-no-drag />
            <div className="st-size" title="Чирж томруулах, жижигрүүлэх" onPointerDown={handle("size")} data-no-drag />
          </>
        )}
      </div>

      {selected && (
        <div
          className="text-tools sticker-tools"
          role="toolbar"
          aria-label="Sticker"
          style={{ transform: `translateX(-50%) scale(${1 / p.scale}) translateY(-14px)` }}
          onMouseDown={keep}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="st-name">{p.name}</span>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label="Жижигрүүлэх" title="Жижигрүүлэх" disabled={s.size <= STICKER_MIN} onClick={() => grow(-1)}>
            −
          </button>
          <span className="tt-size" aria-label="Хэмжээ">
            {s.size}
          </span>
          <button type="button" className="tt-btn" aria-label="Томруулах" title="Томруулах" disabled={s.size >= STICKER_MAX} onClick={() => grow(1)}>
            +
          </button>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label="Зүүн тийш эргүүлэх" title="Зүүн тийш 15°" onClick={() => p.onStyle({ rot: s.rot - 15 })}>
            <RotIcon dir={-1} />
          </button>
          <button type="button" className="tt-btn" aria-label="Баруун тийш эргүүлэх" title="Баруун тийш 15°" onClick={() => p.onStyle({ rot: s.rot + 15 })}>
            <RotIcon dir={1} />
          </button>
          <button type="button" className={`tt-btn${s.flip ? " on" : ""}`} aria-label="Тусгал" aria-pressed={!!s.flip} title="Толин тусгал" onClick={() => p.onStyle({ flip: !s.flip })}>
            <FlipIcon />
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

function RotIcon({ dir }: { dir: 1 | -1 }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={dir < 0 ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M12.5 3v3h-3M12.2 6A5 5 0 1 0 13 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FlipIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 2v12M6 4.5 2.5 12H6zM10 4.5l3.5 7.5H10z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
