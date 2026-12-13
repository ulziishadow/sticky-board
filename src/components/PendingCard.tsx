import { useCallback, useEffect, useRef, useState } from "react";
import { useDrag } from "../hooks/useDrag";
import { hasPending, tagColor } from "../lib/board";
import { dayLabel } from "../lib/date";
import { plainText } from "../lib/richtext";
import type { DayNote, Item, ListKind, TagNote } from "../lib/types";
import { Checkbox } from "./Checkbox";
import { RichText } from "./RichText";

interface Props {
  days: DayNote[];
  tags: TagNote[];
  todayKey: string;
  count: number;
  position: { x: number; y: number };
  /** Тааруулсан хэмжээ; байхгүй бол анхны өргөн, агуулгаараа өндөр */
  size: { w?: number; h?: number };
  z: number;
  scale: number;
  onMove: (x: number, y: number) => void;
  onResize: (w: number, h: number) => void;
  onFront: () => void;
  onToggle: (kind: ListKind, noteId: string, itemId: string) => void;
  onReveal: (kind: ListKind, noteId: string) => void;
  /** Эвхсэн үед зөвхөн гарчиг, тоо */
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
  /** Гарчиг: үндсэн board-д «Хийгдээгүй», folder дотор folder-ийн нэр */
  title?: string;
}

interface Group {
  kind: ListKind;
  id: string;
  title: string;
  dot?: string;
  items: Item[];
}

/** Бүх өдөр болон tag-ийн check хийгдээгүй мөрүүд — мөн чирэгддэг карт */
export function PendingCard(p: Props) {
  const origin = useRef(p.position);
  const { lifted, handleProps } = useDrag({
    scale: p.scale,
    onStart: () => {
      origin.current = p.position;
      p.onFront();
    },
    onMove: (dx, dy) => p.onMove(origin.current.x + dx, origin.current.y + dy),
  });

  // Баруун доод булангаас чирж өргөн, өндрийг тааруулна
  const card = useRef<HTMLElement>(null);
  const startSize = useRef({ w: 236, h: 300 });
  const resize = useDrag({
    scale: p.scale,
    onStart: () => {
      p.onFront();
      startSize.current = {
        w: card.current?.offsetWidth ?? 236,
        h: card.current?.offsetHeight ?? 300,
      };
    },
    onMove: (dx, dy) =>
      p.onResize(startSize.current.w + dx, startSize.current.h + dy),
  });

  // Жагсаалт картанд багтахгүй бол доор хэдэн мөр нуугдсаныг мэдэгдэнэ
  const body = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ below: 0, top: false });
  const measure = useCallback(() => {
    const el = body.current;
    if (!el) return;
    const bottom = el.scrollTop + el.clientHeight - 6;
    let below = 0;
    el.querySelectorAll<HTMLElement>(".card-row").forEach((r) => {
      if (r.offsetTop + r.offsetHeight > bottom) below++;
    });
    setScroll((s) =>
      s.below === below && s.top === el.scrollTop > 4
        ? s
        : { below, top: el.scrollTop > 4 },
    );
  }, []);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  useEffect(measure);
  const scrollDown = () => {
    const el = body.current;
    if (el) el.scrollBy({ top: el.clientHeight * 0.8, behavior: "smooth" });
  };

  const groups: Group[] = [
    ...p.days.filter(hasPending).map((d) => ({
      kind: "days" as const,
      id: d.id,
      title: dayLabel(d.id, p.todayKey),
      items: d.items.filter((i) => !i.done),
    })),
    ...p.tags
      .filter((t) => !t.hidden && hasPending(t))
      .map((t) => ({
        kind: "tags" as const,
        id: t.id,
        title: `#${t.id}`,
        dot: tagColor(t).dot,
        items: t.items.filter((i) => !i.done),
      })),
  ];

  return (
    <section
      ref={card}
      className={[
        lifted ? "card lifted" : resize.lifted ? "card resizing" : "card",
        p.collapsed && "collapsed",
      ]
        .filter(Boolean)
        .join(" ")}
      data-fit
      data-mini="card"
      data-key="card:pending"
      aria-label="Хийгдээгүй бүгд"
      style={{
        left: p.position.x,
        top: p.position.y,
        zIndex: p.z,
        width: p.size.w,
        height: p.collapsed ? undefined : p.size.h,
        maxHeight: p.size.h && !p.collapsed ? "none" : undefined,
        transform: lifted ? "scale(1.03)" : undefined,
      }}
      onPointerDown={p.onFront}
    >
      <div className="handle" {...handleProps}>
        <span className="handle-title">{p.title ?? "Хийгдээгүй"}</span>
        <span className="count-chip" aria-label={`${p.count} мөр`}>
          {p.count}
        </span>
        <button
          type="button"
          className="card-collapse"
          aria-label={p.collapsed ? "Дэлгэх" : "Эвхэх"}
          aria-expanded={!p.collapsed}
          title={p.collapsed ? "Дэлгэх" : "Эвхэх"}
          onClick={() => p.onCollapse(!p.collapsed)}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path
              d="M3 4.5 6 7.5l3-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      {!p.collapsed && (
        <>
          <div className="card-body-wrap">
            <div className="card-body" ref={body} onScroll={measure}>
              {groups.length === 0 && (
                <p className="card-empty">Бүгд хийгдсэн. Сайн байна!</p>
              )}
              {groups.map((g) => (
                <div key={`${g.kind}:${g.id}`}>
                  <div className="group-title">
                    {g.dot && (
                      <span
                        className="tag-dot small"
                        style={{ background: g.dot }}
                      />
                    )}
                    {g.title}
                  </div>
                  {g.items.map((item) => (
                    <div className="card-row" key={item.id}>
                      <Checkbox
                        small
                        checked={false}
                        label={`Хийсэн: ${plainText(item.text)}`}
                        onToggle={() => p.onToggle(g.kind, g.id, item.id)}
                      />
                      <button
                        type="button"
                        className="card-text"
                        title="Note-ийг харуулах"
                        onClick={() => p.onReveal(g.kind, g.id)}
                      >
                        <RichText text={item.text} />
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {scroll.top && <div className="card-fade top" aria-hidden="true" />}
            {scroll.below > 0 && (
              <>
                <div className="card-fade bottom" aria-hidden="true" />
                <button
                  type="button"
                  className="card-more"
                  onClick={scrollDown}
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 1.5v7M2 5.5l3 3 3-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Доор {scroll.below} мөр
                </button>
              </>
            )}
          </div>
          <div
            className="card-resize"
            title="Чирж хэмжээг тааруулах"
            aria-hidden="true"
            {...resize.handleProps}
          />
        </>
      )}
    </section>
  );
}
