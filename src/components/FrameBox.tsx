import { useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import type { Frame } from "../lib/types";
import { FolderIcon, XIcon } from "./icons";

interface Props {
  frame: Frame;
  scale: number;
  renaming: boolean;
  onRenameStart: () => void;
  onRename: (name: string) => void;
  /** Чирж эхлэхэд: доторх note-уудыг бүртгэнэ */
  onDragStart: () => void;
  onDrag: (dx: number, dy: number) => void;
  onResize: (w: number, h: number) => void;
  onRemove: () => void;
  /** Хүрээг доторх note-уудтай нь өөр folder руу зөөх */
  onMoveTo: () => void;
  moveLabel: string;
}

/** Нэртэй хүрээ. Нэрээс нь барьж чирэхэд доторх tag/table note-ууд хамт зөөгдөнө. */
export function FrameBox(p: Props) {
  const { frame } = p;
  const [name, setName] = useState(frame.name);
  const size = useRef({ w: frame.w, h: frame.h });

  const move = useDrag({ scale: p.scale, onStart: p.onDragStart, onMove: p.onDrag, droppable: true });
  const resize = useDrag({
    scale: p.scale,
    onStart: () => (size.current = { w: frame.w, h: frame.h }),
    onMove: (dx, dy) => p.onResize(size.current.w + dx, size.current.h + dy),
  });

  useEffect(() => {
    if (p.renaming) setName(frame.name);
  }, [p.renaming, frame.name]);

  return (
    <div
      className={move.lifted ? "frame lifted" : "frame"}
      data-fit
      data-mini="frame"
      data-key={`frames:${frame.id}`}
      style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}
    >
      <div className="frame-label" {...move.handleProps} onDoubleClick={p.onRenameStart}>
        {p.renaming ? (
          <input
            className="title-input"
            aria-label="Хүрээний нэр"
            placeholder="Хүрээний нэр"
            value={name}
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
            }}
            onBlur={() => p.onRename(name)}
          />
        ) : (
          <span className="frame-name">{frame.name || "Нэргүй хүрээ"}</span>
        )}
      </div>
      <button
        type="button"
        className="fdel"
        aria-label={`«${frame.name || "Нэргүй хүрээ"}» хүрээг устгах`}
        title="Хүрээг устгах (доторх note-ууд үлдэнэ)"
        onClick={p.onRemove}
      >
        <XIcon size={10} />
      </button>
      <button type="button" className="fdel fmove" aria-label={p.moveLabel} title={`${p.moveLabel} (доторх note-уудтай нь)`} onClick={p.onMoveTo}>
        <FolderIcon />
      </button>
      <div className="frame-resize" aria-hidden="true" {...resize.handleProps} />
    </div>
  );
}
