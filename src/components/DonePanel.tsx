import { tagColor } from "../lib/board";
import { dayLabel } from "../lib/date";
import { plainText } from "../lib/richtext";
import { docTitle } from "../lib/html";
import type { DayNote, DocPage, ExtraKind, PlainNote, TableNote, TagNote } from "../lib/types";
import { Checkbox } from "./Checkbox";
import { RichText } from "./RichText";

interface Props {
  days: DayNote[];
  hiddenTags: TagNote[];
  hiddenTables: TableNote[];
  hiddenNotes: PlainNote[];
  hiddenDocs: DocPage[];
  todayKey: string;
  onToggle: (dayId: string, itemId: string) => void;
  onShow: (kind: ExtraKind, id: string) => void;
}

/** Бүх мөр нь check болсон өдрүүд + board-оос нуусан tag/table note-ууд */
export function DonePanel({ days, hiddenTags, hiddenTables, hiddenNotes, hiddenDocs, todayKey, onToggle, onShow }: Props) {
  const hidden = [
    ...hiddenTags.map((t) => ({ kind: "tags" as const, id: t.id, title: `#${t.id}`, sub: `${t.items.length} мөр`, dot: tagColor(t).dot })),
    ...hiddenTables.map((t) => ({ kind: "tables" as const, id: t.id, title: t.title, sub: "хүснэгт", dot: t.done ? "#3F9A45" : "#B9B2A2" })),
    ...hiddenDocs.map((d) => ({
      kind: "docs" as const,
      id: d.id,
      title: docTitle(d.html).slice(0, 28) || "Word хуудас",
      sub: "хуудас",
      dot: "#3B6FD8",
    })),
    ...hiddenNotes.map((n) => ({
      kind: "notes" as const,
      id: n.id,
      title: plainText(n.text.split("\n")[0] ?? "").slice(0, 28) || "Хоосон note",
      sub: "note",
      dot: tagColor(n).dot,
    })),
  ];

  return (
    <div className="done-panel" role="dialog" aria-label="Дууссан ба нуусан">
      <div className="done-head">
        <strong>Дууссан өдрүүд</strong>
        <span>Check-ийг авбал board руу буцна</span>
      </div>
      {days.length === 0 && <p className="card-empty">Одоогоор дууссан өдөр алга.</p>}
      {days.map((day) => (
        <div className="done-day" key={day.id}>
          <div className="done-day-head">
            {dayLabel(day.id, todayKey)}
            <span>
              {day.items.filter((i) => i.done).length}/{day.items.length}
            </span>
          </div>
          {day.items.map((item) => (
            <div className={item.done ? "done-row is-done" : "done-row"} key={item.id}>
              <Checkbox
                small
                checked={item.done}
                label={item.done ? `Check-ийг авах: ${plainText(item.text)}` : `Хийсэн: ${plainText(item.text)}`}
                onToggle={() => onToggle(day.id, item.id)}
              />
              <p>
                <RichText text={item.text} />
              </p>
            </div>
          ))}
        </div>
      ))}

      <div className="done-sep" />
      <div className="done-head">
        <strong>Нуусан note</strong>
      </div>
      {hidden.length === 0 && <p className="card-empty">Нуусан note алга.</p>}
      {hidden.map((h) => (
        <div className="hidden-row" key={`${h.kind}:${h.id}`}>
          <span className="tag-dot" style={{ background: h.dot }} />
          <strong>{h.title}</strong>
          <span>{h.sub}</span>
          <button type="button" onClick={() => onShow(h.kind, h.id)}>
            Гаргах
          </button>
        </div>
      ))}
    </div>
  );
}
