import { useRef, useState, type PointerEvent } from "react";

interface DragOptions {
  /** Board-ын zoom: дэлгэцийн шилжилтийг world координат руу хувиргана */
  scale: number;
  onStart?: () => void;
  /** Эхэлсэн цэгээс хойших шилжилт (world координатаар) */
  onMove: (dx: number, dy: number) => void;
  onEnd?: () => void;
  /** Note-ийг folder дээр тавьж зөөх боломжтой чирэлт (App «sb-drag» үйл явдлаар сонсоно) */
  droppable?: boolean;
}

/** Чирэлтийн үе шат: App нь folder дээр тавьсныг таньж зөөнө */
export interface DragSignal {
  phase: "start" | "move" | "end";
  /** "tags:ажил", "docs:abc" гэх мэт */
  key: string;
  x: number;
  y: number;
}

const signal = (detail: DragSignal) => window.dispatchEvent(new CustomEvent<DragSignal>("sb-drag", { detail }));

/**
 * Барьж чирэх. Pointer capture ашиглах тул хулгана board-оос гарсан ч чирэлт үргэлжилнэ.
 * Бариул доторх товч, бичих талбараас эхэлсэн даралт чирэлт болохгүй.
 */
export function useDrag({ scale, onStart, onMove, onEnd, droppable }: DragOptions) {
  const start = useRef<{ px: number; py: number } | null>(null);
  const key = useRef<string | null>(null);
  const [lifted, setLifted] = useState(false);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, [data-no-drag]")) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { px: e.clientX, py: e.clientY };
    setLifted(true);
    onStart?.();
    key.current = droppable ? (e.currentTarget.closest("[data-key]")?.getAttribute("data-key") ?? null) : null;
    if (key.current) signal({ phase: "start", key: key.current, x: e.clientX, y: e.clientY });
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s) return;
    onMove((e.clientX - s.px) / scale, (e.clientY - s.py) / scale);
    if (key.current) signal({ phase: "move", key: key.current, x: e.clientX, y: e.clientY });
  };

  const end = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    start.current = null;
    setLifted(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    onEnd?.();
    if (key.current) signal({ phase: "end", key: key.current, x: e.clientX, y: e.clientY });
    key.current = null;
  };

  return {
    lifted,
    handleProps: { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end },
  };
}
