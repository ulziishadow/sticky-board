import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { searchAll, type SearchHit, type SearchScope } from "../lib/search";
import { FolderIcon, SearchIcon, XIcon } from "./icons";

interface Props {
  /** Үндсэн board + бүх folder */
  scopes: SearchScope[];
  todayKey: string;
  onPick: (hit: SearchHit) => void;
}

export interface SearchHandle {
  open: () => void;
}

const PLACE: Record<SearchHit["place"], string | null> = { board: null, done: "Дууссан", hidden: "Нуусан" };

const isTyping = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || (el as HTMLElement).isContentEditable);

/**
 * Баруун дээд буланд жижиг товч. Хулганаар очиход хайлтын талбар болж дэлгэгдэнэ.
 * ⌘K / ⌘F-ээр ч нээгдэнэ. Хоосон үед бүх note сүүлд засварласнаар жагсана.
 */
export const SearchBox = forwardRef<SearchHandle, Props>(function SearchBox({ scopes, todayKey, onPick }, ref) {
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  /** ⌘K-ээр нээсэн: хулгана хаана байхаас үл хамааран нээлттэй */
  const [pinned, setPinned] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const leaveTimer = useRef(0);

  const open = hover || focused || pinned;
  const hits = useMemo(() => (focused ? searchAll(scopes, query, todayKey) : []), [scopes, query, todayKey, focused]);

  useImperativeHandle(ref, () => ({
    open: () => {
      // Эхлээд шууд (хөдөлгөөнгүй) дэлгээд дараа нь focus — нарийн талбарт курсор орохгүй
      flushSync(() => setPinned(true));
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    },
  }));

  // Дэлгэгдмэгц бичих боломжтой болно. Хулганаар очсон үед өөр юм бичиж байвал курсорыг булаахгүй.
  useEffect(() => {
    if (!hover || focused) return;
    // Талбар бүрэн дэлгэгдсэний дараа focus өгнө (нарийн үед өгвөл хөтөч board-ыг гүйлгэдэг)
    const t = window.setTimeout(() => {
      const el = input.current;
      if (el && !isTyping(document.activeElement)) el.focus({ preventScroll: true });
    }, 200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    // scrollIntoView нь board-ыг ч гүйлгэдэг тул зөвхөн жагсаалтыг өөрөө гүйлгэнэ
    const box = list.current;
    const row = box?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop - 6;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight + 6;
  }, [active]);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const pick = (h: SearchHit | undefined) => {
    if (h) onPick(h);
  };

  return (
    <div
      className={["search", open && "open", focused && "focused", pinned && "pinned"].filter(Boolean).join(" ")}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseEnter={() => {
        window.clearTimeout(leaveTimer.current);
        setHover(true);
      }}
      onMouseLeave={() => {
        leaveTimer.current = window.setTimeout(() => {
          setHover(false);
          // Юу ч бичээгүй бол хулгана гармагц хаагдана
          if (!input.current?.value && document.activeElement === input.current) input.current?.blur();
        }, 350);
      }}
    >
      <div className="search-field" onClick={() => input.current?.focus()}>
        <SearchIcon />
        <input
          ref={input}
          type="text"
          placeholder="Хайх"
          aria-label="Board-оос хайх (⌘K)"
          value={query}
          spellCheck={false}
          tabIndex={open ? 0 : -1}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setPinned(false);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(hits[active]);
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (query) setQuery("");
              else {
                setHover(false);
                e.currentTarget.blur();
              }
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            aria-label="Арилгах"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setQuery("")}
          >
            <XIcon size={9} />
          </button>
        )}
      </div>

      {focused && (
        <div className="search-results" ref={list} role="listbox" aria-label="Хайлтын үр дүн">
          {!query && hits.length > 0 && <div className="search-section">Бүх note</div>}
          {hits.length === 0 && <p className="search-empty">{query ? `«${query}» олдсонгүй` : "Board хоосон байна"}</p>}
          {hits.map((h, i) => (
            <button
              type="button"
              key={h.key}
              data-i={i}
              role="option"
              aria-selected={i === active}
              className={i === active ? "search-hit active" : "search-hit"}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => setActive(i)}
              onClick={() => pick(h)}
            >
              {h.kind === "folders" ? (
                <span className="hit-folder" style={{ color: h.dot }}>
                  <FolderIcon />
                </span>
              ) : (
                <span className={h.kind === "frames" ? "hit-dot dashed" : "hit-dot"} style={{ background: h.kind === "frames" ? undefined : h.dot, borderColor: h.dot }} />
              )}
              <span className="hit-body">
                <span className="hit-title">
                  <span className="hit-name">{h.title}</span>
                  {PLACE[h.place] && <em>{PLACE[h.place]}</em>}
                  {h.boardName && (
                    <em className="hit-board" title={h.boardName}>
                      <FolderIcon />
                      <span>{h.boardName}</span>
                    </em>
                  )}
                </span>
                <span className="hit-snippet">
                  {h.match ? (
                    <>
                      {h.snippet.slice(0, h.match[0])}
                      <mark>{h.snippet.slice(h.match[0], h.match[1])}</mark>
                      {h.snippet.slice(h.match[1])}
                    </>
                  ) : (
                    h.snippet
                  )}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
