import { useState } from "react";
import { dayKey, dayLabel } from "../lib/date";
import { HISTORY_DAYS, laterTouches, type HistoryData, type HistoryEntry } from "../lib/history";
import { UndoIcon, XIcon } from "./icons";

interface Props {
  history: HistoryData;
  todayKey: string;
  onRestore: (entry: HistoryEntry) => void;
  onClose: () => void;
}

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Сүүлийн 7 хоногийн үйлдлүүд, өдрөөр бүлэглэсэн. Мөр бүрийг тусад нь буцааж болно. */
export function HistoryPanel({ history, todayKey, onRestore, onClose }: Props) {
  const [confirm, setConfirm] = useState<string | null>(null);

  const groups: { key: string; items: HistoryEntry[] }[] = [];
  for (const e of history.entries) {
    const key = dayKey(new Date(e.at));
    const g = groups[groups.length - 1];
    if (g?.key === key) g.items.push(e);
    else groups.push({ key, items: [e] });
  }

  const ask = (e: HistoryEntry) => {
    if (laterTouches(history, e.id) > 0) setConfirm(e.id);
    else onRestore(e);
  };

  return (
    <div className="history-panel" role="dialog" aria-label="Түүх">
      <div className="history-head">
        <div>
          <strong>Түүх</strong>
          <span>Сүүлийн {HISTORY_DAYS} хоног · мөр бүрийг буцааж болно</span>
        </div>
        <button type="button" className="history-close" aria-label="Хаах" onClick={onClose}>
          <XIcon size={11} />
        </button>
      </div>
      {groups.length === 0 && <p className="card-empty">Одоогоор түүх алга. Хийсэн өөрчлөлтүүд энд гарна.</p>}
      <div className="history-list">
        {groups.map((g) => (
          <section key={g.key} className="history-day">
            <div className="history-day-head">{dayLabel(g.key, todayKey)}</div>
            {g.items.map((e) => {
              const later = confirm === e.id ? laterTouches(history, e.id) : 0;
              return (
                <div key={e.id} className={["history-row", e.restore && "is-restore", confirm === e.id && "confirming"].filter(Boolean).join(" ")}>
                  <time>{clock(e.at)}</time>
                  <div className="history-text">
                    <p>
                      {e.restore && <UndoIcon />}
                      {e.label}
                    </p>
                    {e.where && !e.label.includes(`«${e.where}»`) && <span>{e.where}</span>}
                    {confirm === e.id && (
                      <div className="history-confirm" role="alert">
                        <span>Үүнээс хойш энэ зүйлд хийсэн {later} өөрчлөлт мөн буцна.</span>
                        <div>
                          <button type="button" className="primary" onClick={() => (setConfirm(null), onRestore(e))}>
                            Буцаах
                          </button>
                          <button type="button" onClick={() => setConfirm(null)}>
                            Болих
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {confirm !== e.id && (
                    <button
                      type="button"
                      className="history-undo"
                      aria-label={`Буцаах: ${e.label}`}
                      title="Энэ үйлдлээс өмнөх байдалд буцаах"
                      onClick={() => ask(e)}
                    >
                      Буцаах
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
