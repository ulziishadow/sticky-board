import { useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { TEXT_COLORS, TEXT_SIZES, textStep } from "../lib/board";
import type { TextItem } from "../lib/types";
import { MoveIcon, TrashIcon } from "./icons";

interface Props {
  text: TextItem;
  scale: number;
  flash: boolean;
  /** Шинээр үүсгэсэн: шууд бичих горимд */
  autoEdit: boolean;
  onAutoEditDone: () => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onSave: (text: string) => void;
  onStyle: (patch: Partial<Pick<TextItem, "color" | "size" | "bold">>) => void;
  onRemove: () => void;
  /** Юу ч бичээгүй шинэ бичвэр — буцаах шаардлагагүйгээр хасна */
  onDropEmpty: () => void;
  /** Folder руу / өөр газар зөөх */
  moveLabel: string;
  onMoveTo: () => void;
}

/**
 * Board дээрх дан бичвэр: карт, дэвсгэргүй.
 * Дарвал бичих горимд орж, дээр нь өнгө, хэмжээ, тодын самбар гарна. Чирвэл зөөгдөнө.
 */
export function TextItemCard(p: Props) {
  const { text: t } = p;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(t.text);
  const area = useRef<HTMLTextAreaElement>(null);
  const origin = useRef({ x: t.x, y: t.y });
  const moved = useRef(0);

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: t.x, y: t.y };
      moved.current = 0;
      p.onFront();
    },
    onMove: (dx, dy) => {
      moved.current = Math.max(moved.current, Math.abs(dx) * p.scale, Math.abs(dy) * p.scale);
      if (moved.current > 3) p.onMove(origin.current.x + dx, origin.current.y + dy);
    },
    // Бараг хөдөлгөөгүй бол «дарсан» — бичих горимд орно
    onEnd: () => {
      if (moved.current <= 3) setEditing(true);
    },
  });

  useEffect(() => {
    if (!editing) setValue(t.text);
  }, [t.text, editing]);

  useEffect(() => {
    if (!p.autoEdit) return;
    setEditing(true);
    p.onAutoEditDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.autoEdit]);

  useEffect(() => {
    if (!editing) return;
    const el = area.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  const finish = () => {
    setEditing(false);
    const clean = value.replace(/\s+$/, "");
    if (!clean.trim()) {
      // Хоосон: шинэ бол чимээгүй хасна, хуучин бол буцааж болохоор устгана
      if (!t.text) p.onDropEmpty();
      else p.onRemove();
      return;
    }
    if (clean !== t.text) p.onSave(clean);
  };

  // Самбарын товч дээр дарахад бичих хэсгээс курсор гарахгүй
  const keep = (e: React.MouseEvent) => e.preventDefault();

  const className = ["text-item", `tc-${t.color}`, editing && "editing", lifted && moved.current > 3 && "lifted", p.flash && "flash"]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={className}
      data-fit
      data-mini="text"
      data-key={`texts:${t.id}`}
      style={{ left: t.x, top: t.y, zIndex: t.z, fontSize: t.size, fontWeight: t.bold ? 700 : 500 }}
      onPointerDown={p.onFront}
    >
      {editing ? (
        <div className="text-grow" data-value={value}>
          <textarea
            ref={area}
            value={value}
            rows={1}
            cols={1}
            aria-label="Бичвэр"
            placeholder="Бичвэр"
            spellCheck={false}
            onChange={(e) => setValue(e.target.value)}
            onBlur={finish}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
                e.preventDefault();
                e.currentTarget.blur();
              }
              // ⌘B — тод
              if ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === "KeyB") {
                e.preventDefault();
                p.onStyle({ bold: !t.bold });
              }
              // ⇧⌘. / ⇧⌘, — томруулах / жижигрүүлэх
              if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.code === "Period" || e.code === "Comma")) {
                e.preventDefault();
                p.onStyle({ size: textStep(t.size, e.code === "Period" ? 1 : -1) });
              }
            }}
          />
        </div>
      ) : (
        <div className="text-show" {...handleProps} title="Дарж засах · чирж зөөх">
          {t.text || " "}
        </div>
      )}

      {editing && (
        // Самбар: board-ын zoom-оос үл хамааран ижил хэмжээтэй харагдана
        <div
          className="text-tools"
          role="toolbar"
          aria-label="Бичвэрийн хэлбэр"
          style={{ transform: `scale(${1 / p.scale}) translateY(-8px)` }}
          onMouseDown={keep}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="tt-colors">
            {TEXT_COLORS.map((name, i) => (
              <button
                type="button"
                key={name}
                className={`tt-swatch tc-${i}${t.color === i ? " on" : ""}`}
                aria-label={name}
                aria-pressed={t.color === i}
                title={name}
                onMouseDown={keep}
                onClick={() => p.onStyle({ color: i })}
              />
            ))}
          </div>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label="Жижигрүүлэх (⇧⌘,)" title="Жижигрүүлэх (⇧⌘,)" disabled={t.size <= TEXT_SIZES[0]} onMouseDown={keep} onClick={() => p.onStyle({ size: textStep(t.size, -1) })}>
            A<sup>−</sup>
          </button>
          <span className="tt-size" aria-label="Үсгийн хэмжээ">
            {t.size}
          </span>
          <button
            type="button"
            className="tt-btn big"
            aria-label="Томруулах (⇧⌘.)"
            title="Томруулах (⇧⌘.)"
            disabled={t.size >= TEXT_SIZES[TEXT_SIZES.length - 1]}
            onMouseDown={keep}
            onClick={() => p.onStyle({ size: textStep(t.size, 1) })}
          >
            A<sup>+</sup>
          </button>
          <button type="button" className={`tt-btn${t.bold ? " on" : ""}`} aria-label="Тод (⌘B)" aria-pressed={!!t.bold} title="Тод (⌘B)" onMouseDown={keep} onClick={() => p.onStyle({ bold: !t.bold })}>
            <b>B</b>
          </button>
          <span className="tt-sep" />
          <button type="button" className="tt-btn" aria-label={p.moveLabel} title={p.moveLabel} onMouseDown={keep} onClick={p.onMoveTo}>
            <MoveIcon />
          </button>
          <button type="button" className="tt-btn danger" aria-label="Устгах" title="Устгах" onMouseDown={keep} onClick={p.onRemove}>
            <TrashIcon />
          </button>
        </div>
      )}
    </div>
  );
}
