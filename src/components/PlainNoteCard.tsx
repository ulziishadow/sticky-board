import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { PLAIN_WIDTH, tagColor } from "../lib/board";
import { continueList, lineKind, toggleList, type Edit } from "../lib/lists";
import { toggleBold } from "../lib/richtext";
import type { PlainNote } from "../lib/types";
import { DoneBadge } from "./DoneBadge";
import { NoteMenu, type MenuItem } from "./NoteMenu";
import { RichText } from "./RichText";

interface Props {
  note: PlainNote;
  scale: number;
  flash: boolean;
  menu: MenuItem[];
  /** Шинээр үүсгэсэн: шууд бичих горимд орно */
  autoEdit: boolean;
  onAutoEditDone: () => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onSave: (text: string) => void;
  /** Хоосолсон бол устгана (буцааж болно) */
  onRemove: () => void;
  /** Хэзээ ч бичээгүй шинэ note-ийг чимээгүй хасна */
  onDropEmpty: () => void;
}

/** Check-гүй энгийн sticky note: дурын олон мөр бичиг */
export function PlainNoteCard(p: Props) {
  const { note } = p;
  const origin = useRef({ x: note.x, y: note.y });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<[number, number] | null>(null);
  const finished = useRef(false);

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: note.x, y: note.y };
      p.onFront();
    },
    onMove: (dx, dy) => p.onMove(origin.current.x + dx, origin.current.y + dy),
  });

  const start = () => {
    finished.current = false;
    setDraft(note.text);
    setEditing(true);
  };

  useEffect(() => {
    if (!p.autoEdit) return;
    start();
    p.onAutoEditDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.autoEdit]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!editing || !el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  // Бичих тусам өндөр нь өснө; ⌘B-ийн дараах сонголт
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

  /** Засварыг хийж, сонголтыг сэргээнэ */
  const apply = (r: Edit) => {
    pendingSel.current = [r.start, r.end];
    setDraft(r.text);
  };

  /** Тод, цэгтэй, дугаартай жагсаалт — товч эсвэл товчлолоор */
  const format = (kind: "bold" | "bullet" | "number") => {
    const el = ref.current;
    if (!el) return;
    const s = el.selectionStart;
    const e = el.selectionEnd;
    apply(kind === "bold" ? toggleBold(draft, s, e) : toggleList(draft, s, e, kind));
  };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    // Мөр бүрийн төгсгөлийн зай, эхэн/сүүлийн хоосон мөрийг цэвэрлэнэ
    const t = draft
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""))
      .join("\n")
      .replace(/^\n+|\n+$/g, "");
    if (!t) {
      if (note.text.trim() === "") p.onDropEmpty();
      else p.onRemove();
      return;
    }
    if (t !== note.text) p.onSave(t);
  };

  const color = tagColor(note);
  const className = ["note", "tag", "plain", lifted && "lifted", p.flash && "flash", note.done && "done"]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      className={className}
      data-fit
      data-mini="note"
      data-key={`notes:${note.id}`}
      aria-label="Энгийн note"
      style={
        {
          left: note.x,
          top: note.y,
          zIndex: note.z,
          width: PLAIN_WIDTH,
          transform: lifted ? "rotate(0deg) scale(1.03)" : `rotate(${note.rot}deg)`,
          "--tag-bg": color.bg,
          "--tag-bg-dark": color.dark,
        } as React.CSSProperties
      }
      onPointerDown={p.onFront}
    >
      <div className="handle plain-handle" {...handleProps}>
        {!editing && <span className="plain-grip" aria-hidden="true" />}
        {editing && (
          <div className="plain-tools" role="toolbar" aria-label="Бичгийн хэлбэр">
            {(
              [
                ["bold", "Тод (⌘B)", <b key="b">B</b>],
                ["bullet", "Цэгтэй жагсаалт (⌘⇧8)", <BulletIcon key="u" />],
                ["number", "Дугаартай жагсаалт (⌘⇧7)", <NumberIcon key="n" />],
              ] as const
            ).map(([kind, label, icon]) => (
              <button
                key={kind}
                type="button"
                aria-label={label}
                title={label}
                // Товч дарахад бичих талбараас курсор алдагдахгүй
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => format(kind)}
              >
                {icon}
              </button>
            ))}
          </div>
        )}
        <NoteMenu items={p.menu} label="Note-ийн цэс" />
      </div>
      {editing ? (
        <textarea
          ref={ref}
          className="plain-input"
          value={draft}
          rows={2}
          aria-label="Note-ийн бичиг"
          placeholder="Юу ч бичиж болно…"
          spellCheck={false}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            const mod = e.metaKey || e.ctrlKey;
            const el = e.currentTarget;
            if (e.key === "Escape" || (e.key === "Enter" && mod)) {
              e.preventDefault();
              e.stopPropagation();
              el.blur();
            } else if (e.key === "Enter" && !e.shiftKey && el.selectionStart === el.selectionEnd) {
              // Жагсаалтын мөрөнд: дараагийн «- » / «2. » автоматаар
              const r = continueList(draft, el.selectionStart);
              if (r) {
                e.preventDefault();
                apply(r);
              }
            } else if (mod && e.code === "KeyB") {
              e.preventDefault();
              format("bold");
            } else if (mod && e.shiftKey && (e.code === "Digit8" || e.code === "Digit7")) {
              e.preventDefault();
              format(e.code === "Digit8" ? "bullet" : "number");
            }
          }}
        />
      ) : (
        <button type="button" className="plain-text" onClick={start} title="Засах">
          {note.text ? (
            note.text.split("\n").map((line, i) => {
              const k = lineKind(line);
              if (k.type === "text")
                return (
                  <span className="plain-line" key={i}>
                    {line ? <RichText text={line} /> : " "}
                  </span>
                );
              // Жагсаалтын мөр: тэмдэг зүүн талд, урт мөр тэмдгийн дор орохгүй
              return (
                <span className={`plain-line li ${k.type}`} key={i} style={{ paddingLeft: k.indent.length * 8 }}>
                  <span className="li-mark" aria-hidden="true">
                    {k.type === "bullet" ? "•" : `${k.num}.`}
                  </span>
                  <span className="li-text">{k.rest ? <RichText text={k.rest} /> : " "}</span>
                </span>
              );
            })
          ) : (
            <span className="plain-empty">Хоосон note</span>
          )}
        </button>
      )}
      {note.done && <DoneBadge />}
    </section>
  );
}

function BulletIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="2.5" cy="3.5" r="1.2" fill="currentColor" />
      <circle cx="2.5" cy="7" r="1.2" fill="currentColor" />
      <circle cx="2.5" cy="10.5" r="1.2" fill="currentColor" />
      <path d="M5.5 3.5h7M5.5 7h7M5.5 10.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function NumberIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <text x="0.5" y="5" fontSize="4.6" fontWeight="700" fill="currentColor">1</text>
      <text x="0.5" y="12" fontSize="4.6" fontWeight="700" fill="currentColor">2</text>
      <path d="M5.5 3.5h7M5.5 10.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
