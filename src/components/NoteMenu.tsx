import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DotsIcon } from "./icons";

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  /** Сонголтын өмнө харагдах жижиг өнгөт цэг */
  dot?: string;
  /** Сонголтын өмнөх дүрс */
  icon?: ReactNode;
  /** Баруун талд бүдэг тайлбар (.pdf, ⌘K гэх мэт) */
  hint?: string;
  /** Өмнө нь зураас (бүлэг тусгаарлах) */
  sep?: boolean;
}

/** Note-ийн ⋯ товч ба цэс. Note дээр хулгана аваачихад л товч харагдана. */
export function NoteMenu({ items, label = "Цэс" }: { items: MenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  /** Доор нь зай хүрэлцэхгүй бол (чат талбарын ард орохоор) дээш нээнэ */
  const [up, setUp] = useState(false);

  useLayoutEffect(() => {
    if (!open) {
      setUp(false);
      return;
    }
    const r = menu.current?.getBoundingClientRect();
    const btn = wrap.current?.getBoundingClientRect();
    if (r && btn && r.bottom > window.innerHeight - 100 && btn.top - r.height > 60) setUp(true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className={open ? "note-menu open" : "note-menu"} ref={wrap} data-no-drag>
      <button
        type="button"
        className="more"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <DotsIcon />
      </button>
      {open && (
        <div ref={menu} className={up ? "menu up" : "menu"} role="menu">
          {items.map((it, i) => (
            <Fragment key={it.label}>
              {it.sep && i > 0 && <div className="menu-sep" role="separator" />}
              <button
                type="button"
                role="menuitem"
                className={it.danger ? "menu-item danger" : "menu-item"}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {(it.icon || it.dot) && (
                  <span className="menu-ic" aria-hidden="true">
                    {it.icon ?? <span className="menu-dot" style={{ background: it.dot }} />}
                  </span>
                )}
                <span className="menu-label">{it.label}</span>
                {it.hint && <span className="menu-kbd">{it.hint}</span>}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
