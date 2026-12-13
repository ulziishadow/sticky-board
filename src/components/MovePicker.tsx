import { useEffect, useRef, useState } from "react";
import { BackIcon, FolderIcon } from "./icons";

export interface MoveOption {
  /** Folder id; null — үндсэн board */
  id: string | null;
  name: string;
  /** Доторх зүйлсийн тоо */
  count?: number;
}

interface Props {
  /** Юуг зөөж байгаа вэ: «Тайлан», «#ажил» */
  what: string;
  options: MoveOption[];
  /** Үндсэн board дээр шинэ folder үүсгээд зөөх */
  onCreate: (name: string) => void;
  onPick: (id: string | null) => void;
  onClose: () => void;
}

/** «Хаашаа зөөх вэ?» — folder сонгох жижиг цонх */
export function MovePicker(p: Props) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>(creating ? ".move-new input" : "button")?.focus();
  }, [creating]);

  return (
    <div className="help-backdrop" onPointerDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div
        ref={box}
        className="move-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Хаашаа зөөх вэ?"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            if (creating) setCreating(false);
            else p.onClose();
          }
          // ↑ ↓-ээр сонголтуудаар явна
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            const btns = Array.from(box.current?.querySelectorAll<HTMLElement>(".move-opt") ?? []);
            const i = btns.indexOf(document.activeElement as HTMLElement);
            const next = btns[(i + (e.key === "ArrowDown" ? 1 : btns.length - 1)) % btns.length];
            next?.focus();
            e.preventDefault();
          }
        }}
      >
        <header className="move-head">
          <strong>Хаашаа зөөх вэ?</strong>
          <span title={p.what}>{p.what}</span>
        </header>
        <div className="move-list">
          {p.options.map((o) => (
            <button type="button" key={o.id ?? "main"} className="move-opt" onClick={() => p.onPick(o.id)}>
              <span className={o.id ? "move-ic folder" : "move-ic"}>{o.id ? <FolderIcon /> : <BackIcon />}</span>
              <span className="move-name">{o.name}</span>
              {o.count !== undefined && <span className="move-count">{o.count}</span>}
            </button>
          ))}
          {!p.options.length && !creating && <div className="move-empty">Одоогоор folder алга.</div>}
        </div>
        {creating ? (
          <form
            className="move-new"
            onSubmit={(e) => {
              e.preventDefault();
              p.onCreate(name);
            }}
          >
            <input aria-label="Шинэ folder-ийн нэр" placeholder="Folder-ийн нэр" value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="move-go">
              Үүсгээд зөөх
            </button>
          </form>
        ) : (
          <button type="button" className="move-opt move-create" onClick={() => setCreating(true)}>
            <span className="move-ic move-plus">+</span>
            <span className="move-name">Шинэ folder үүсгэх</span>
          </button>
        )}
      </div>
    </div>
  );
}
