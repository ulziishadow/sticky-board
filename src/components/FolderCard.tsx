import { useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { FOLDER_SIZE } from "../lib/board";
import type { FolderItem } from "../lib/types";
import { NoteMenu, type MenuItem } from "./NoteMenu";

interface Props {
  folder: FolderItem;
  scale: number;
  flash: boolean;
  /** Доторх note-ийн тоо, хийгдээгүй мөрийн тоо */
  stats: { notes: number; pending: number };
  menu: MenuItem[];
  renaming: boolean;
  onRename: (name: string) => void;
  onOpen: () => void;
  onFront: () => void;
  onMove: (x: number, y: number) => void;
  /** Note-ийг дээр нь чирж авчирсан (тавивал дотор нь орно) */
  dropping?: boolean;
}

/** Үндсэн board дээрх folder. Дарвал дотор нь орно, чирвэл зөөгдөнө. */
export function FolderCard(p: Props) {
  const { folder } = p;
  const origin = useRef({ x: folder.x, y: folder.y });
  const moved = useRef(0);
  const [name, setName] = useState(folder.name);

  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    onStart: () => {
      origin.current = { x: folder.x, y: folder.y };
      moved.current = 0;
      p.onFront();
    },
    onMove: (dx, dy) => {
      moved.current = Math.max(moved.current, Math.abs(dx) * p.scale, Math.abs(dy) * p.scale);
      if (moved.current > 3) p.onMove(origin.current.x + dx, origin.current.y + dy);
    },
    // Бараг хөдөлгөөгүй бол «дарсан» гэж үзээд дотор нь орно
    onEnd: () => {
      if (moved.current <= 3) p.onOpen();
    },
  });

  useEffect(() => {
    if (p.renaming) setName(folder.name);
  }, [p.renaming, folder.name]);

  const className = ["folder-card", lifted && moved.current > 3 && "lifted", p.flash && "flash", p.dropping && "drop-target"].filter(Boolean).join(" ");

  return (
    <section
      className={className}
      data-fit
      data-mini="folder"
      data-key={`folders:${folder.id}`}
      aria-label={`Folder: ${folder.name}`}
      style={{ left: folder.x, top: folder.y, zIndex: folder.z, width: FOLDER_SIZE.w, height: FOLDER_SIZE.h }}
      onPointerDown={p.onFront}
    >
      <div className="folder-hit" {...handleProps} title="Дарж нээх · чирж зөөх">
        <span className="folder-tab" aria-hidden="true" />
        <span className="folder-back" aria-hidden="true" />
        <div className="folder-front">
          {p.stats.pending > 0 && (
            <span className="folder-count" aria-label={`${p.stats.pending} хийгдээгүй`}>
              {p.stats.pending}
            </span>
          )}
          {p.renaming ? (
            <input
              className="title-input folder-name-input"
              aria-label="Folder-ийн нэр"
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
            <strong className="folder-name">{folder.name}</strong>
          )}
          <span className="folder-sub">{p.stats.notes ? `${p.stats.notes} note` : "Хоосон"}</span>
        </div>
      </div>
      <div className="folder-menu">
        <NoteMenu items={p.menu} label={`${folder.name} цэс`} />
      </div>
    </section>
  );
}
