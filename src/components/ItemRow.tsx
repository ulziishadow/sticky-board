import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { plainText, toggleBold } from "../lib/richtext";
import type { Item } from "../lib/types";
import { Checkbox } from "./Checkbox";
import { XIcon } from "./icons";
import { RichText } from "./RichText";

interface Props {
  item: Item;
  /** Энэ note-ийн сүүлийн мөр мөн эсэх */
  isLast: boolean;
  /** Энэ note-д шинэ мөр нэмж болох эсэх (өнгөрсөн өдөрт болохгүй) */
  canAppend: boolean;
  /** Шинээр нэмсэн хоосон мөр: шууд бичих горимд орно */
  autoEdit: boolean;
  onEditStarted: () => void;
  onToggle: () => void;
  onSave: (text: string) => void;
  onRemove: () => void;
  /** Хэзээ ч бичээгүй хоосон мөрийг чимээгүй хасах */
  onDropBlank: () => void;
  /** Сүүлийн мөрийн төгсгөлд Enter: хадгалаад доор нь шинэ мөр */
  onAppend: (text: string) => void;
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function ItemRow(p: Props) {
  const { item } = p;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const finished = useRef(false);
  const pendingSel = useRef<[number, number] | null>(null);

  const start = () => {
    finished.current = false;
    setDraft(item.text);
    setEditing(true);
  };

  useEffect(() => {
    if (p.autoEdit) {
      start();
      p.onEditStarted();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.autoEdit]);

  // Бичих горимд ороход: курсорыг төгсгөлд нь
  useLayoutEffect(() => {
    const el = ref.current;
    if (!editing || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  // Урт мөр дараагийн мөрөнд ороход өндрийг тааруулна; ⌘B-ийн дараах сонголт
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
    if (pendingSel.current) {
      el.setSelectionRange(...pendingSel.current);
      pendingSel.current = null;
    }
  }, [draft, editing]);

  const finish = (mode: "save" | "cancel") => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    const wasBlank = item.text.trim() === "";
    if (mode === "cancel") {
      if (wasBlank) p.onDropBlank();
      return;
    }
    const t = clean(draft);
    if (!t) {
      if (wasBlank) p.onDropBlank();
      else p.onRemove();
      return;
    }
    if (t !== item.text) p.onSave(t);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length;
      const t = clean(draft);
      if (p.isLast && p.canAppend && atEnd && t) {
        finished.current = true;
        setEditing(false);
        p.onAppend(t);
      } else {
        finish("save");
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      finish("cancel");
    } else if ((e.metaKey || e.ctrlKey) && e.code === "KeyB") {
      e.preventDefault();
      const el = e.currentTarget;
      const r = toggleBold(draft, el.selectionStart, el.selectionEnd);
      pendingSel.current = [r.start, r.end];
      setDraft(r.text);
    }
  };

  const label = plainText(item.text);

  return (
    <div className={item.done ? "row is-done" : "row"}>
      <Checkbox
        checked={item.done}
        onToggle={p.onToggle}
        label={item.done ? `Check-ийг авах: ${label}` : `Хийсэн: ${label}`}
      />
      {editing ? (
        <textarea
          ref={ref}
          rows={1}
          className="row-input"
          value={draft}
          aria-label="Мөрийн текст"
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value.replace(/\n/g, " "))}
          onKeyDown={onKeyDown}
          onBlur={() => finish("save")}
        />
      ) : (
        <button type="button" className="row-text" onClick={start} title="Засах">
          {item.text ? <RichText text={item.text} /> : " "}
        </button>
      )}
      <button type="button" className="del" aria-label={`Устгах: ${label}`} onClick={p.onRemove}>
        <XIcon />
      </button>
    </div>
  );
}
