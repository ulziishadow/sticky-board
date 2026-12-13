import { useRef } from "react";
import { useDrag } from "../hooks/useDrag";
import { tagColor } from "../lib/board";
import { shortDate, weekdayName } from "../lib/date";
import type { DayNote, Item, TagNote } from "../lib/types";
import { DoneBadge } from "./DoneBadge";
import { ItemRow } from "./ItemRow";
import { NoteMenu, type MenuItem } from "./NoteMenu";

type Props = {
  scale: number;
  leaving: boolean;
  flash: boolean;
  canAppend: boolean;
  autoEditId: string | null;
  onAutoEditDone: () => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  onToggle: (itemId: string) => void;
  onSave: (itemId: string, text: string) => void;
  onRemove: (itemId: string) => void;
  onDropBlank: (itemId: string) => void;
  onAppend: (itemId: string, text: string) => void;
} & (
  | { kind: "days"; note: DayNote; isToday: boolean }
  | { kind: "tags"; note: TagNote; menu: MenuItem[] }
);

/** Checkbox-той мөрүүдтэй sticky note: өдрийн шар note эсвэл #tag note */
export function NoteCard(props: Props) {
  const { note, leaving, flash } = props;
  const origin = useRef({ x: note.x, y: note.y });
  const { lifted, handleProps } = useDrag({
    scale: props.scale,
    droppable: true,
    onStart: () => {
      origin.current = { x: note.x, y: note.y };
      props.onFront();
    },
    onMove: (dx, dy) => props.onMove(origin.current.x + dx, origin.current.y + dy),
  });

  const isTag = props.kind === "tags";
  const color = isTag ? tagColor(props.note) : null;
  // Tag note: өдөр/шөнийн өнгийг CSS хувьсагчаар дамжуулна (styles.css сонгоно)
  const colorStyle = color
    ? ({ "--tag-bg": color.bg, "--tag-bg-dark": color.dark } as React.CSSProperties)
    : { background: props.kind === "days" && props.isToday ? "var(--note-today)" : "var(--note)" };

  const className = ["note", isTag && "tag", lifted && "lifted", leaving && "leaving", flash && "flash"]
    .filter(Boolean)
    .join(" ");
  const transform = lifted ? "rotate(0deg) scale(1.03)" : `rotate(${note.rot}deg)${leaving ? " scale(.94)" : ""}`;
  const doneCount = note.items.filter((i) => i.done).length;

  const row = (item: Item, i: number) => (
    <ItemRow
      key={item.id}
      item={item}
      isLast={i === note.items.length - 1}
      canAppend={props.canAppend}
      autoEdit={props.autoEditId === item.id}
      onEditStarted={props.onAutoEditDone}
      onToggle={() => props.onToggle(item.id)}
      onSave={(t) => props.onSave(item.id, t)}
      onRemove={() => props.onRemove(item.id)}
      onDropBlank={() => props.onDropBlank(item.id)}
      onAppend={(t) => props.onAppend(item.id, t)}
    />
  );

  return (
    <section
      className={className}
      data-fit
      data-mini={isTag ? "tag" : "day"}
      data-key={`${props.kind}:${note.id}`}
      aria-label={isTag ? `#${note.id}` : `${weekdayName(note.id)} ${shortDate(note.id)}`}
      style={{ left: note.x, top: note.y, zIndex: note.z, transform, width: isTag ? 264 : 280, ...colorStyle }}
      onPointerDown={props.onFront}
    >
      <div className="handle" {...handleProps}>
        {props.kind === "tags" ? (
          <>
            <span className="tag-dot" style={{ background: color!.dot }} />
            <span className="handle-title">#{note.id}</span>
            <span className="handle-sub">
              {doneCount}/{note.items.length}
            </span>
            <NoteMenu items={props.menu} label={`#${note.id} цэс`} />
          </>
        ) : (
          <>
            <span className="handle-title">{weekdayName(note.id)}</span>
            <span className="handle-sub">{shortDate(note.id)}</span>
            {props.isToday && <span className="today-chip">ӨНӨӨДӨР</span>}
          </>
        )}
      </div>
      <div className="rows">
        {note.items.map(row)}
        {note.items.length === 0 && <p className="rows-empty">Хоосон байна</p>}
      </div>
      {props.kind === "tags" && props.note.done && <DoneBadge />}
    </section>
  );
}
