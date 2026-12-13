import { useEffect, useRef, useState } from "react";

interface Props {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  /** Хувь дээр дарвал 100% */
  onReset: () => void;
  /** Хулганаар очиход дээр нь гарах газрын зураг */
  children?: React.ReactNode;
}

/**
 * Зүүн доод булан: − 100% +. Хувь дээр дарвал 100% болно.
 * Хулганаар очиход дээр нь board-ын жижиг газрын зураг нээгдэнэ.
 */
export function ZoomControl({ zoom, onZoomIn, onZoomOut, onReset, children }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const hold = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div
      className={open ? "zoom-wrap open" : "zoom-wrap"}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseEnter={() => hold(true, 120)}
      onMouseLeave={() => hold(false, 350)}
    >
      {open && children}
      <div className="zoom">
        <button type="button" aria-label="Жижигрүүлэх (⌘−)" title="Жижигрүүлэх (⌘−)" onClick={onZoomOut}>
          −
        </button>
        <button type="button" className="zoom-pct" title="100% болгох (⌘0)" onClick={onReset}>
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" aria-label="Томруулах (⌘+)" title="Томруулах (⌘+)" onClick={onZoomIn}>
          +
        </button>
      </div>
    </div>
  );
}
