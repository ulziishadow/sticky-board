import { forwardRef, useState } from "react";
import { isGridPaste, normalizeTag, parseClipboardGrid, tagColor, tagSuggestions } from "../lib/board";
import { toggleBold } from "../lib/richtext";
import type { BoardData } from "../lib/types";

interface Props {
  board: BoardData | null;
  draft: string;
  onDraft: (v: string) => void;
  onSubmit: () => void;
  /** Excel-ийн хүснэгт paste хийхэд шинэ хүснэгт үүсгэнэ */
  onPasteTable: (grid: string[][]) => void;
  placeholder?: string;
}

/**
 * Доод талын чат талбар. `#` бичиж эхлэхэд таарах tag нэг мөрөөр гарна:
 * Tab (эсвэл Enter) — бүрэн бичих, ↑↓ — өөр tag, Esc — хаах.
 */
export const ChatBar = forwardRef<HTMLInputElement, Props>(function ChatBar({ board, draft, onDraft, onSubmit, onPasteTable, placeholder }, ref) {
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);

  const typingTag = /^#([^\s#]*)$/.exec(draft);
  const suggestions = board && typingTag ? tagSuggestions(board, draft) : [];
  const open = !!typingTag && !closed;
  const active = suggestions.length ? ((index % suggestions.length) + suggestions.length) % suggestions.length : 0;
  const current = suggestions[active];

  const setText = (v: string) => {
    onDraft(v);
    setIndex(0);
    setClosed(false);
  };

  const complete = () => {
    if (current) setText(`#${current} `);
    else if (typingTag?.[1]) setText(`#${normalizeTag(typingTag[1])} `);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (open && (e.key === "Tab" || e.key === "Enter")) {
      e.preventDefault();
      complete();
      return;
    }
    if (open && suggestions.length > 1 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setIndex((i) => i + (e.key === "ArrowDown" ? 1 : -1));
      return;
    }
    if (open && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setClosed(true);
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.code === "KeyB") {
      e.preventDefault();
      const el = e.currentTarget;
      const r = toggleBold(draft, el.selectionStart ?? 0, el.selectionEnd ?? 0);
      setText(r.text);
      requestAnimationFrame(() => el.setSelectionRange(r.start, r.end));
    }
  };

  let line: React.ReactNode = null;
  if (open && current && board) {
    const tag = board.tags[current];
    const left = tag ? tag.items.filter((i) => !i.done).length : 0;
    line = (
      <button
        type="button"
        className="suggest-main"
        onMouseDown={(e) => e.preventDefault()}
        onClick={complete}
      >
        <span className="tag-dot" style={{ background: tag ? tagColor(tag).dot : "#B9B2A2" }} />
        <strong>#{current}</strong>
        <span className="muted">{tag ? (left ? `${left} хийгдээгүй` : "бүгд хийгдсэн") : "хүснэгт үүсгэнэ"}</span>
      </button>
    );
  } else if (open && typingTag?.[1]) {
    line = <span className="muted">#{normalizeTag(typingTag[1])} — шинэ tag, шинэ өнгөтэй note үүснэ</span>;
  }

  return (
    <>
      {line && (
        <div className="suggest" role="status">
          {line}
          {suggestions.length > 1 && (
            <span className="muted suggest-count">
              ↑↓ {active + 1}/{suggestions.length}
            </span>
          )}
          <span className="kbd">Tab</span>
        </div>
      )}
      <form
        className="chat"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          Шинэ мөр: энгийн бичвэр, #tag эсвэл #table
        </label>
        <input
          id="chat-input"
          ref={ref}
          value={draft}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text/plain");
            if (!isGridPaste(text) || !text.includes("\t")) return;
            e.preventDefault();
            onPasteTable(parseClipboardGrid(text));
          }}
          placeholder={placeholder ?? "Юу хийх вэ?   #tag · #note · #table · *тод*"}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          disabled={!board}
        />
      </form>
    </>
  );
});

type InputProps = Omit<Props, "draft" | "onDraft" | "onSubmit"> & {
  /** Илгээх; false буцаавал бичвэр талбарт үлдэнэ */
  onSubmit: (text: string) => boolean;
};

/**
 * Бичиж буй бичвэрийг өөртөө хадгалдаг чат талбар.
 * Үсэг бичих бүрт зөвхөн энэ талбар шинэчлэгдэнэ — board (олон карт) дахин зурагдахгүй.
 */
export const ChatInput = forwardRef<HTMLInputElement, InputProps>(function ChatInput(p, ref) {
  const [draft, setDraft] = useState("");
  return (
    <ChatBar
      ref={ref}
      {...p}
      draft={draft}
      onDraft={setDraft}
      onSubmit={() => {
        if (p.onSubmit(draft)) setDraft("");
      }}
    />
  );
});
